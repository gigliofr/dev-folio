package server

import (
	"errors"
	"net/http"
	"strings"

	"devfolio/backend/internal/githubimport"

	"github.com/gigliofr/gokit/httpx"
)

type githubImportRequest struct {
	Username     string `json:"username"`
	IncludeForks bool   `json:"includeForks"`
}

type githubImportResponse struct {
	Created []string `json:"created"`
	Skipped int      `json:"skipped"`
}

// handleGitHubImport crea una bozza per ogni repository pubblico non ancora
// presente (stesso slug o stesso URL GitHub): rieseguirlo non crea doppioni.
func (s *Server) handleGitHubImport(w http.ResponseWriter, r *http.Request) {
	var req githubImportRequest
	if r.ContentLength != 0 && !decode(w, r, &req) {
		return
	}
	user := strings.TrimSpace(req.Username)
	if user == "" {
		user = s.cfg.GitHubUser
	}
	if !githubimport.ValidUser(user) {
		httpx.Error(w, http.StatusBadRequest, "indica un nome utente GitHub valido")
		return
	}
	if s.cfg.GitHub == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "import da GitHub non configurato")
		return
	}
	repos, err := s.cfg.GitHub.Repos(r.Context(), user)
	if errors.Is(err, githubimport.ErrUserNotFound) {
		httpx.Error(w, http.StatusNotFound, "utente GitHub non trovato")
		return
	}
	if err != nil {
		s.log.Error("import GitHub fallito", "user", user, "err", err)
		httpx.Error(w, http.StatusBadGateway, "GitHub non raggiungibile, riprova più tardi")
		return
	}

	known := map[string]bool{}
	for _, p := range s.store.ListProjects(false, "") {
		known[strings.ToLower(p.Slug)] = true
		if p.GitHubURL != "" {
			known[strings.ToLower(strings.TrimRight(p.GitHubURL, "/"))] = true
		}
	}
	resp := githubImportResponse{Created: []string{}}
	for _, repo := range repos {
		p := repo.ToProject()
		if !repo.Eligible(req.IncludeForks) || known[p.Slug] || known[strings.ToLower(p.GitHubURL)] || p.Validate() != nil {
			resp.Skipped++
			continue
		}
		created := s.store.CreateProject(p)
		known[created.Slug] = true
		resp.Created = append(resp.Created, created.Slug)
	}
	httpx.JSON(w, http.StatusOK, resp)
}
