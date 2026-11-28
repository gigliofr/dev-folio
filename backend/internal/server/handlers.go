package server

import (
	"errors"
	"net/http"
	"strings"

	"devfolio/backend/internal/domain"
	"devfolio/backend/internal/store"

	"github.com/gigliofr/gokit/httpx"
)

// publicCache imposta la cache solo per i visitatori: le risposte all'admin
// (che possono contenere bozze) non vanno mai in cache.
func (s *Server) publicCache(w http.ResponseWriter, r *http.Request) bool {
	if s.isAdmin(r) {
		w.Header().Set("Cache-Control", "private, no-store")
		return true
	}
	w.Header().Set("Cache-Control", "public, max-age=300, s-maxage=3600")
	w.Header().Add("Vary", "Authorization")
	return false
}

// --- Sito (white-label) ---

func (s *Server) handleGetSite(w http.ResponseWriter, r *http.Request) {
	admin := s.publicCache(w, r)
	site := s.store.Site()
	if err := site.Normalize(); err != nil {
		// Documento vecchio o incompleto: si mostra comunque con i default del tema.
		site.Theme = domain.DefaultTheme()
	}
	if admin && lang(r) == "" {
		httpx.JSON(w, http.StatusOK, site)
		return
	}
	httpx.JSON(w, http.StatusOK, site.Localized(langOr(r, site.Locales.Default)))
}

func (s *Server) handlePutSite(w http.ResponseWriter, r *http.Request) {
	var site domain.Site
	if !decode(w, r, &site) {
		return
	}
	if validationError(w, site.Normalize()) {
		return
	}
	httpx.JSON(w, http.StatusOK, s.store.UpdateSite(site))
}

func langOr(r *http.Request, def string) string {
	if l := lang(r); l != "" {
		return l
	}
	return def
}

// --- Statistiche e competenze ---

func (s *Server) handleGetStats(w http.ResponseWriter, r *http.Request) {
	s.publicCache(w, r)
	httpx.JSON(w, http.StatusOK, s.store.Stats())
}

func (s *Server) handlePutStats(w http.ResponseWriter, r *http.Request) {
	var stats []domain.Stat
	if !decode(w, r, &stats) {
		return
	}
	httpx.JSON(w, http.StatusOK, s.store.UpdateStats(stats))
}

func (s *Server) handleGetSkills(w http.ResponseWriter, r *http.Request) {
	s.publicCache(w, r)
	httpx.JSON(w, http.StatusOK, s.store.Skills())
}

func (s *Server) handlePutSkills(w http.ResponseWriter, r *http.Request) {
	var skills []string
	if !decode(w, r, &skills) {
		return
	}
	clean := make([]string, 0, len(skills))
	for _, sk := range skills {
		if sk = strings.TrimSpace(sk); sk != "" {
			clean = append(clean, sk)
		}
	}
	httpx.JSON(w, http.StatusOK, s.store.UpdateSkills(clean))
}

// --- Progetti ---

func (s *Server) handleListProjects(w http.ResponseWriter, r *http.Request) {
	admin := s.publicCache(w, r)
	q := r.URL.Query()
	status := strings.TrimSpace(q.Get("status"))
	if !admin {
		// I visitatori vedono solo i progetti pubblicati.
		status = "published"
	}
	l := lang(r)
	projects := s.store.ListProjects(q.Get("featured") == "true", status)
	out := make([]domain.Project, 0, len(projects))
	for _, p := range projects {
		if admin && l == "" {
			out = append(out, p)
		} else {
			out = append(out, p.Localized(l))
		}
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (s *Server) handleGetProject(w http.ResponseWriter, r *http.Request) {
	admin := s.publicCache(w, r)
	p, found := s.store.GetProject(r.PathValue("slug"))
	if !found || (!admin && p.Status != "published") {
		httpx.Error(w, http.StatusNotFound, "progetto non trovato")
		return
	}
	if admin && lang(r) == "" {
		httpx.JSON(w, http.StatusOK, p)
		return
	}
	httpx.JSON(w, http.StatusOK, p.Localized(lang(r)))
}

func (s *Server) handleCreateProject(w http.ResponseWriter, r *http.Request) {
	var p domain.Project
	if !decode(w, r, &p) || validationError(w, p.Validate()) {
		return
	}
	httpx.JSON(w, http.StatusCreated, s.store.CreateProject(p))
}

func (s *Server) handleUpdateProject(w http.ResponseWriter, r *http.Request) {
	var p domain.Project
	if !decode(w, r, &p) || validationError(w, p.Validate()) {
		return
	}
	updated, err := s.store.UpdateProject(r.PathValue("slug"), p)
	if writeStoreError(w, err, "progetto non trovato") {
		return
	}
	httpx.JSON(w, http.StatusOK, updated)
}

func (s *Server) handleDeleteProject(w http.ResponseWriter, r *http.Request) {
	if !s.store.DeleteProject(r.PathValue("slug")) {
		httpx.Error(w, http.StatusNotFound, "progetto non trovato")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// --- Articoli ---

func (s *Server) handleListPosts(w http.ResponseWriter, r *http.Request) {
	admin := s.publicCache(w, r)
	l := lang(r)
	posts := s.store.ListPosts()
	out := make([]domain.Post, 0, len(posts))
	for _, p := range posts {
		if admin && l == "" {
			out = append(out, p)
		} else {
			out = append(out, p.Localized(l))
		}
	}
	httpx.JSON(w, http.StatusOK, out)
}

func (s *Server) handleGetPost(w http.ResponseWriter, r *http.Request) {
	admin := s.publicCache(w, r)
	p, found := s.store.GetPost(r.PathValue("slug"))
	if !found {
		httpx.Error(w, http.StatusNotFound, "articolo non trovato")
		return
	}
	if admin && lang(r) == "" {
		httpx.JSON(w, http.StatusOK, p)
		return
	}
	httpx.JSON(w, http.StatusOK, p.Localized(lang(r)))
}

func (s *Server) handleCreatePost(w http.ResponseWriter, r *http.Request) {
	var p domain.Post
	if !decode(w, r, &p) || validationError(w, p.Validate()) {
		return
	}
	httpx.JSON(w, http.StatusCreated, s.store.CreatePost(p))
}

func (s *Server) handleUpdatePost(w http.ResponseWriter, r *http.Request) {
	var p domain.Post
	if !decode(w, r, &p) || validationError(w, p.Validate()) {
		return
	}
	updated, err := s.store.UpdatePost(r.PathValue("slug"), p)
	if writeStoreError(w, err, "articolo non trovato") {
		return
	}
	httpx.JSON(w, http.StatusOK, updated)
}

func (s *Server) handleDeletePost(w http.ResponseWriter, r *http.Request) {
	if !s.store.DeletePost(r.PathValue("slug")) {
		httpx.Error(w, http.StatusNotFound, "articolo non trovato")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func writeStoreError(w http.ResponseWriter, err error, notFound string) bool {
	switch {
	case err == nil:
		return false
	case errors.Is(err, store.ErrNotFound):
		httpx.Error(w, http.StatusNotFound, notFound)
	default:
		httpx.Error(w, http.StatusInternalServerError, "salvataggio non riuscito")
	}
	return true
}
