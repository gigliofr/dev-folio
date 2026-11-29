package server

import (
	"bytes"
	"errors"
	"io"
	"net/http"
	"path"
	"strings"

	"github.com/gigliofr/gokit/httpx"
	"github.com/gigliofr/gokit/storagex"
)

// Tipi ammessi, riconosciuti dal contenuto del file (non dal nome né
// dall'header inviato dal browser). SVG escluso: può contenere script.
var uploadTypes = map[string]string{
	"image/jpeg":      ".jpg",
	"image/png":       ".png",
	"image/webp":      ".webp",
	"image/gif":       ".gif",
	"application/pdf": ".pdf",
}

var extTypes = map[string]string{
	".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".pdf": "application/pdf",
}

func (s *Server) handleUpload(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Files == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "upload non configurato")
		return
	}
	limit := s.cfg.MaxUploadMB << 20
	r.Body = http.MaxBytesReader(w, r.Body, limit+(1<<20))
	file, _, err := r.FormFile("file")
	if err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			httpx.Error(w, http.StatusRequestEntityTooLarge, "file troppo grande")
			return
		}
		httpx.Error(w, http.StatusBadRequest, "campo file obbligatorio")
		return
	}
	defer file.Close()

	head := make([]byte, 512)
	n, _ := io.ReadFull(file, head)
	head = head[:n]
	mimeType := http.DetectContentType(head)
	ext, ok := uploadTypes[mimeType]
	if !ok {
		httpx.Error(w, http.StatusUnsupportedMediaType, "sono ammessi solo immagini (jpg, png, webp, gif) e PDF")
		return
	}
	obj, err := s.cfg.Files.Put(r.Context(), storagex.NewKey(ext), io.MultiReader(bytes.NewReader(head), file))
	if err != nil {
		if errors.Is(err, storagex.ErrTooLarge) {
			httpx.Error(w, http.StatusRequestEntityTooLarge, "file troppo grande")
			return
		}
		s.log.Error("salvataggio upload fallito", "err", err)
		httpx.Error(w, http.StatusInternalServerError, "impossibile salvare il file")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]string{
		"url":         "/uploads/" + obj.Key,
		"key":         obj.Key,
		"contentType": mimeType,
	})
}

func (s *Server) handleServeUpload(w http.ResponseWriter, r *http.Request) {
	key := r.PathValue("key")
	if s.cfg.Files == nil || !storagex.ValidKey(key) {
		httpx.Error(w, http.StatusNotFound, "file non trovato")
		return
	}
	ct, ok := extTypes[strings.ToLower(path.Ext(key))]
	if !ok {
		httpx.Error(w, http.StatusNotFound, "file non trovato")
		return
	}
	rc, err := s.cfg.Files.Open(r.Context(), key)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "file non trovato")
		return
	}
	defer rc.Close()
	h := w.Header()
	h.Set("Content-Type", ct)
	// Le chiavi sono UUID: il contenuto di una chiave non cambia mai.
	h.Set("Cache-Control", "public, max-age=31536000, immutable")
	if ct == "application/pdf" {
		// Il visualizzatore PDF del browser non funziona con default-src 'none'.
		h.Del("Content-Security-Policy")
		h.Set("Content-Disposition", "inline")
	}
	if r.Method == http.MethodHead {
		return
	}
	_, _ = io.Copy(w, rc)
}
