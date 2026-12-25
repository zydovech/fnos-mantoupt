package main

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
)

type credentials struct {
	Username string `json:"username"`
	Password string `json:"password"`
	TMDB     string `json:"tmdb"`
	PT       string `json:"pt"`
}

type application struct {
	file    string
	mu      sync.Mutex
	key     *rsa.PrivateKey
	service atomic.Pointer[services]
	updater *updater
}

func newApplication(file string) (*application, error) {
	a := &application{
		file:    file,
		updater: newUpdater(filepath.Dir(file), appVersion, updateRepo),
	}
	data, err := os.ReadFile(file)
	if errors.Is(err, os.ErrNotExist) {
		return a, nil
	}
	if err != nil {
		return nil, err
	}
	var c credentials
	if err := json.Unmarshal(data, &c); err != nil {
		return nil, err
	}
	a.service.Store(newServices(c))
	return a, nil
}

func (a *application) setup(w http.ResponseWriter, r *http.Request) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.service.Load() != nil {
		problem(w, 409, "已完成配置")
		return
	}
	if r.Method == http.MethodGet {
		if a.key == nil {
			key, err := rsa.GenerateKey(rand.Reader, 3072)
			if err != nil {
				problem(w, 500, "无法创建配置密钥")
				return
			}
			a.key = key
		}
		w.Header().Set("Content-Type", "text/plain")
		pem.Encode(w, &pem.Block{Type: "RSA PUBLIC KEY", Bytes: x509.MarshalPKCS1PublicKey(&a.key.PublicKey)})
		return
	}
	if r.Method != http.MethodPost || a.key == nil {
		problem(w, 400, "请先获取配置公钥")
		return
	}
	ciphertext, err := io.ReadAll(io.LimitReader(r.Body, int64(a.key.Size()+1)))
	if err != nil || len(ciphertext) != a.key.Size() {
		problem(w, 400, "配置格式错误")
		return
	}
	data, err := rsa.DecryptOAEP(sha256.New(), rand.Reader, a.key, ciphertext, nil)
	var c credentials
	if err != nil || json.Unmarshal(data, &c) != nil || c.Username == "" || c.Password == "" || c.PT == "" || c.TMDB == "" {
		problem(w, 400, "请检查配置")
		return
	}
	if err := saveCredentials(a.file, c); err != nil {
		problem(w, 500, "无法保存服务配置")
		return
	}
	a.key = nil
	a.service.Store(newServices(c))
	w.WriteHeader(http.StatusNoContent)
}

func saveCredentials(file string, c credentials) error {
	tmp, err := os.CreateTemp(filepath.Dir(file), ".setup-")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if err := json.NewEncoder(tmp).Encode(c); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Link(tmp.Name(), file)
}
