// Package server espone l'API REST di dev-folio costruita sui componenti
// condivisi di gokit (httpx, mw, authx, logx, mailx, notifyx, oauthx, storagex).
package server

import (
	"errors"
	"log/slog"
	"net/http"
	"slices"
	"strings"
	"time"

	"devfolio/backend/internal/domain"
	"devfolio/backend/internal/githubimport"
	"devfolio/backend/internal/store"

	"github.com/gigliofr/gokit/authx"
	"github.com/gigliofr/gokit/authx/lockout"
	"github.com/gigliofr/gokit/authx/session"
	"github.com/gigliofr/gokit/httpx"
	"github.com/gigliofr/gokit/logx"
	"github.com/gigliofr/gokit/mailx"
	"github.com/gigliofr/gokit/mw"
	"github.com/gigliofr/gokit/notifyx"
	"github.com/gigliofr/gokit/oauthx"
	"github.com/gigliofr/gokit/storagex"
)

// Config raccoglie dipendenze e impostazioni; main.go la costruisce dalle variabili d'ambiente.
type Config struct {
	Production bool
	JWTSecret  string // almeno 32 caratteri

	// Accesso con utente e password (hash bcrypt di AdminPassword calcolato all'avvio).
	AdminUser         string
	AdminPasswordHash string
	// Email ammesse all'accesso con Google/GitHub (verificate dal provider).
	AdminEmails []string
	OAuth       []oauthx.Provider

	AllowedOrigins []string
	PublicURL      string // es. https://portfolio.example.com (redirect dopo il login OAuth)

	Files       storagex.Storage
	MaxUploadMB int64

	GitHub     *githubimport.Client
	GitHubUser string

	ContactTo string
	Mailer    mailx.Sender
	Notifier  notifyx.Notifier // canale per i messaggi dal form contatti (es. Telegram)
	Ops       *notifyx.Ops     // avvisi operativi
	Logger    *slog.Logger

	// SyncNotify invia le notifiche dei contatti in modo sincrono (test).
	SyncNotify bool
}

type Server struct {
	cfg      Config
	store    store.Repository
	tokens   *authx.TokenManager[*Claims]
	refresh  session.RefreshCookie
	flow     *oauthx.Flow
	lockout  *lockout.Limiter
	contacts *ContactService
	log      *slog.Logger
	handler  http.Handler
}

// Claims dei token admin.
type Claims struct {
	Name   string `json:"name,omitempty"`
	Method string `json:"amr,omitempty"` // password | google | github | ...
	authx.BaseClaims
}

func New(repository store.Repository, cfg Config) (*Server, error) {
	if cfg.Logger == nil {
		cfg.Logger = slog.Default()
	}
	if cfg.Ops == nil {
		cfg.Ops = notifyx.NewOps("dev-folio", "", nil)
	}
	if cfg.Mailer == nil {
		cfg.Mailer = mailx.Noop{}
	}
	if cfg.Notifier == nil {
		cfg.Notifier = notifyx.Noop{}
	}
	if cfg.MaxUploadMB <= 0 {
		cfg.MaxUploadMB = 10
	}
	tm, err := authx.NewTokenManager(cfg.JWTSecret, func() *Claims { return &Claims{} },
		authx.WithIssuer("dev-folio"), authx.WithTTL(15*time.Minute, 7*24*time.Hour))
	if err != nil {
		return nil, err
	}
	s := &Server{
		cfg:     cfg,
		store:   repository,
		tokens:  tm,
		refresh: session.RefreshCookie{Name: "devfolio_refresh", Path: "/api/v1/admin", Secure: cfg.Production},
		lockout: lockout.New(5, 15*time.Minute, 15*time.Minute),
		log:     cfg.Logger,
	}
	if len(cfg.OAuth) > 0 {
		signer, err := session.NewSigner(cfg.JWTSecret, cfg.Production)
		if err != nil {
			return nil, err
		}
		s.flow = oauthx.NewFlow(signer, cfg.OAuth...)
	}
	s.contacts = NewContactService(repository, cfg)
	s.handler = s.middleware(s.routes())
	return s, nil
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) { s.handler.ServeHTTP(w, r) }

func (s *Server) middleware(h http.Handler) http.Handler {
	hsts := 0
	if s.cfg.Production {
		hsts = 31536000
	}
	h = mw.CORS(mw.CORSOptions{
		AllowedOrigins:   s.cfg.AllowedOrigins,
		AllowCredentials: !slices.Contains(s.cfg.AllowedOrigins, "*"),
		MaxAge:           86400,
	})(h)
	h = mw.SecurityHeaders(mw.SecurityOptions{
		HSTSMaxAge:            hsts,
		ContentSecurityPolicy: "default-src 'none'; frame-ancestors 'none'",
	})(h)
	h = logx.Middleware(s.log, logx.MiddlewareOptions{SkipPaths: []string{"/health"}, TrustProxy: true})(h)
	return mw.Recover(s.cfg.Ops.PanicHook())(h)
}

func (s *Server) routes() http.Handler {
	m := http.NewServeMux()
	byIP := func(n int, window time.Duration) func(http.Handler) http.Handler {
		return mw.RateLimit(mw.RateLimitOptions{Requests: n, Window: window, Key: func(r *http.Request) string { return httpx.ClientIP(r, true) }})
	}
	admin := func(h http.HandlerFunc) http.Handler { return s.requireAdmin(h) }

	m.HandleFunc("GET /health", s.handleHealth)

	// Contenuti pubblici (con ?lang=it|en) e relative modifiche admin.
	m.HandleFunc("GET /api/v1/site", s.handleGetSite)
	m.Handle("PUT /api/v1/site", admin(s.handlePutSite))
	m.HandleFunc("GET /api/v1/stats", s.handleGetStats)
	m.Handle("PUT /api/v1/stats", admin(s.handlePutStats))
	m.HandleFunc("GET /api/v1/skills", s.handleGetSkills)
	m.Handle("PUT /api/v1/skills", admin(s.handlePutSkills))
	m.HandleFunc("GET /api/v1/projects", s.handleListProjects)
	m.Handle("POST /api/v1/projects", admin(s.handleCreateProject))
	m.HandleFunc("GET /api/v1/projects/{slug}", s.handleGetProject)
	m.Handle("PUT /api/v1/projects/{slug}", admin(s.handleUpdateProject))
	m.Handle("DELETE /api/v1/projects/{slug}", admin(s.handleDeleteProject))
	m.HandleFunc("GET /api/v1/posts", s.handleListPosts)
	m.Handle("POST /api/v1/posts", admin(s.handleCreatePost))
	m.HandleFunc("GET /api/v1/posts/{slug}", s.handleGetPost)
	m.Handle("PUT /api/v1/posts/{slug}", admin(s.handleUpdatePost))
	m.Handle("DELETE /api/v1/posts/{slug}", admin(s.handleDeletePost))

	// Contatti.
	m.Handle("POST /api/v1/contact", byIP(5, time.Minute)(http.HandlerFunc(s.handleContact)))
	m.Handle("GET /api/v1/contact", admin(s.handleListContacts))

	// Autenticazione admin.
	m.Handle("POST /api/v1/admin/login", byIP(10, time.Minute)(http.HandlerFunc(s.handleAdminLogin)))
	m.HandleFunc("POST /api/v1/admin/refresh", s.handleAdminRefresh)
	m.HandleFunc("POST /api/v1/admin/logout", s.handleAdminLogout)
	m.Handle("GET /api/v1/admin/me", admin(s.handleAdminMe))
	m.HandleFunc("GET /api/v1/admin/providers", s.handleAdminProviders)
	m.Handle("GET /api/v1/admin/oauth/start/{provider}", byIP(20, time.Minute)(http.HandlerFunc(s.handleOAuthStart)))
	m.HandleFunc("GET /api/v1/admin/oauth/callback/{provider}", s.handleOAuthCallback)

	// Capabilities admin.
	m.Handle("POST /api/v1/admin/import/github", admin(s.handleGitHubImport))
	m.Handle("POST /api/v1/upload", admin(s.handleUpload))
	m.HandleFunc("GET /uploads/{key}", s.handleServeUpload)
	return m
}

func (s *Server) handleHealth(w http.ResponseWriter, _ *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "devfolio-api"})
}

// lang restituisce la lingua richiesta (?lang=) se supportata, altrimenti "".
func lang(r *http.Request) string {
	l := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("lang")))
	if slices.Contains(domain.SupportedLangs, l) {
		return l
	}
	return ""
}

// decode legge il body JSON; risponde 400 e restituisce false in caso di errore.
func decode(w http.ResponseWriter, r *http.Request, dst any) bool {
	if err := httpx.Decode(w, r, dst); err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, httpx.ErrBodyTooLarge) {
			status = http.StatusRequestEntityTooLarge
		}
		httpx.Error(w, status, "richiesta non valida: "+err.Error())
		return false
	}
	return true
}

// validationError risponde 400 con il messaggio di validazione del dominio.
func validationError(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, domain.ErrInvalid) {
		httpx.Error(w, http.StatusBadRequest, err.Error())
	} else {
		httpx.Error(w, http.StatusInternalServerError, "errore interno")
	}
	return true
}
