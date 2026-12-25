package main

import (
	"archive/tar"
	"bufio"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/md5"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	maxReleaseJSONBytes = 1 << 20
	maxChecksumBytes    = 64 << 10
	maxManifestBytes    = 64 << 10
	maxFPKBytes         = 128 << 20
	maxExtractedBytes   = 256 << 20
	maxExtractedFiles   = 2000
	defaultIntervalHrs  = 6
)

type updateSettings struct {
	Repo               string `json:"repo"`
	AutoCheck          bool   `json:"autoCheck"`
	AutoUpgrade        bool   `json:"autoUpgrade"`
	CheckIntervalHours int    `json:"checkIntervalHours"`
	ProxyURL           string `json:"proxyUrl"`
}

type releaseInfo struct {
	Version     string `json:"version"`
	TagName     string `json:"tagName"`
	Name        string `json:"name"`
	Notes       string `json:"notes"`
	PublishedAt string `json:"publishedAt"`
	ReleaseURL  string `json:"releaseUrl"`
	AssetName   string `json:"assetName"`
	AssetURL    string `json:"assetUrl"`
	AssetSize   int64  `json:"assetSize"`
	SHA256      string `json:"sha256,omitempty"`
}

type updateStatus struct {
	CurrentVersion  string         `json:"currentVersion"`
	BundledVersion  string         `json:"bundledVersion,omitempty"`
	IsOverride      bool           `json:"isOverride"`
	DefaultRepo     string         `json:"defaultRepo"`
	RepoURL         string         `json:"repoUrl"`
	State           string         `json:"state"`
	Progress        int            `json:"progress"`
	DownloadedBytes int64          `json:"downloadedBytes"`
	TotalBytes      int64          `json:"totalBytes"`
	TargetVersion   string         `json:"targetVersion,omitempty"`
	Error           string         `json:"error,omitempty"`
	LastCheckedAt   string         `json:"lastCheckedAt,omitempty"`
	BootID          string         `json:"bootId"`
	Latest          *releaseInfo   `json:"latest,omitempty"`
	Settings        updateSettings `json:"settings"`
}

type githubRelease struct {
	TagName     string        `json:"tag_name"`
	Name        string        `json:"name"`
	Body        string        `json:"body"`
	Draft       bool          `json:"draft"`
	Prerelease  bool          `json:"prerelease"`
	PublishedAt string        `json:"published_at"`
	HTMLURL     string        `json:"html_url"`
	Assets      []githubAsset `json:"assets"`
}

type githubAsset struct {
	Name               string `json:"name"`
	BrowserDownloadURL string `json:"browser_download_url"`
	Size               int64  `json:"size"`
	Digest             string `json:"digest"`
}

var errReleaseNotFound = errors.New("release not found")

type updater struct {
	dataDir        string
	currentVersion string
	bundledBin     string
	bundledVersion string
	isOverride     bool
	defaultRepo    string
	apiBase        string
	webBase        string
	arch           string
	bootID         string
	client         *http.Client
	verifyBin      func(ctx context.Context, binPath, expectedVersion string) error
	restart        func(binPath string)
	restartDelay   time.Duration

	mu          sync.Mutex
	busy        bool
	state       string
	progress    int
	downloaded  int64
	total       int64
	targetVer   string
	lastErr     string
	lastChecked time.Time
	failedAuto  string
	latest      *releaseInfo
	settings    updateSettings
}

func defaultUpdateSettings(defaultRepo string) updateSettings {
	return updateSettings{
		Repo:               defaultRepo,
		AutoCheck:          true,
		AutoUpgrade:        true,
		CheckIntervalHours: defaultIntervalHrs,
		ProxyURL:           "",
	}
}

func randomHex(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("%x", time.Now().UnixNano())
	}
	return hex.EncodeToString(b)
}

func newUpdater(dataDir, currentVersion, repo string) *updater {
	defRepo, err := normalizeRepo(repo, "zydovech/fnos-mantoupt")
	if err != nil {
		defRepo = "zydovech/fnos-mantoupt"
	}
	u := &updater{
		dataDir:        dataDir,
		currentVersion: strings.TrimPrefix(strings.TrimSpace(currentVersion), "v"),
		bundledBin:     os.Getenv("MANTOUPT_BUNDLED_BIN"),
		defaultRepo:    defRepo,
		apiBase:        "https://api.github.com",
		webBase:        "https://github.com",
		arch:           runtime.GOARCH,
		bootID:         randomHex(8),
		state:          "idle",
		settings:       defaultUpdateSettings(defRepo),
		restartDelay:   350 * time.Millisecond,
	}
	u.client = &http.Client{Timeout: 25 * time.Second}
	u.verifyBin = verifyBinaryVersion
	u.detectRuntimeOrigin()
	u.loadSettings()
	return u
}

func (u *updater) detectRuntimeOrigin() {
	if u.bundledBin == "" {
		return
	}
	exe, err := os.Executable()
	if err != nil {
		return
	}
	resolvedExe, err := filepath.EvalSymlinks(exe)
	if err != nil {
		resolvedExe = exe
	}
	resolvedBundled, err := filepath.EvalSymlinks(u.bundledBin)
	if err != nil {
		resolvedBundled = u.bundledBin
	}
	if resolvedExe != resolvedBundled {
		u.isOverride = true
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		if out, err := exec.CommandContext(ctx, u.bundledBin, "--version").Output(); err == nil {
			v := strings.TrimPrefix(strings.TrimSpace(string(out)), "v")
			if _, ok := parseVersion(v); ok {
				u.bundledVersion = v
			}
		}
	}
}

func (u *updater) settingsPath() string {
	return filepath.Join(u.dataDir, "update-settings.json")
}

func (u *updater) updatesDir() string {
	return filepath.Join(u.dataDir, "updates")
}

func (u *updater) loadSettings() {
	if u.dataDir == "" {
		return
	}
	data, err := os.ReadFile(u.settingsPath())
	if err != nil {
		return
	}
	var s updateSettings
	if json.Unmarshal(data, &s) != nil {
		return
	}
	s = normalizeSettings(s, u.defaultRepo)
	u.settings = s
}

func normalizeSettings(s updateSettings, defaultRepo string) updateSettings {
	if cleanedRepo, err := normalizeRepo(s.Repo, defaultRepo); err == nil {
		s.Repo = cleanedRepo
	} else {
		s.Repo = defaultRepo
	}
	if s.CheckIntervalHours < 1 {
		s.CheckIntervalHours = defaultIntervalHrs
	}
	if s.CheckIntervalHours > 168 {
		s.CheckIntervalHours = 168
	}
	if s.AutoUpgrade {
		s.AutoCheck = true
	}
	if cleaned, err := normalizeProxyURL(s.ProxyURL); err == nil {
		s.ProxyURL = cleaned
	} else {
		s.ProxyURL = ""
	}
	return s
}

func isRepoOwnerChar(r rune) bool {
	return (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '-'
}

func isRepoNameChar(r rune) bool {
	return isRepoOwnerChar(r) || r == '_' || r == '.'
}

func normalizeRepo(raw, fallback string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return fallback, nil
	}
	const repoErr = "GitHub 仓库格式无效，请使用 owner/repo（例如 zydovech/fnos-mantoupt）"
	if strings.ContainsAny(trimmed, " \t\r\n?#@\\") {
		return "", errors.New(repoErr)
	}
	lower := strings.ToLower(trimmed)
	for _, p := range []string{"https://github.com/", "http://github.com/", "github.com/"} {
		if strings.HasPrefix(lower, p) {
			trimmed = trimmed[len(p):]
			break
		}
	}
	trimmed = strings.Trim(trimmed, "/")
	if strings.HasSuffix(strings.ToLower(trimmed), ".git") {
		trimmed = trimmed[:len(trimmed)-4]
	}
	parts := strings.Split(trimmed, "/")
	if len(parts) != 2 {
		return "", errors.New(repoErr)
	}
	owner, name := parts[0], parts[1]
	if len(owner) == 0 || len(owner) > 39 || owner[0] == '-' || owner[len(owner)-1] == '-' {
		return "", errors.New(repoErr)
	}
	for _, r := range owner {
		if !isRepoOwnerChar(r) {
			return "", errors.New(repoErr)
		}
	}
	if len(name) == 0 || len(name) > 100 || name == "." || name == ".." {
		return "", errors.New(repoErr)
	}
	for _, r := range name {
		if !isRepoNameChar(r) {
			return "", errors.New(repoErr)
		}
	}
	return owner + "/" + name, nil
}

func normalizeProxyURL(raw string) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", nil
	}
	if strings.ContainsAny(trimmed, " \t\r\n") {
		return "", errors.New("代理地址不能包含空格或换行")
	}
	parsed, err := url.Parse(trimmed)
	if err != nil || parsed.Scheme != "https" || parsed.Host == "" || parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" {
		return "", errors.New("代理地址需为有效的 HTTPS 地址，例如 https://gh-proxy.com/")
	}
	if !strings.HasSuffix(trimmed, "/") {
		trimmed += "/"
	}
	return trimmed, nil
}

func (u *updater) saveSettings(s updateSettings) error {
	if u.dataDir == "" {
		return nil
	}
	if err := os.MkdirAll(u.dataDir, 0700); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(u.dataDir, ".update-settings-")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)
	if err := os.Chmod(tmpName, 0600); err != nil {
		tmp.Close()
		return err
	}
	if err := json.NewEncoder(tmp).Encode(s); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmpName, u.settingsPath())
}

func parseVersion(raw string) ([3]int, bool) {
	var out [3]int
	cleaned := strings.TrimPrefix(strings.TrimPrefix(strings.TrimSpace(raw), "v"), "V")
	if cleaned == "" || strings.ContainsAny(cleaned, "-+") {
		return out, false
	}
	parts := strings.Split(cleaned, ".")
	if len(parts) < 2 || len(parts) > 3 {
		return out, false
	}
	for i, part := range parts {
		if part == "" {
			return out, false
		}
		for _, r := range part {
			if r < '0' || r > '9' {
				return out, false
			}
		}
		n, err := strconv.Atoi(part)
		if err != nil || n < 0 {
			return out, false
		}
		out[i] = n
	}
	return out, true
}

func versionGreater(candidate, current string) bool {
	a, okA := parseVersion(candidate)
	b, okB := parseVersion(current)
	if !okA || !okB {
		return false
	}
	for i := 0; i < 3; i++ {
		if a[i] != b[i] {
			return a[i] > b[i]
		}
	}
	return false
}

func (u *updater) snapshot() updateStatus {
	u.mu.Lock()
	defer u.mu.Unlock()
	var latestCopy *releaseInfo
	if u.latest != nil {
		cp := *u.latest
		latestCopy = &cp
	}
	var checked string
	if !u.lastChecked.IsZero() {
		checked = u.lastChecked.UTC().Format(time.RFC3339)
	}
	activeRepo := u.settings.Repo
	if activeRepo == "" {
		activeRepo = u.defaultRepo
	}
	return updateStatus{
		CurrentVersion:  u.currentVersion,
		BundledVersion:  u.bundledVersion,
		IsOverride:      u.isOverride,
		DefaultRepo:     u.defaultRepo,
		RepoURL:         strings.TrimRight(u.webBase, "/") + "/" + activeRepo,
		State:           u.state,
		Progress:        u.progress,
		DownloadedBytes: u.downloaded,
		TotalBytes:      u.total,
		TargetVersion:   u.targetVer,
		Error:           u.lastErr,
		LastCheckedAt:   checked,
		BootID:          u.bootID,
		Latest:          latestCopy,
		Settings:        u.settings,
	}
}

func (u *updater) serveHTTP(w http.ResponseWriter, r *http.Request, sub string) {
	switch {
	case sub == "status" && r.Method == http.MethodGet:
		writeJSON(w, http.StatusOK, u.snapshot())
	case sub == "check" && r.Method == http.MethodPost:
		if _, err := u.check(r.Context(), false); err != nil {
			writeJSON(w, http.StatusOK, u.snapshot())
			return
		}
		writeJSON(w, http.StatusOK, u.snapshot())
	case sub == "apply" && r.Method == http.MethodPost:
		if err := u.startApply(); err != nil {
			problem(w, http.StatusConflict, err.Error())
			return
		}
		writeJSON(w, http.StatusAccepted, u.snapshot())
	case sub == "settings" && r.Method == http.MethodPost:
		u.handleSettings(w, r)
	case sub == "rollback" && r.Method == http.MethodPost:
		if err := u.startRollback(); err != nil {
			problem(w, http.StatusBadRequest, err.Error())
			return
		}
		writeJSON(w, http.StatusAccepted, u.snapshot())
	default:
		http.NotFound(w, r)
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func (u *updater) handleSettings(w http.ResponseWriter, r *http.Request) {
	var req updateSettings
	if err := json.NewDecoder(io.LimitReader(r.Body, 16<<10)).Decode(&req); err != nil {
		problem(w, http.StatusBadRequest, "升级设置格式无效")
		return
	}
	cleanedRepo, err := normalizeRepo(req.Repo, u.defaultRepo)
	if err != nil {
		problem(w, http.StatusBadRequest, err.Error())
		return
	}
	cleanedProxy, err := normalizeProxyURL(req.ProxyURL)
	if err != nil {
		problem(w, http.StatusBadRequest, err.Error())
		return
	}
	req.Repo = cleanedRepo
	req.ProxyURL = cleanedProxy
	req = normalizeSettings(req, u.defaultRepo)
	u.mu.Lock()
	repoChanged := req.Repo != u.settings.Repo
	if repoChanged && u.busy {
		u.mu.Unlock()
		problem(w, http.StatusConflict, "正在执行更新操作，请稍后再修改仓库地址")
		return
	}
	if err := u.saveSettings(req); err != nil {
		u.mu.Unlock()
		problem(w, http.StatusInternalServerError, "无法保存升级设置")
		return
	}
	u.settings = req
	if repoChanged {
		u.latest = nil
		u.state = "idle"
		u.lastChecked = time.Time{}
		u.lastErr = ""
		u.failedAuto = ""
	}
	u.mu.Unlock()
	writeJSON(w, http.StatusOK, u.snapshot())
}

func (u *updater) allowedHost(target *url.URL, proxyURL string) bool {
	if target == nil {
		return false
	}
	for _, base := range []string{u.apiBase, u.webBase} {
		if baseURL, err := url.Parse(base); err == nil && baseURL.Host != "" && strings.EqualFold(target.Host, baseURL.Host) {
			return target.Scheme == baseURL.Scheme
		}
	}
	if target.Scheme != "https" {
		return false
	}
	host := strings.ToLower(target.Hostname())
	if host == "github.com" || host == "api.github.com" ||
		strings.HasSuffix(host, ".github.com") || strings.HasSuffix(host, ".githubusercontent.com") {
		return true
	}
	if proxyURL != "" {
		if parsed, err := url.Parse(proxyURL); err == nil && strings.EqualFold(host, parsed.Hostname()) {
			return true
		}
	}
	return false
}

func (u *updater) downloadClient(proxyURL string, timeout time.Duration) *http.Client {
	return &http.Client{
		Timeout:   timeout,
		Transport: u.client.Transport,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 10 {
				return errors.New("重定向次数过多")
			}
			if !u.allowedHost(req.URL, proxyURL) {
				return fmt.Errorf("拒绝访问不受信任的下载地址: %s", req.URL.Hostname())
			}
			return nil
		},
	}
}

func (u *updater) fetchJSON(ctx context.Context, rawURL, proxyURL string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "mantoupt/"+u.currentVersion)
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	resp, err := u.downloadClient(proxyURL, 15*time.Second).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, errReleaseNotFound
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GitHub API 返回状态码 %d", resp.StatusCode)
	}
	return io.ReadAll(io.LimitReader(resp.Body, maxReleaseJSONBytes))
}

func extractTagFromURL(raw string) string {
	idx := strings.Index(raw, "/releases/tag/")
	if idx < 0 {
		return ""
	}
	rest := raw[idx+len("/releases/tag/"):]
	if cut := strings.IndexAny(rest, "?#/"); cut >= 0 {
		rest = rest[:cut]
	}
	tag, err := url.PathUnescape(strings.TrimSpace(rest))
	if err != nil {
		return ""
	}
	if _, ok := parseVersion(tag); !ok {
		return ""
	}
	return tag
}

func (u *updater) fetchLatestViaAPI(ctx context.Context, repo, proxyURL string) (*githubRelease, error) {
	endpoint := strings.TrimRight(u.apiBase, "/") + "/repos/" + repo + "/releases/latest"
	body, err := u.fetchJSON(ctx, endpoint, "")
	if err != nil && !errors.Is(err, errReleaseNotFound) && proxyURL != "" {
		body, err = u.fetchJSON(ctx, proxyURL+endpoint, proxyURL)
	}
	if err != nil {
		return nil, err
	}
	var rel githubRelease
	if err := json.Unmarshal(body, &rel); err != nil {
		return nil, fmt.Errorf("parse release json: %w", err)
	}
	return &rel, nil
}

func (u *updater) fetchLatestViaRedirect(ctx context.Context, repo, proxyURL string) (*githubRelease, error) {
	base := strings.TrimRight(u.webBase, "/") + "/" + repo + "/releases"
	latestURL := base + "/latest"

	probe := func(targetURL, activeProxy string) (string, error) {
		var foundTag string
		client := &http.Client{
			Timeout:   15 * time.Second,
			Transport: u.client.Transport,
			CheckRedirect: func(req *http.Request, via []*http.Request) error {
				if !u.allowedHost(req.URL, activeProxy) {
					return fmt.Errorf("拒绝访问不受信任的地址: %s", req.URL.Hostname())
				}
				if tag := extractTagFromURL(req.URL.String()); tag != "" {
					foundTag = tag
					return http.ErrUseLastResponse
				}
				if len(via) >= 5 {
					return errors.New("重定向次数过多")
				}
				return nil
			},
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, targetURL, nil)
		if err != nil {
			return "", err
		}
		req.Header.Set("User-Agent", "mantoupt/"+u.currentVersion)
		resp, err := client.Do(req)
		if err != nil {
			return "", err
		}
		defer resp.Body.Close()
		io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
		if foundTag != "" {
			return foundTag, nil
		}
		if loc := resp.Header.Get("Location"); loc != "" {
			if tag := extractTagFromURL(loc); tag != "" {
				return tag, nil
			}
		}
		if resp.Request != nil && resp.Request.URL != nil {
			if tag := extractTagFromURL(resp.Request.URL.String()); tag != "" {
				return tag, nil
			}
		}
		if resp.StatusCode == http.StatusNotFound || resp.StatusCode == http.StatusOK {
			return "", errReleaseNotFound
		}
		return "", fmt.Errorf("GitHub 页面返回状态码 %d", resp.StatusCode)
	}

	var tag string
	var err error
	if proxyURL != "" {
		tag, err = probe(proxyURL+latestURL, proxyURL)
		if err != nil && !errors.Is(err, errReleaseNotFound) {
			tag, err = probe(latestURL, "")
		}
	} else {
		tag, err = probe(latestURL, "")
	}
	if err != nil {
		return nil, err
	}

	ver := strings.TrimPrefix(strings.TrimPrefix(tag, "v"), "V")
	return &githubRelease{
		TagName: tag,
		Name:    "馒头 PT " + ver,
		HTMLURL: base + "/tag/" + tag,
		Assets: []githubAsset{
			{
				Name:               "mantoupt.fpk",
				BrowserDownloadURL: base + "/download/" + tag + "/mantoupt.fpk",
			},
			{
				Name:               "SHA256SUMS.txt",
				BrowserDownloadURL: base + "/download/" + tag + "/SHA256SUMS.txt",
			},
		},
	}, nil
}

func (u *updater) check(ctx context.Context, fromLoop bool) (*releaseInfo, error) {
	u.mu.Lock()
	if u.busy {
		u.mu.Unlock()
		return nil, errors.New("正在执行更新操作，请稍候")
	}
	u.busy = true
	prevState := u.state
	u.state = "checking"
	u.lastErr = ""
	repo := u.settings.Repo
	if repo == "" {
		repo = u.defaultRepo
	}
	proxyURL := u.settings.ProxyURL
	u.mu.Unlock()

	defer func() {
		u.mu.Lock()
		u.busy = false
		if u.state == "checking" {
			u.state = prevState
		}
		u.mu.Unlock()
	}()

	rel, err := u.fetchLatestViaAPI(ctx, repo, proxyURL)
	if err != nil && !errors.Is(err, errReleaseNotFound) {
		if fallbackRel, fallbackErr := u.fetchLatestViaRedirect(ctx, repo, proxyURL); fallbackErr == nil {
			rel, err = fallbackRel, nil
		} else if errors.Is(fallbackErr, errReleaseNotFound) {
			err = errReleaseNotFound
		}
	}
	if err != nil {
		u.mu.Lock()
		u.lastChecked = time.Now()
		u.state = "error"
		if errors.Is(err, errReleaseNotFound) {
			u.lastErr = "该 GitHub 仓库暂无可拉取的 Release 版本"
		} else {
			u.lastErr = "检查更新失败，请检查网络连接、仓库地址或配置 GitHub 加速地址"
		}
		u.mu.Unlock()
		return nil, err
	}
	if rel.Draft || rel.Prerelease {
		u.mu.Lock()
		u.lastChecked = time.Now()
		u.state = "up_to_date"
		u.mu.Unlock()
		return nil, nil
	}

	version := strings.TrimPrefix(strings.TrimPrefix(strings.TrimSpace(rel.TagName), "v"), "V")
	if _, ok := parseVersion(version); !ok {
		u.mu.Lock()
		u.lastChecked = time.Now()
		u.state = "error"
		u.lastErr = "最新版本号格式不受支持: " + rel.TagName
		u.mu.Unlock()
		return nil, errors.New("invalid release version")
	}

	var fpkAsset *githubAsset
	var sumsAsset *githubAsset
	for i := range rel.Assets {
		a := &rel.Assets[i]
		lower := strings.ToLower(a.Name)
		if lower == "mantoupt.fpk" || (fpkAsset == nil && strings.HasSuffix(lower, ".fpk") && strings.Contains(lower, "mantoupt")) {
			fpkAsset = a
		}
		if lower == "sha256sums.txt" {
			sumsAsset = a
		}
	}
	if fpkAsset == nil {
		u.mu.Lock()
		u.lastChecked = time.Now()
		u.state = "error"
		u.lastErr = "最新版本未包含 mantoupt.fpk 安装包"
		u.mu.Unlock()
		return nil, errors.New("missing fpk asset")
	}

	expectedHash, err := u.resolveAssetSHA256(ctx, fpkAsset, sumsAsset, proxyURL)
	if err != nil && versionGreater(version, u.currentVersion) {
		u.mu.Lock()
		u.lastChecked = time.Now()
		u.state = "error"
		u.lastErr = err.Error()
		u.mu.Unlock()
		return nil, err
	}

	info := &releaseInfo{
		Version:     version,
		TagName:     rel.TagName,
		Name:        rel.Name,
		Notes:       strings.TrimSpace(rel.Body),
		PublishedAt: rel.PublishedAt,
		ReleaseURL:  rel.HTMLURL,
		AssetName:   fpkAsset.Name,
		AssetURL:    fpkAsset.BrowserDownloadURL,
		AssetSize:   fpkAsset.Size,
		SHA256:      expectedHash,
	}

	hasUpdate := versionGreater(version, u.currentVersion)
	u.mu.Lock()
	u.lastChecked = time.Now()
	u.latest = info
	u.lastErr = ""
	if hasUpdate {
		u.state = "available"
		if !fromLoop {
			u.failedAuto = ""
		}
	} else {
		u.state = "up_to_date"
	}
	u.mu.Unlock()
	return info, nil
}

func isValidSHA256Hex(s string) bool {
	if len(s) != 64 {
		return false
	}
	_, err := hex.DecodeString(s)
	return err == nil
}

func parseSHA256Sums(content, filename string) string {
	scanner := bufio.NewScanner(strings.NewReader(content))
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) < 2 {
			continue
		}
		sum := strings.ToLower(fields[0])
		name := strings.TrimPrefix(strings.TrimPrefix(fields[1], "*"), "./")
		if name == filename && isValidSHA256Hex(sum) {
			return sum
		}
	}
	return ""
}

func (u *updater) resolveAssetSHA256(ctx context.Context, fpk *githubAsset, sums *githubAsset, proxyURL string) (string, error) {
	var apiDigest string
	if strings.HasPrefix(strings.ToLower(fpk.Digest), "sha256:") {
		cand := strings.ToLower(strings.TrimSpace(fpk.Digest[7:]))
		if isValidSHA256Hex(cand) {
			apiDigest = cand
		}
	}

	var fileDigest string
	if sums != nil && sums.BrowserDownloadURL != "" {
		dlURL := sums.BrowserDownloadURL
		if proxyURL != "" {
			dlURL = proxyURL + dlURL
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, dlURL, nil)
		if err == nil {
			req.Header.Set("User-Agent", "mantoupt/"+u.currentVersion)
			resp, err := u.downloadClient(proxyURL, 15*time.Second).Do(req)
			if err != nil && proxyURL != "" {
				reqDirect, reqErr := http.NewRequestWithContext(ctx, http.MethodGet, sums.BrowserDownloadURL, nil)
				if reqErr == nil {
					reqDirect.Header.Set("User-Agent", "mantoupt/"+u.currentVersion)
					resp, err = u.downloadClient("", 15*time.Second).Do(reqDirect)
				}
			}
			if err == nil {
				defer resp.Body.Close()
				if resp.StatusCode == http.StatusOK {
					raw, readErr := io.ReadAll(io.LimitReader(resp.Body, maxChecksumBytes))
					if readErr == nil {
						fileDigest = parseSHA256Sums(string(raw), fpk.Name)
					}
				}
			}
		}
	}

	if apiDigest != "" && fileDigest != "" && subtle.ConstantTimeCompare([]byte(apiDigest), []byte(fileDigest)) != 1 {
		return "", errors.New("发布包校验和不一致，已拒绝安装")
	}
	if fileDigest != "" {
		return fileDigest, nil
	}
	if apiDigest != "" {
		return apiDigest, nil
	}
	return "", errors.New("发布包缺少 SHA-256 校验信息，已拒绝自动安装")
}

func (u *updater) startApply() error {
	u.mu.Lock()
	if u.busy {
		u.mu.Unlock()
		return errors.New("正在执行更新操作，请稍候")
	}
	if u.latest == nil || !versionGreater(u.latest.Version, u.currentVersion) {
		u.mu.Unlock()
		return errors.New("当前已是最新版本，请先检查更新")
	}
	if !isValidSHA256Hex(u.latest.SHA256) {
		u.mu.Unlock()
		return errors.New("发布包缺少有效的 SHA-256 校验信息")
	}
	rel := *u.latest
	proxyURL := u.settings.ProxyURL
	u.busy = true
	u.state = "downloading"
	u.progress = 0
	u.downloaded = 0
	u.total = rel.AssetSize
	u.targetVer = rel.Version
	u.lastErr = ""
	u.mu.Unlock()

	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancel()
		if err := u.applyRelease(ctx, rel, proxyURL); err != nil {
			log.Printf("update apply failed (%s): %v", rel.Version, err)
			u.mu.Lock()
			u.busy = false
			u.state = "error"
			u.lastErr = err.Error()
			u.failedAuto = rel.Version
			u.mu.Unlock()
		}
	}()
	return nil
}

func (u *updater) applyRelease(ctx context.Context, rel releaseInfo, proxyURL string) error {
	tmpDir := filepath.Join(u.updatesDir(), "tmp")
	if err := os.MkdirAll(tmpDir, 0700); err != nil {
		return fmt.Errorf("无法创建更新缓存目录: %w", err)
	}
	fpkFile := filepath.Join(tmpDir, "mantoupt-"+randomHex(6)+".fpk")
	defer os.Remove(fpkFile)

	if err := u.downloadFPK(ctx, rel, proxyURL, fpkFile); err != nil {
		return err
	}

	u.mu.Lock()
	u.state = "verifying"
	u.progress = 100
	u.mu.Unlock()

	stagingDir, err := os.MkdirTemp(u.updatesDir(), "staging-")
	if err != nil {
		return fmt.Errorf("无法创建临时解压目录: %w", err)
	}
	if err := os.Chmod(stagingDir, 0755); err != nil {
		os.RemoveAll(stagingDir)
		return err
	}
	cleanupStaging := true
	defer func() {
		if cleanupStaging {
			os.RemoveAll(stagingDir)
		}
	}()

	if err := u.extractAndVerifyFPK(fpkFile, rel.Version, stagingDir); err != nil {
		return err
	}

	u.mu.Lock()
	u.state = "applying"
	u.mu.Unlock()

	stagedBin := filepath.Join(stagingDir, "mantoupt")
	if u.verifyBin != nil {
		verifyCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
		err := u.verifyBin(verifyCtx, stagedBin, rel.Version)
		cancel()
		if err != nil {
			return fmt.Errorf("新版本自检失败: %w", err)
		}
	}

	releasesDir := filepath.Join(u.updatesDir(), "releases")
	if err := os.MkdirAll(releasesDir, 0755); err != nil {
		return fmt.Errorf("无法创建版本目录: %w", err)
	}
	finalDir := filepath.Join(releasesDir, rel.Version)
	os.RemoveAll(finalDir)
	if err := os.Rename(stagingDir, finalDir); err != nil {
		return fmt.Errorf("无法提交新版本目录: %w", err)
	}
	cleanupStaging = false

	if err := atomicSymlink(filepath.Join("releases", rel.Version), filepath.Join(u.updatesDir(), "current")); err != nil {
		return fmt.Errorf("无法切换新版本链接: %w", err)
	}
	u.pruneOldReleases(rel.Version)

	u.mu.Lock()
	u.state = "restarting"
	u.targetVer = rel.Version
	u.lastErr = ""
	u.mu.Unlock()

	if u.restart != nil {
		newBin := filepath.Join(u.updatesDir(), "current", "mantoupt")
		delay := u.restartDelay
		go func() {
			if delay > 0 {
				time.Sleep(delay)
			}
			u.restart(newBin)
		}()
	} else {
		u.mu.Lock()
		u.busy = false
		u.mu.Unlock()
	}
	return nil
}

func (u *updater) downloadFPK(ctx context.Context, rel releaseInfo, proxyURL, destPath string) error {
	targetURL := rel.AssetURL
	activeProxy := proxyURL
	if proxyURL != "" {
		targetURL = proxyURL + rel.AssetURL
	}
	parsed, err := url.Parse(targetURL)
	if err != nil || !u.allowedHost(parsed, activeProxy) {
		return errors.New("安装包下载地址不受信任")
	}

	doRequest := func(rawURL, pURL string) (*http.Response, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", "mantoupt/"+u.currentVersion)
		return u.downloadClient(pURL, 4*time.Minute).Do(req)
	}

	resp, err := doRequest(targetURL, activeProxy)
	if err != nil && proxyURL != "" {
		resp, err = doRequest(rel.AssetURL, "")
	}
	if err != nil {
		return errors.New("下载安装包失败，请检查网络连接")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("下载安装包失败，状态码 %d", resp.StatusCode)
	}
	if resp.ContentLength > maxFPKBytes {
		return errors.New("安装包体积超过安全限制")
	}

	out, err := os.OpenFile(destPath, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0600)
	if err != nil {
		return err
	}
	defer out.Close()

	total := rel.AssetSize
	if resp.ContentLength > 0 {
		total = resp.ContentLength
	}
	u.mu.Lock()
	u.total = total
	u.mu.Unlock()

	hasher := sha256.New()
	reader := io.LimitReader(resp.Body, maxFPKBytes+1)
	buf := make([]byte, 32*1024)
	var written int64
	for {
		n, readErr := reader.Read(buf)
		if n > 0 {
			written += int64(n)
			if written > maxFPKBytes {
				return errors.New("安装包体积超过安全限制")
			}
			if _, err := out.Write(buf[:n]); err != nil {
				return err
			}
			hasher.Write(buf[:n])
			pct := 0
			if total > 0 {
				pct = int(written * 100 / total)
				if pct > 99 {
					pct = 99
				}
			}
			u.mu.Lock()
			u.downloaded = written
			u.progress = pct
			u.mu.Unlock()
		}
		if errors.Is(readErr, io.EOF) {
			break
		}
		if readErr != nil {
			return errors.New("下载安装包时连接中断")
		}
	}
	if err := out.Close(); err != nil {
		return err
	}

	actualHash := hex.EncodeToString(hasher.Sum(nil))
	if subtle.ConstantTimeCompare([]byte(actualHash), []byte(strings.ToLower(rel.SHA256))) != 1 {
		return errors.New("安装包 SHA-256 校验失败，文件可能已损坏")
	}
	return nil
}

func (u *updater) expectedPlatform() string {
	switch u.arch {
	case "amd64":
		return "x86"
	case "arm64":
		return "arm"
	default:
		return u.arch
	}
}

func parseManifest(data []byte) map[string]string {
	out := make(map[string]string)
	scanner := bufio.NewScanner(bytes.NewReader(data))
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if ok {
			out[strings.TrimSpace(k)] = strings.TrimSpace(v)
		}
	}
	return out
}

func (u *updater) extractAndVerifyFPK(fpkPath, expectedVersion, stagingDir string) error {
	f, err := os.Open(fpkPath)
	if err != nil {
		return err
	}
	defer f.Close()

	gz, err := gzip.NewReader(f)
	if err != nil {
		return errors.New("安装包格式无效（非有效的 gzip 归档）")
	}
	defer gz.Close()

	tr := tar.NewReader(gz)
	var manifestBytes []byte
	var appTgzPath string
	var appTgzMD5 string
	defer func() {
		if appTgzPath != "" {
			os.Remove(appTgzPath)
		}
	}()

	for {
		hdr, err := tr.Next()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return errors.New("安装包归档已损坏")
		}
		name := strings.TrimPrefix(path.Clean(hdr.Name), "./")
		switch name {
		case "manifest":
			if hdr.Typeflag != tar.TypeReg {
				return errors.New("安装包 manifest 类型异常")
			}
			manifestBytes, err = io.ReadAll(io.LimitReader(tr, maxManifestBytes+1))
			if err != nil || len(manifestBytes) > maxManifestBytes {
				return errors.New("无法读取安装包 manifest")
			}
		case "app.tgz":
			if hdr.Typeflag != tar.TypeReg {
				return errors.New("安装包 app.tgz 类型异常")
			}
			tmp, err := os.CreateTemp(filepath.Dir(fpkPath), "app-*.tgz")
			if err != nil {
				return err
			}
			appTgzPath = tmp.Name()
			h := md5.New()
			n, copyErr := io.Copy(io.MultiWriter(tmp, h), io.LimitReader(tr, maxFPKBytes+1))
			closeErr := tmp.Close()
			if copyErr != nil || closeErr != nil || n > maxFPKBytes {
				return errors.New("无法提取应用包 app.tgz")
			}
			appTgzMD5 = hex.EncodeToString(h.Sum(nil))
		}
	}

	if len(manifestBytes) == 0 || appTgzPath == "" {
		return errors.New("安装包缺少 manifest 或 app.tgz")
	}
	meta := parseManifest(manifestBytes)
	if meta["appname"] != "mantoupt" {
		return errors.New("安装包应用标识不匹配")
	}
	if p := meta["platform"]; p != "" && p != "all" && p != u.expectedPlatform() {
		return fmt.Errorf("安装包架构 (%s) 与当前设备 (%s) 不匹配", p, u.expectedPlatform())
	}
	if meta["version"] != expectedVersion || !versionGreater(meta["version"], u.currentVersion) {
		return errors.New("安装包版本与预期不符")
	}
	if sum := strings.ToLower(meta["checksum"]); sum != "" && sum != appTgzMD5 {
		return errors.New("安装包内部校验和 (checksum) 验证失败")
	}

	if err := extractAppArchive(appTgzPath, stagingDir); err != nil {
		return err
	}

	binPath := filepath.Join(stagingDir, "mantoupt")
	binFile, err := os.Open(binPath)
	if err != nil {
		return errors.New("安装包缺少 mantoupt 主程序")
	}
	magic := make([]byte, 4)
	_, readErr := io.ReadFull(binFile, magic)
	binFile.Close()
	if readErr != nil || !bytes.Equal(magic, []byte{0x7f, 'E', 'L', 'F'}) {
		return errors.New("mantoupt 主程序格式无效")
	}
	if _, err := os.Stat(filepath.Join(stagingDir, "www", "index.html")); err != nil {
		return errors.New("安装包缺少前端页面文件 www/index.html")
	}
	return nil
}

func cleanArchiveMember(name string) (string, bool) {
	if name == "" || strings.ContainsRune(name, '\x00') || strings.ContainsRune(name, '\\') {
		return "", false
	}
	trimmed := strings.TrimPrefix(name, "./")
	if strings.HasPrefix(trimmed, "/") {
		return "", false
	}
	cleaned := path.Clean(trimmed)
	if cleaned == "." || cleaned == ".." || strings.HasPrefix(cleaned, "../") {
		return "", false
	}
	return cleaned, true
}

func extractAppArchive(tgzPath, destDir string) error {
	f, err := os.Open(tgzPath)
	if err != nil {
		return err
	}
	defer f.Close()

	gz, err := gzip.NewReader(f)
	if err != nil {
		return errors.New("app.tgz 格式无效")
	}
	defer gz.Close()

	tr := tar.NewReader(gz)
	var totalBytes int64
	var fileCount int
	for {
		hdr, err := tr.Next()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return errors.New("app.tgz 内容已损坏")
		}
		if hdr.Name == "." || hdr.Name == "./" {
			continue
		}
		cleaned, ok := cleanArchiveMember(hdr.Name)
		if !ok {
			return errors.New("app.tgz 包含非法文件路径")
		}
		if cleaned != "mantoupt" && cleaned != "www" && !strings.HasPrefix(cleaned, "www/") {
			continue
		}
		fileCount++
		if fileCount > maxExtractedFiles {
			return errors.New("app.tgz 文件数量超过限制")
		}
		target := filepath.Join(destDir, filepath.FromSlash(cleaned))
		rel, err := filepath.Rel(destDir, target)
		if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(os.PathSeparator)) {
			return errors.New("app.tgz 存在越界文件路径")
		}

		switch hdr.Typeflag {
		case tar.TypeDir:
			if err := os.MkdirAll(target, 0755); err != nil {
				return err
			}
		case tar.TypeReg:
			if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
				return err
			}
			mode := os.FileMode(0644)
			if cleaned == "mantoupt" {
				mode = 0755
			}
			out, err := os.OpenFile(target, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, mode)
			if err != nil {
				return err
			}
			remaining := maxExtractedBytes - totalBytes
			n, copyErr := io.Copy(out, io.LimitReader(tr, remaining+1))
			closeErr := out.Close()
			if copyErr != nil || closeErr != nil {
				return errors.New("解压应用文件失败")
			}
			totalBytes += n
			if totalBytes > maxExtractedBytes {
				return errors.New("解压后的文件总大小超过安全限制")
			}
		default:
			return errors.New("app.tgz 包含不受支持的特殊文件类型")
		}
	}
	return nil
}

func verifyBinaryVersion(ctx context.Context, binPath, expectedVersion string) error {
	out, err := exec.CommandContext(ctx, binPath, "--version").Output()
	if err != nil {
		return err
	}
	actual := strings.TrimPrefix(strings.TrimSpace(string(out)), "v")
	if actual != expectedVersion {
		return fmt.Errorf("版本输出不匹配: got %q want %q", actual, expectedVersion)
	}
	return nil
}

func atomicSymlink(target, linkPath string) error {
	dir := filepath.Dir(linkPath)
	tmpLink := filepath.Join(dir, ".current-"+randomHex(6))
	if err := os.Symlink(target, tmpLink); err != nil {
		return err
	}
	if err := os.Rename(tmpLink, linkPath); err != nil {
		os.Remove(tmpLink)
		return err
	}
	return nil
}

func (u *updater) pruneOldReleases(keepVersion string) {
	releasesDir := filepath.Join(u.updatesDir(), "releases")
	entries, err := os.ReadDir(releasesDir)
	if err != nil {
		return
	}
	var others []string
	for _, entry := range entries {
		if entry.IsDir() && entry.Name() != keepVersion {
			others = append(others, entry.Name())
		}
	}
	sort.Slice(others, func(i, j int) bool {
		return versionGreater(others[i], others[j])
	})
	for i := 1; i < len(others); i++ {
		os.RemoveAll(filepath.Join(releasesDir, others[i]))
	}
}

func (u *updater) startRollback() error {
	u.mu.Lock()
	if u.busy {
		u.mu.Unlock()
		return errors.New("正在执行更新操作，请稍候")
	}
	if !u.isOverride || u.bundledBin == "" {
		u.mu.Unlock()
		return errors.New("当前运行的就是安装包自带版本，无需回滚")
	}
	if _, err := os.Stat(u.bundledBin); err != nil {
		u.mu.Unlock()
		return errors.New("未找到安装包原始程序，无法回滚")
	}
	u.busy = true
	u.state = "restarting"
	u.targetVer = u.bundledVersion
	u.lastErr = ""
	u.mu.Unlock()

	os.Remove(filepath.Join(u.updatesDir(), "current"))
	if u.restart != nil {
		bin := u.bundledBin
		delay := u.restartDelay
		go func() {
			if delay > 0 {
				time.Sleep(delay)
			}
			u.restart(bin)
		}()
	} else {
		u.mu.Lock()
		u.busy = false
		u.mu.Unlock()
	}
	return nil
}

func (u *updater) runLoop(ctx context.Context) {
	startTimer := time.NewTimer(45 * time.Second)
	defer startTimer.Stop()
	select {
	case <-ctx.Done():
		return
	case <-startTimer.C:
	}

	u.autoTick(ctx)

	ticker := time.NewTicker(15 * time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			u.autoTick(ctx)
		}
	}
}

func (u *updater) autoTick(ctx context.Context) {
	u.mu.Lock()
	settings := u.settings
	lastChecked := u.lastChecked
	busy := u.busy
	u.mu.Unlock()

	if !settings.AutoCheck || busy {
		return
	}
	interval := time.Duration(settings.CheckIntervalHours) * time.Hour
	if !lastChecked.IsZero() && time.Since(lastChecked) < interval {
		return
	}
	info, err := u.check(ctx, true)
	if err != nil || info == nil {
		return
	}
	if !versionGreater(info.Version, u.currentVersion) {
		return
	}

	u.mu.Lock()
	shouldApply := u.settings.AutoUpgrade && u.failedAuto != info.Version
	u.mu.Unlock()
	if shouldApply {
		if err := u.startApply(); err != nil {
			log.Printf("auto-upgrade start skipped: %v", err)
		}
	}
}
