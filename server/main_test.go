package main

import (
	"bytes"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/pem"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
)

func gateway(method, path string, data io.Reader) *http.Request {
	r := httptest.NewRequest(method, prefix+"/api/"+path, data)
	r.Header.Set("X-Trim-Userid", "1000")
	r.Header.Set("X-Trim-Isadmin", "true")
	r.Header.Set("X-Mantou-Request", "1")
	r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	return r
}

func TestSetupRequiresAdminAndCannotOverwriteCredentials(t *testing.T) {
	file := filepath.Join(t.TempDir(), "credentials.json")
	a, err := newApplication(file)
	if err != nil {
		t.Fatal(err)
	}
	h := a.handler(nil)
	for _, key := range []string{"X-Trim-Userid", "X-Trim-Isadmin", "X-Mantou-Request"} {
		r := gateway("GET", "setup", nil)
		r.Header.Del(key)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != 403 {
			t.Fatalf("missing %s accepted", key)
		}
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, gateway("GET", "setup", nil))
	block, _ := pem.Decode(w.Body.Bytes())
	if block == nil {
		t.Fatal("missing setup key")
	}
	key, err := x509.ParsePKCS1PublicKey(block.Bytes)
	if err != nil {
		t.Fatal(err)
	}
	plain := []byte(`{"username":"test","password":"secret","pt":"first","tmdb":"second"}`)
	encrypted, err := rsa.EncryptOAEP(sha256.New(), rand.Reader, key, plain, nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		data   []byte
		status int
	}{{plain, 400}, {encrypted, 204}, {encrypted, 409}} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, gateway("POST", "setup", bytes.NewReader(tc.data)))
		if w.Code != tc.status || strings.Contains(w.Body.String(), "secret") {
			t.Errorf("unexpected setup result: %v", w.Code)
		}
	}
	info, err := os.Stat(file)
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatal("expected owner-only configuration")
	}
	restarted, err := newApplication(file)
	if err != nil {
		t.Fatal(err)
	}
	w = httptest.NewRecorder()
	restarted.handler(nil).ServeHTTP(w, gateway("GET", "setup", nil))
	if w.Code != 409 {
		t.Fatal("restarted application accepted another setup")
	}
}

func TestQBTorrentLifecycle(t *testing.T) {
	for _, version := range []string{"v4.6", "v5.3"} {
		t.Run(version, func(t *testing.T) {
			var logins atomic.Int32
			var updated atomic.Int32
			hash := strings.Repeat("1", 40)
			magnet := "magnet:?xt=urn:btih:" + hash + "&dn=Test%20File"
			qb := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Header.Get("X-Trim-Userid") != "" || strings.Contains(r.Header.Get("Cookie"), "browser") {
					t.Error("forwarded NAS credentials")
				}
				if r.URL.Path == "/api/v2/auth/login" {
					if r.FormValue("username") != "demo" || r.FormValue("password") != "secret" {
						t.Error("invalid login")
					}
					logins.Add(1)
					http.SetCookie(w, &http.Cookie{Name: "QBT_SID_8085", Value: "test-only", Path: "/"})
					w.WriteHeader(204)
					return
				}
				if _, err := r.Cookie("QBT_SID_8085"); err != nil {
					w.WriteHeader(403)
					return
				}
				switch r.URL.Path {
				case "/api/v2/app/version":
					io.WriteString(w, version)
				case "/api/v2/torrents/info":
					if logins.Load() == 1 {
						http.SetCookie(w, &http.Cookie{Name: "QBT_SID_8085", Path: "/", MaxAge: -1})
						w.WriteHeader(403)
						return
					}
					io.WriteString(w, "[]")
				case "/api/v2/torrents/add":
					if r.FormValue("urls") != magnet || r.FormValue("category") != "Movies & TV" || r.FormValue("savepath") != "" {
						t.Error("wrong torrent parameters")
					}
					updated.Add(1)
					io.WriteString(w, "Ok.")
				case "/api/v2/torrents/stop", "/api/v2/torrents/start", "/api/v2/torrents/resume", "/api/v2/torrents/pause":
					legacy := strings.HasSuffix(r.URL.Path, "pause") || strings.HasSuffix(r.URL.Path, "resume")
					if legacy != strings.HasPrefix(version, "v4") || r.FormValue("hashes") != hash {
						t.Error("wrong action")
					}
					updated.Add(1)
				case "/api/v2/torrents/delete":
					if r.FormValue("hashes") != hash || r.FormValue("deleteFiles") != "false" {
						t.Error("unsafe delete")
					}
					updated.Add(1)
				default:
					t.Errorf("unexpected endpoint %s", r.URL.Path)
				}
			}))
			defer qb.Close()
			a := &application{}
			a.service.Store(&services{qb: newQB(qb.URL, "demo", "secret")})
			h := a.handler(nil)
			for _, tc := range []struct {
				method, path, form string
				code               int
			}{
				{"GET", "torrents/info", "", 200},
				{"POST", "torrents/add", url.Values{"urls": {magnet}, "category": {"Movies & TV"}, "savepath": {"/"}}.Encode(), 204},
				{"POST", "torrents/stop", "hashes=" + hash, 200},
				{"POST", "torrents/start", "hashes=" + hash, 200},
				{"POST", "torrents/delete", "hashes=" + hash + "&deleteFiles=true", 200},
				{"POST", "torrents/delete", "hashes=all", 400},
				{"POST", "torrents/add", "urls=file:///test", 400},
				{"GET", "torrents/delete?hashes=all", "", 400},
				{"POST", "app/shutdown", "", 400},
			} {
				r := gateway(tc.method, "qb/api/v2/"+tc.path, strings.NewReader(tc.form))
				r.AddCookie(&http.Cookie{Name: "browser", Value: "private"})
				w := httptest.NewRecorder()
				h.ServeHTTP(w, r)
				if w.Code != tc.code || w.Header().Get("Set-Cookie") != "" {
					t.Errorf("%s: %d", tc.path, w.Code)
				}
			}
			if logins.Load() != 2 || updated.Load() != 4 {
				t.Fatalf("logins %d operations %d", logins.Load(), updated.Load())
			}
		})
	}
}

type transportFunc func(*http.Request) (*http.Response, error)

func (f transportFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestPTLinkStaysBetweenNASAndQB(t *testing.T) {
	for _, code := range []string{`"0"`, "0", "1"} {
		t.Run(code, func(t *testing.T) {
			var additions atomic.Int32
			qb := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path == "/api/v2/app/version" {
					io.WriteString(w, "v4.6")
					return
				}
				if r.URL.Path != "/api/v2/torrents/add" || r.FormValue("category") != "Film" || r.FormValue("urls") != "https://tracker.example/download?useHttps=true&type=copy&t=one%2Btwo&sig=test%3D" || r.FormValue("paused") != "false" || r.Header.Get("x-api-key") != "" {
					t.Error("incorrect task submission")
				}
				additions.Add(1)
				io.WriteString(w, `{"failure_count":0,"urls":["private-link"]}`)
			}))
			defer qb.Close()
			a := &application{}
			s := newServices(credentials{PT: "private-key"})
			s.qb = newQB(qb.URL, "", "")
			s.client.Transport = transportFunc(func(r *http.Request) (*http.Response, error) {
				if r.URL.String() != ptBase+"torrent/genDlToken" || r.Header.Get("x-api-key") != "private-key" || r.FormValue("id") != "42" {
					t.Error("incorrect token request")
				}
				body := `{"code":` + code + `,"data":"https://tracker.example/download?t=one%2Btwo&sig=test%3D"}`
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
			})
			a.service.Store(s)
			h := a.handler(nil)
			w := httptest.NewRecorder()
			h.ServeHTTP(w, gateway("POST", "qb/api/v2/torrents/add", strings.NewReader("ptId=42&category=Film")))
			if code == "1" {
				if w.Code != 502 || additions.Load() != 0 {
					t.Error("PT rejection was not enforced")
				}
			} else if w.Code != 204 || w.Body.Len() != 0 || additions.Load() != 1 {
				t.Errorf("expected one private submission, got %d and status %d", additions.Load(), w.Code)
			}
			w = httptest.NewRecorder()
			h.ServeHTTP(w, gateway("POST", "pt/api/torrent/genDlToken", strings.NewReader("id=42")))
			if w.Code != 404 {
				t.Error("browser could request a signed URL")
			}
		})
	}
}
