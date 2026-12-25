package main

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/md5"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func buildTestTarGz(t *testing.T, entries []struct {
	name     string
	body     []byte
	typeflag byte
	linkname string
}) []byte {
	t.Helper()
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	tw := tar.NewWriter(gz)
	for _, e := range entries {
		tf := e.typeflag
		if tf == 0 {
			tf = tar.TypeReg
		}
		hdr := &tar.Header{
			Name:     e.name,
			Mode:     0644,
			Size:     int64(len(e.body)),
			Typeflag: tf,
			Linkname: e.linkname,
		}
		if tf != tar.TypeReg {
			hdr.Size = 0
		}
		if err := tw.WriteHeader(hdr); err != nil {
			t.Fatal(err)
		}
		if tf == tar.TypeReg && len(e.body) > 0 {
			if _, err := tw.Write(e.body); err != nil {
				t.Fatal(err)
			}
		}
	}
	if err := tw.Close(); err != nil {
		t.Fatal(err)
	}
	if err := gz.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func buildTestFPK(t *testing.T, appname, version, platform string, badChecksum bool, appEntries []struct {
	name     string
	body     []byte
	typeflag byte
	linkname string
}) ([]byte, string) {
	t.Helper()
	appTgz := buildTestTarGz(t, appEntries)
	md5Sum := md5.Sum(appTgz)
	checksum := hex.EncodeToString(md5Sum[:])
	if badChecksum {
		checksum = strings.Repeat("0", 32)
	}
	manifest := fmt.Sprintf("appname=%s\nversion=%s\nplatform=%s\nchecksum=%s\n", appname, version, platform, checksum)
	fpk := buildTestTarGz(t, []struct {
		name     string
		body     []byte
		typeflag byte
		linkname string
	}{
		{name: "manifest", body: []byte(manifest)},
		{name: "app.tgz", body: appTgz},
	})
	sum := sha256.Sum256(fpk)
	return fpk, hex.EncodeToString(sum[:])
}

func TestVersionComparison(t *testing.T) {
	if !versionGreater("1.6.1", "1.6.0") || !versionGreater("v1.10.0", "1.9.9") || !versionGreater("2.0", "1.9.9") {
		t.Fatal("expected newer versions to compare greater")
	}
	for _, pair := range [][2]string{
		{"1.6.0", "1.6.0"},
		{"1.5.9", "1.6.0"},
		{"1.7.0-beta.1", "1.6.0"},
		{"invalid", "1.6.0"},
	} {
		if versionGreater(pair[0], pair[1]) {
			t.Errorf("unexpected versionGreater(%q, %q)", pair[0], pair[1])
		}
	}
}

func TestUpdateEndpointsRequireAdminAndPersistSettings(t *testing.T) {
	dir := t.TempDir()
	a, err := newApplication(filepath.Join(dir, "credentials.json"))
	if err != nil {
		t.Fatal(err)
	}
	h := a.handler(nil)

	r := gateway("GET", "update/status", nil)
	r.Header.Del("X-Trim-Isadmin")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatalf("expected 403 without admin header, got %d", w.Code)
	}

	w = httptest.NewRecorder()
	h.ServeHTTP(w, gateway("GET", "update/status", nil))
	if w.Code != 200 {
		t.Fatalf("expected 200 even before credentials setup, got %d", w.Code)
	}

	w = httptest.NewRecorder()
	h.ServeHTTP(w, gateway("POST", "update/settings", strings.NewReader(`{"autoCheck":true,"autoUpgrade":false,"checkIntervalHours":12,"proxyUrl":"http://insecure.example"}`)))
	if w.Code != 400 {
		t.Fatalf("expected non-HTTPS proxy rejection, got %d", w.Code)
	}

	w = httptest.NewRecorder()
	h.ServeHTTP(w, gateway("POST", "update/settings", strings.NewReader(`{"repo":"https://evil.example/a/b","autoCheck":true,"autoUpgrade":false,"checkIntervalHours":12}`)))
	if w.Code != 400 {
		t.Fatalf("expected invalid repo rejection, got %d", w.Code)
	}

	w = httptest.NewRecorder()
	h.ServeHTTP(w, gateway("POST", "update/settings", strings.NewReader(`{"repo":"https://github.com/my-org/fnos-mantoupt.git","autoCheck":true,"autoUpgrade":false,"checkIntervalHours":12,"proxyUrl":"https://gh-proxy.example"}`)))
	if w.Code != 200 {
		t.Fatalf("expected valid settings save, got %d: %s", w.Code, w.Body.String())
	}
	var st updateStatus
	if err := json.Unmarshal(w.Body.Bytes(), &st); err != nil {
		t.Fatal(err)
	}
	if st.Settings.Repo != "my-org/fnos-mantoupt" || st.RepoURL != "https://github.com/my-org/fnos-mantoupt" || st.Settings.AutoUpgrade || st.Settings.CheckIntervalHours != 12 || st.Settings.ProxyURL != "https://gh-proxy.example/" {
		t.Fatalf("unexpected saved settings: %+v (repoUrl=%s)", st.Settings, st.RepoURL)
	}

	reloaded := newUpdater(dir, "1.6.0", updateRepo)
	if reloaded.snapshot().Settings != st.Settings {
		t.Fatalf("settings did not persist across restart: %+v", reloaded.snapshot().Settings)
	}
}

func TestRepoNormalization(t *testing.T) {
	valid := map[string]string{
		"":                                            "zydovech/fnos-mantoupt",
		"zydovech/fnos-mantoupt":                      "zydovech/fnos-mantoupt",
		"https://github.com/zydovech/fnos-mantoupt":   "zydovech/fnos-mantoupt",
		"https://github.com/zydovech/fnos-mantoupt/":  "zydovech/fnos-mantoupt",
		"https://github.com/Foo-1/bar_2.app.git":      "Foo-1/bar_2.app",
		"github.com/owner/repo":                       "owner/repo",
	}
	for in, want := range valid {
		got, err := normalizeRepo(in, "zydovech/fnos-mantoupt")
		if err != nil || got != want {
			t.Fatalf("normalizeRepo(%q) = (%q, %v), want (%q, nil)", in, got, err, want)
		}
	}
	invalid := []string{
		"onlyowner",
		"owner/repo/extra",
		"../etc/passwd",
		"owner/..",
		"-bad/repo",
		"bad-/repo",
		"https://gitlab.com/a/b",
		"owner/repo?x=1",
		"owner/repo#frag",
	}
	for _, in := range invalid {
		if got, err := normalizeRepo(in, "zydovech/fnos-mantoupt"); err == nil {
			t.Fatalf("expected error for normalizeRepo(%q), got %q", in, got)
		}
	}
}

func TestCheckFallsBackToGitHubRedirectWhenAPIRateLimited(t *testing.T) {
	dir := t.TempDir()
	elfBytes := append([]byte{0x7f, 'E', 'L', 'F'}, []byte("mantoupt-1.8.0")...)
	fpkBytes, fpkSHA := buildTestFPK(t, "mantoupt", "1.8.0", "x86", false, []struct {
		name     string
		body     []byte
		typeflag byte
		linkname string
	}{
		{name: "mantoupt", body: elfBytes},
		{name: "www/index.html", body: []byte("<!doctype html><title>1.8.0</title>")},
	})

	var srv *httptest.Server
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/repos/custom/mantoupt/releases/latest":
			w.WriteHeader(http.StatusForbidden) // simulate GitHub API rate limit
		case "/custom/mantoupt/releases/latest":
			http.Redirect(w, r, srv.URL+"/custom/mantoupt/releases/tag/v1.8.0", http.StatusFound)
		case "/custom/mantoupt/releases/download/v1.8.0/SHA256SUMS.txt":
			fmt.Fprintf(w, "%s  mantoupt.fpk\n", fpkSHA)
		case "/custom/mantoupt/releases/download/v1.8.0/mantoupt.fpk":
			w.Write(fpkBytes)
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	u := newUpdater(dir, "1.6.0", "custom/mantoupt")
	u.apiBase = srv.URL
	u.webBase = srv.URL
	u.arch = "amd64"
	u.restartDelay = 10 * time.Millisecond
	u.verifyBin = func(_ context.Context, _ string, expected string) error {
		if expected != "1.8.0" {
			return fmt.Errorf("unexpected version %s", expected)
		}
		return nil
	}
	restarted := make(chan string, 1)
	u.restart = func(bin string) { restarted <- bin }

	info, err := u.check(context.Background(), false)
	if err != nil {
		t.Fatalf("expected redirect fallback check to succeed, got %v", err)
	}
	if info.Version != "1.8.0" || info.SHA256 != fpkSHA {
		t.Fatalf("unexpected fallback release info: %+v", info)
	}
	if err := u.startApply(); err != nil {
		t.Fatalf("apply after fallback failed: %v", err)
	}
	select {
	case bin := <-restarted:
		if !strings.HasSuffix(bin, filepath.Join("updates", "current", "mantoupt")) {
			t.Fatalf("unexpected restart target %s", bin)
		}
	case <-time.After(5 * time.Second):
		t.Fatalf("timed out waiting for fallback upgrade; status=%+v", u.snapshot())
	}
}

func TestAutoUpgradeEndToEndAndRollback(t *testing.T) {
	dir := t.TempDir()
	elfBytes := append([]byte{0x7f, 'E', 'L', 'F'}, []byte("mantoupt-1.7.0")...)
	fpkBytes, fpkSHA := buildTestFPK(t, "mantoupt", "1.7.0", "x86", false, []struct {
		name     string
		body     []byte
		typeflag byte
		linkname string
	}{
		{name: "mantoupt", body: elfBytes},
		{name: "www/index.html", body: []byte("<!doctype html><title>1.7.0</title>")},
		{name: "www/assets/app.js", body: []byte("console.log('ok')")},
		{name: "ui/config", body: []byte("{}")},
	})

	var srv *httptest.Server
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/repos/zydovech/fnos-mantoupt/releases/latest":
			writeJSON(w, 200, githubRelease{
				TagName:     "v1.7.0",
				Name:        "馒头 PT 1.7.0",
				Body:        "支持自动升级",
				PublishedAt: "2026-12-25T00:00:00Z",
				HTMLURL:     "https://github.com/zydovech/fnos-mantoupt/releases/tag/v1.7.0",
				Assets: []githubAsset{
					{
						Name:               "mantoupt.fpk",
						BrowserDownloadURL: srv.URL + "/download/mantoupt.fpk",
						Size:               int64(len(fpkBytes)),
						Digest:             "sha256:" + fpkSHA,
					},
					{
						Name:               "SHA256SUMS.txt",
						BrowserDownloadURL: srv.URL + "/download/SHA256SUMS.txt",
					},
				},
			})
		case "/download/SHA256SUMS.txt":
			fmt.Fprintf(w, "%s  mantoupt.fpk\n", fpkSHA)
		case "/download/mantoupt.fpk":
			w.Write(fpkBytes)
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	u := newUpdater(dir, "1.6.0", updateRepo)
	u.apiBase = srv.URL
	u.arch = "amd64"
	u.restartDelay = 10 * time.Millisecond
	u.verifyBin = func(_ context.Context, binPath, expected string) error {
		if expected != "1.7.0" {
			return fmt.Errorf("unexpected version %s", expected)
		}
		data, err := os.ReadFile(binPath)
		if err != nil || !bytes.Equal(data, elfBytes) {
			return fmt.Errorf("unexpected staged binary")
		}
		return nil
	}

	var restartedTo atomic.Pointer[string]
	restartedCh := make(chan string, 2)
	u.restart = func(binPath string) {
		restartedTo.Store(&binPath)
		restartedCh <- binPath
	}

	a := &application{updater: u}
	h := a.handler(nil)

	w := httptest.NewRecorder()
	h.ServeHTTP(w, gateway("POST", "update/check", nil))
	if w.Code != 200 {
		t.Fatalf("check failed: %d", w.Code)
	}
	var st updateStatus
	json.Unmarshal(w.Body.Bytes(), &st)
	if st.State != "available" || st.Latest == nil || st.Latest.Version != "1.7.0" || st.Latest.SHA256 != fpkSHA {
		t.Fatalf("unexpected check state: %+v", st)
	}

	w = httptest.NewRecorder()
	h.ServeHTTP(w, gateway("POST", "update/apply", nil))
	if w.Code != http.StatusAccepted {
		t.Fatalf("apply failed: %d %s", w.Code, w.Body.String())
	}

	select {
	case bin := <-restartedCh:
		wantSuffix := filepath.Join("updates", "current", "mantoupt")
		if !strings.HasSuffix(bin, wantSuffix) {
			t.Fatalf("unexpected restart target %s", bin)
		}
		html, err := os.ReadFile(filepath.Join(filepath.Dir(bin), "www", "index.html"))
		if err != nil || !strings.Contains(string(html), "1.7.0") {
			t.Fatalf("upgraded www/index.html missing: %v", err)
		}
		if _, err := os.Stat(filepath.Join(filepath.Dir(bin), "ui")); !os.IsNotExist(err) {
			t.Fatal("ui directory should not be extracted into runtime release")
		}
	case <-time.After(5 * time.Second):
		t.Fatalf("timed out waiting for upgrade restart; status=%+v", u.snapshot())
	}

	// Verify rollback clears symlink and restarts bundled binary.
	bundledBin := filepath.Join(dir, "bundled-mantoupt")
	if err := os.WriteFile(bundledBin, elfBytes, 0755); err != nil {
		t.Fatal(err)
	}
	u.mu.Lock()
	u.busy = false
	u.isOverride = true
	u.bundledBin = bundledBin
	u.bundledVersion = "1.6.0"
	u.mu.Unlock()

	w = httptest.NewRecorder()
	h.ServeHTTP(w, gateway("POST", "update/rollback", nil))
	if w.Code != http.StatusAccepted {
		t.Fatalf("rollback failed: %d %s", w.Code, w.Body.String())
	}
	select {
	case bin := <-restartedCh:
		if bin != bundledBin {
			t.Fatalf("expected rollback to %s, got %s", bundledBin, bin)
		}
		if _, err := os.Lstat(filepath.Join(dir, "updates", "current")); !os.IsNotExist(err) {
			t.Fatal("expected updates/current symlink removed on rollback")
		}
	case <-time.After(5 * time.Second):
		t.Fatal("timed out waiting for rollback restart")
	}
}

func TestFPKSecurityRejections(t *testing.T) {
	elf := append([]byte{0x7f, 'E', 'L', 'F'}, []byte("bin")...)
	cases := []struct {
		name        string
		appname     string
		version     string
		platform    string
		badChecksum bool
		entries     []struct {
			name     string
			body     []byte
			typeflag byte
			linkname string
		}
	}{
		{
			name: "wrong appname", appname: "other", version: "1.7.0", platform: "x86",
			entries: []struct {
				name     string
				body     []byte
				typeflag byte
				linkname string
			}{{name: "mantoupt", body: elf}, {name: "www/index.html", body: []byte("ok")}},
		},
		{
			name: "wrong platform", appname: "mantoupt", version: "1.7.0", platform: "arm",
			entries: []struct {
				name     string
				body     []byte
				typeflag byte
				linkname string
			}{{name: "mantoupt", body: elf}, {name: "www/index.html", body: []byte("ok")}},
		},
		{
			name: "bad md5 checksum", appname: "mantoupt", version: "1.7.0", platform: "x86", badChecksum: true,
			entries: []struct {
				name     string
				body     []byte
				typeflag byte
				linkname string
			}{{name: "mantoupt", body: elf}, {name: "www/index.html", body: []byte("ok")}},
		},
		{
			name: "path traversal", appname: "mantoupt", version: "1.7.0", platform: "x86",
			entries: []struct {
				name     string
				body     []byte
				typeflag byte
				linkname string
			}{{name: "../escape", body: []byte("x")}, {name: "mantoupt", body: elf}, {name: "www/index.html", body: []byte("ok")}},
		},
		{
			name: "symlink inside www", appname: "mantoupt", version: "1.7.0", platform: "x86",
			entries: []struct {
				name     string
				body     []byte
				typeflag byte
				linkname string
			}{{name: "www/link", typeflag: tar.TypeSymlink, linkname: "/etc/passwd"}, {name: "mantoupt", body: elf}, {name: "www/index.html", body: []byte("ok")}},
		},
		{
			name: "non-ELF binary", appname: "mantoupt", version: "1.7.0", platform: "x86",
			entries: []struct {
				name     string
				body     []byte
				typeflag byte
				linkname string
			}{{name: "mantoupt", body: []byte("#!/bin/sh\necho hi")}, {name: "www/index.html", body: []byte("ok")}},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			fpkBytes, _ := buildTestFPK(t, tc.appname, tc.version, tc.platform, tc.badChecksum, tc.entries)
			fpkPath := filepath.Join(dir, "test.fpk")
			if err := os.WriteFile(fpkPath, fpkBytes, 0600); err != nil {
				t.Fatal(err)
			}
			u := newUpdater(dir, "1.6.0", updateRepo)
			u.arch = "amd64"
			staging := filepath.Join(dir, "staging")
			os.MkdirAll(staging, 0755)
			if err := u.extractAndVerifyFPK(fpkPath, "1.7.0", staging); err == nil {
				t.Fatalf("expected error for case %q", tc.name)
			}
		})
	}
}
