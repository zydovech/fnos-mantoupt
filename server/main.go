package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

const prefix = "/app/mantoupt"
const qbBase = "http://127.0.0.1:8085"
const tmdbBase = "https://api.themoviedb.org/3/"
const ptBase = "https://api.m-team.cc/api/"

func main() {
	dir := os.Getenv("TRIM_PKGVAR")
	if !filepath.IsAbs(dir) {
		log.Fatal("TRIM_PKGVAR is required")
	}
	app, err := newApplication(filepath.Join(dir, "credentials.json"))
	if err != nil {
		log.Fatal(err)
	}
	listener, err := net.Listen("unix", "app.sock")
	if err != nil {
		log.Fatal(err)
	}
	defer listener.Close()
	if err := os.Chmod("app.sock", 0660); err != nil {
		log.Fatal(err)
	}
	server := &http.Server{Handler: app.handler(http.Dir("www")), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 60 * time.Second, IdleTimeout: 60 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 4*time.Second)
		defer cancel()
		server.Shutdown(shutdown)
	}()
	if err := server.Serve(listener); !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}

func problem(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"error": message})
}

func (a *application) handler(www http.FileSystem) http.Handler {
	files := http.FileServer(www)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; script-src 'self'; connect-src 'self'; form-action 'self'")
		if r.Header.Get("X-Trim-Userid") == "" || r.Header.Get("X-Trim-Isadmin") != "true" {
			problem(w, 403, "请使用飞牛管理员账号打开应用")
			return
		}
		if r.URL.Path == prefix {
			http.Redirect(w, r, prefix+"/", http.StatusTemporaryRedirect)
			return
		}
		path, ok := strings.CutPrefix(r.URL.Path, prefix+"/")
		if !ok || strings.Contains(path, "..") {
			http.NotFound(w, r)
			return
		}
		if path == "" || strings.HasPrefix(path, "assets/") || strings.HasPrefix(path, "static/") {
			if r.Method != http.MethodGet && r.Method != http.MethodHead {
				http.NotFound(w, r)
				return
			}
			if strings.HasPrefix(path, "assets/") {
				w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
			}
			http.StripPrefix(prefix, files).ServeHTTP(w, r)
			return
		}
		if r.Header.Get("X-Mantou-Request") != "1" {
			problem(w, 403, "请从馒头 PT 打开")
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		if path == "api/setup" {
			a.setup(w, r)
			return
		}
		service := a.service.Load()
		if service == nil {
			problem(w, 503, "请先导入原项目的服务配置")
			return
		}
		switch {
		case strings.HasPrefix(path, "api/qb/api/v2/"):
			service.serveQB(w, r, strings.TrimPrefix(path, "api/qb/api/v2/"))
		case strings.HasPrefix(path, "api/tmdb/"):
			service.tmdb(w, r, strings.TrimPrefix(path, "api/tmdb/"))
		case strings.HasPrefix(path, "api/pt/api/"):
			service.pt(w, r, strings.TrimPrefix(path, "api/pt/api/"))
		default:
			http.NotFound(w, r)
		}
	})
}
