package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

type qbClient struct {
	base        string
	username    string
	password    string
	client      *http.Client
	mu          sync.Mutex
	version     string
	lastFailure time.Time
}

func newQB(base, username, password string) *qbClient {
	jar, _ := cookiejar.New(nil)
	return &qbClient{base: base, username: username, password: password, client: &http.Client{
		Jar: jar, Timeout: 15 * time.Second, CheckRedirect: noRedirect, Transport: &http.Transport{},
	}}
}

func (q *qbClient) request(ctx context.Context, method, path string, values url.Values) (*http.Response, error) {
	endpoint := q.base + "/api/v2/" + path
	var body io.Reader
	if method == "POST" {
		body = strings.NewReader(values.Encode())
	} else if len(values) > 0 {
		endpoint += "?" + values.Encode()
	}
	request, err := http.NewRequestWithContext(ctx, method, endpoint, body)
	if err != nil {
		return nil, err
	}
	request.Header.Set("Referer", q.base+"/")
	request.Header.Set("Origin", q.base)
	if method == "POST" {
		request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	return q.client.Do(request)
}

func (q *qbClient) checkVersion(ctx context.Context) (string, error) {
	response, err := q.request(ctx, "GET", "app/version", nil)
	if err != nil {
		return "", err
	}
	defer response.Body.Close()
	data, err := io.ReadAll(io.LimitReader(response.Body, 128))
	if err != nil {
		return "", err
	}
	version := strings.TrimSpace(string(data))
	if response.StatusCode == 200 && strings.HasPrefix(version, "v") {
		return version, nil
	}
	if response.StatusCode == 403 || response.StatusCode == 401 {
		return "", nil
	}
	return "", errors.New("unexpected qBittorrent response")
}

var badLogin = errors.New("qBittorrent login failed")

func (q *qbClient) authenticate(ctx context.Context, refresh bool) (string, error) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if !refresh && q.version != "" {
		return q.version, nil
	}
	if time.Since(q.lastFailure) < time.Minute {
		return "", badLogin
	}
	version, err := q.checkVersion(ctx)
	if err != nil {
		return "", err
	}
	if version != "" {
		q.version = version
		return version, nil
	}
	response, err := q.request(ctx, "POST", "auth/login", url.Values{"username": {q.username}, "password": {q.password}})
	if err != nil {
		return "", err
	}
	response.Body.Close()
	if response.StatusCode == 200 || response.StatusCode == 204 {
		version, err = q.checkVersion(ctx)
		if err != nil {
			return "", err
		}
		if version != "" {
			q.version = version
			return version, nil
		}
	}
	q.lastFailure = time.Now()
	q.version = ""
	return "", badLogin
}

var hashPattern = regexp.MustCompile(`(?i)^([a-f0-9]{40}|[a-f0-9]{64})$`)
var magnetHash = regexp.MustCompile(`(?i)^urn:(btih:([0-9a-f]{40}|[a-z2-7]{32})|btmh:1220[0-9a-f]{64})$`)

func validLink(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.User != nil || strings.ContainsAny(raw, "\r\n") {
		return false
	}
	if u.Scheme == "magnet" {
		for _, xt := range u.Query()["xt"] {
			if magnetHash.MatchString(xt) {
				return true
			}
		}
		return false
	}
	return (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != ""
}

func qbValues(r *http.Request, path string) (url.Values, bool) {
	if r.Method == "GET" {
		switch path {
		case "torrents/info", "torrents/categories", "torrents/properties", "rss/items", "rss/rules", "rss/matchingArticles", "transfer/info", "app/version":
			return r.URL.Query(), true
		}
		return nil, false
	}
	if r.Method != "POST" || r.URL.RawQuery != "" || r.ParseForm() != nil {
		return nil, false
	}
	data := r.PostForm
	switch path {
	case "torrents/stop", "torrents/start", "torrents/delete":
		hash := data.Get("hashes")
		if !hashPattern.MatchString(hash) {
			return nil, false
		}
		values := url.Values{"hashes": {hash}}
		if path == "torrents/delete" {
			values.Set("deleteFiles", "false")
		}
		return values, true
	case "torrents/add":
		if data.Has("ptId") {
			return url.Values{"ptId": {data.Get("ptId")}, "category": {data.Get("category")}}, ptID.MatchString(data.Get("ptId")) && !data.Has("urls")
		}
		if !validLink(data.Get("urls")) {
			return nil, false
		}
		values := url.Values{"urls": {data.Get("urls")}}
		for _, field := range []string{"category", "autoTMM", "stopped", "contentLayout"} {
			if data.Has(field) {
				values.Set(field, data.Get(field))
			}
		}
		return values, true
	case "rss/setRule", "rss/removeRule", "rss/addFeed", "rss/removeItem", "rss/refreshItem", "rss/moveItem":
		return data, true
	}
	return nil, false
}

func (s *services) serveQB(w http.ResponseWriter, r *http.Request, path string) {
	values, ok := qbValues(r, path)
	if !ok {
		problem(w, 400, "不支持的操作或任务参数")
		return
	}
	q := s.qb
	version, err := q.authenticate(r.Context(), false)
	if err != nil {
		qbError(w, err)
		return
	}
	if path == "torrents/add" && values.Has("ptId") {
		link := s.downloadLink(r.Context(), values.Get("ptId"))
		if link == "" {
			problem(w, 502, "未能获取下载链接，请检查 PT 下载权限")
			return
		}
		values = url.Values{"urls": {link}, "category": {values.Get("category")}, "autoTMM": {"true"}, "stopped": {"false"}, "contentLayout": {"Subfolder"}}
	}
	if strings.HasPrefix(version, "v4.") {
		switch path {
		case "torrents/stop":
			path = "torrents/pause"
		case "torrents/start":
			path = "torrents/resume"
		case "torrents/info":
			if filter, ok := map[string]string{"stopped": "paused", "running": "resumed"}[values.Get("filter")]; ok {
				values.Set("filter", filter)
			}
		case "torrents/add":
			values.Set("paused", values.Get("stopped"))
			values.Del("stopped")
		}
	}
	response, err := q.request(r.Context(), r.Method, path, values)
	if err == nil && (response.StatusCode == 403 || response.StatusCode == 401) {
		response.Body.Close()
		if _, err := q.authenticate(r.Context(), true); err != nil {
			qbError(w, err)
			return
		}
		response, err = q.request(r.Context(), r.Method, path, values)
	}
	if path == "torrents/add" && err == nil && response.StatusCode >= 200 && response.StatusCode < 300 {
		defer response.Body.Close()
		data, readErr := io.ReadAll(io.LimitReader(response.Body, 1<<20))
		if readErr != nil || !accepted(data) {
			problem(w, 502, "qBittorrent 未接受任务，请检查下载地址或任务是否重复")
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	sendResponse(w, response, err, "qBittorrent")
}

func qbError(w http.ResponseWriter, err error) {
	if errors.Is(err, badLogin) {
		problem(w, 502, "qBittorrent 登录失败，请核对 Web UI 账号和密码")
		return
	}
	problem(w, 502, "无法连接本机 qBittorrent，请检查 8085 端口和运行状态")
}

func accepted(data []byte) bool {
	switch strings.TrimSpace(string(data)) {
	case "", "Ok.", "Ok":
		return true
	}
	var result struct {
		Failures *int `json:"failure_count"`
	}
	return json.Unmarshal(data, &result) == nil && result.Failures != nil && *result.Failures == 0
}
