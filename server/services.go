package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
)

type services struct {
	keys   credentials
	qb     *qbClient
	client *http.Client
}

func noRedirect(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }

func newServices(c credentials) *services {
	return &services{
		keys:   c,
		qb:     newQB(qbBase, c.Username, c.Password),
		client: &http.Client{Timeout: 20 * time.Second, CheckRedirect: noRedirect},
	}
}

var tmdbPath = regexp.MustCompile(`^(discover|trending|movie|tv|person|list|genre|configuration|search)(/[a-zA-Z0-9_-]+)+$`)

func (s *services) tmdb(w http.ResponseWriter, r *http.Request, path string) {
	if r.Method != "GET" || !tmdbPath.MatchString(path) {
		http.NotFound(w, r)
		return
	}
	query := r.URL.Query()
	query.Set("api_key", s.keys.TMDB)
	target := path + "?" + query.Encode()
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.tmdb.org/3/"+target, nil)
	if err != nil {
		problem(w, 400, "请求格式有误")
		return
	}
	response, err := s.client.Do(request)
	if (err != nil || response.StatusCode >= 500) && r.Context().Err() == nil {
		if response != nil {
			response.Body.Close()
		}
		fallback, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, tmdbBase+target, nil)
		response, err = s.client.Do(fallback)
	}
	sendResponse(w, response, err, "TMDB")
}

func (s *services) pt(w http.ResponseWriter, r *http.Request, path string) {
	if r.Method != "POST" {
		http.NotFound(w, r)
		return
	}
	switch path {
	case "tracker/queryHistory", "torrent/standardList", "torrent/categoryList", "torrent/videoCodecList", "torrent/audioCodecList", "torrent/search", "torrent/detail", "media/douban/infoV2", "media/imdb/info", "torrent/collection":
	default:
		http.NotFound(w, r)
		return
	}
	request, err := http.NewRequestWithContext(r.Context(), "POST", ptBase+path, r.Body)
	if err != nil {
		problem(w, 400, "请求格式有误")
		return
	}
	request.ContentLength = r.ContentLength
	request.URL.RawQuery = r.URL.Query().Encode()
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("x-api-key", s.keys.PT)
	request.Header.Set("Accept", "application/json")
	response, err := s.client.Do(request)
	sendResponse(w, response, err, "PT")
}

func sendResponse(w http.ResponseWriter, response *http.Response, err error, service string) {
	if err != nil {
		problem(w, 502, "无法连接 "+service+"，请检查网络和服务状态")
		return
	}
	defer response.Body.Close()
	status := response.StatusCode
	if status < 200 || status >= 300 {
		if status < 400 {
			status = 502
		}
		problem(w, status, service+" 请求失败，状态码 "+strings.Split(response.Status, " ")[0])
		return
	}
	if strings.HasPrefix(response.Header.Get("Content-Type"), "text/html") {
		problem(w, 502, service+" 返回了网页，请检查登录状态和网络")
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if service == "qBittorrent" && !strings.Contains(response.Header.Get("Content-Type"), "json") {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	}
	w.WriteHeader(status)
	io.Copy(w, response.Body)
}

var ptID = regexp.MustCompile(`^[0-9]{1,20}$`)

func (s *services) downloadLink(ctx context.Context, id string) string {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, ptBase+"torrent/genDlToken", strings.NewReader("id="+id))
	if err != nil {
		return ""
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("x-api-key", s.keys.PT)
	response, err := s.client.Do(req)
	if err != nil {
		return ""
	}
	defer response.Body.Close()
	var token struct {
		Code json.Number `json:"code"`
		Data string      `json:"data"`
	}
	if response.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(response.Body, 65536)).Decode(&token) != nil || token.Code != "0" || !validLink(token.Data) || !strings.HasPrefix(token.Data, "http") {
		return ""
	}
	return strings.Replace(token.Data, "?", "?useHttps=true&type=copy&", 1)
}
