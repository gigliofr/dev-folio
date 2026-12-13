package server

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"

	"devfolio/backend/internal/data"
	"devfolio/backend/internal/domain"
	"devfolio/backend/internal/githubimport"
	"devfolio/backend/internal/store"

	"github.com/gigliofr/gokit/authx"
	"github.com/gigliofr/gokit/oauthx"
	"github.com/gigliofr/gokit/storagex"
)

const testSecret = "test-secret-key-for-jwt-0123456789abcdef"

// --- Fakes ---

type fakeNotifier struct {
	mu   sync.Mutex
	msgs []string
}

func (f *fakeNotifier) Notify(_ context.Context, text string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.msgs = append(f.msgs, text)
	return nil
}

type fakeMailer struct {
	mu   sync.Mutex
	sent []string
}

func (f *fakeMailer) Send(to, subject, _, html string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.sent = append(f.sent, to+"|"+subject+"|"+html)
	return nil
}

type fakeProvider struct{ user oauthx.User }

func (p fakeProvider) Name() string { return "google" }
func (p fakeProvider) AuthURL(state, _ string) string {
	return "https://idp.example.com/auth?state=" + url.QueryEscape(state)
}
func (p fakeProvider) Exchange(context.Context, string, string) (*oauthx.Token, error) {
	return &oauthx.Token{AccessToken: "x"}, nil
}
func (p fakeProvider) User(context.Context, *oauthx.Token) (*oauthx.User, error) {
	u := p.user
	return &u, nil
}

type testEnv struct {
	srv    *Server
	repo   *store.Store
	notify *fakeNotifier
	mail   *fakeMailer
}

func newTestEnv(t *testing.T, mutate ...func(*Config)) *testEnv {
	t.Helper()
	hash, err := authx.HashPassword("testpass123")
	if err != nil {
		t.Fatal(err)
	}
	files, err := storagex.NewLocal(t.TempDir(), storagex.Policy{
		AllowedExt: []string{".jpg", ".png", ".webp", ".gif", ".pdf"}, MaxBytes: 1 << 20,
	})
	if err != nil {
		t.Fatal(err)
	}
	env := &testEnv{repo: store.New(data.Seed()), notify: &fakeNotifier{}, mail: &fakeMailer{}}
	cfg := Config{
		JWTSecret:         testSecret,
		AdminUser:         "testadmin",
		AdminPasswordHash: hash,
		AdminEmails:       []string{"owner@example.com"},
		PublicURL:         "https://portfolio.example.com",
		AllowedOrigins:    []string{"https://portfolio.example.com"},
		Files:             files,
		MaxUploadMB:       1,
		ContactTo:         "owner@example.com",
		Mailer:            env.mail,
		Notifier:          env.notify,
		SyncNotify:        true,
		Logger:            slog.New(slog.NewTextHandler(io.Discard, nil)),
	}
	for _, m := range mutate {
		m(&cfg)
	}
	env.srv, err = New(env.repo, cfg)
	if err != nil {
		t.Fatal(err)
	}
	return env
}

func (e *testEnv) do(t *testing.T, method, path string, body any, token string, headers ...string) *httptest.ResponseRecorder {
	t.Helper()
	var rd io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		rd = bytes.NewReader(b)
	}
	req := httptest.NewRequest(method, path, rd)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	w := httptest.NewRecorder()
	e.srv.ServeHTTP(w, req)
	return w
}

func (e *testEnv) login(t *testing.T) (string, *http.Cookie) {
	t.Helper()
	w := e.do(t, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "testadmin", "password": "testpass123"}, "")
	if w.Code != http.StatusOK {
		t.Fatalf("login: status %d %s", w.Code, w.Body)
	}
	var resp tokenResponse
	decodeBody(t, w, &resp)
	if resp.Token == "" {
		t.Fatal("login: token vuoto")
	}
	return resp.Token, refreshCookie(w)
}

func refreshCookie(w *httptest.ResponseRecorder) *http.Cookie {
	for _, c := range w.Result().Cookies() {
		if c.Name == "devfolio_refresh" {
			return c
		}
	}
	return nil
}

func decodeBody(t *testing.T, w *httptest.ResponseRecorder, dst any) {
	t.Helper()
	if err := json.Unmarshal(w.Body.Bytes(), dst); err != nil {
		t.Fatalf("risposta non JSON (%d): %v — %s", w.Code, err, w.Body)
	}
}

func expect(t *testing.T, w *httptest.ResponseRecorder, status int) {
	t.Helper()
	if w.Code != status {
		t.Fatalf("status %d, atteso %d: %s", w.Code, status, w.Body)
	}
}

// --- Base ---

func TestHealthAndSecurityHeaders(t *testing.T) {
	e := newTestEnv(t)
	w := e.do(t, http.MethodGet, "/health", nil, "")
	expect(t, w, http.StatusOK)
	for _, h := range []string{"X-Content-Type-Options", "X-Frame-Options", "Content-Security-Policy"} {
		if w.Header().Get(h) == "" {
			t.Errorf("header %s mancante", h)
		}
	}
	if w.Header().Get("X-Request-Id") == "" && w.Header().Get("X-Request-ID") == "" {
		t.Log("request id non esposto (ok)")
	}
}

func TestCORS(t *testing.T) {
	e := newTestEnv(t)
	w := e.do(t, http.MethodGet, "/api/v1/site", nil, "", "Origin", "https://portfolio.example.com")
	if got := w.Header().Get("Access-Control-Allow-Origin"); got != "https://portfolio.example.com" {
		t.Errorf("origine ammessa: header %q", got)
	}
	w = e.do(t, http.MethodGet, "/api/v1/site", nil, "", "Origin", "https://evil.example")
	if got := w.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("origine non ammessa ha ricevuto %q", got)
	}
}

func TestMethodNotAllowed(t *testing.T) {
	e := newTestEnv(t)
	expect(t, e.do(t, http.MethodPatch, "/api/v1/projects", nil, ""), http.StatusMethodNotAllowed)
}

// --- Autenticazione ---

func TestAdminLoginRefreshLogout(t *testing.T) {
	e := newTestEnv(t)
	expect(t, e.do(t, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "testadmin", "password": "sbagliata"}, ""), http.StatusUnauthorized)

	token, rc := e.login(t)
	if rc == nil || !rc.HttpOnly || rc.Path != "/api/v1/admin" {
		t.Fatalf("cookie di refresh non valido: %+v", rc)
	}
	if strings.Contains(e.do(t, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "testadmin", "password": "testpass123"}, "").Body.String(), rc.Value) {
		t.Fatal("il refresh token non deve comparire nel JSON")
	}

	w := e.do(t, http.MethodGet, "/api/v1/admin/me", nil, token)
	expect(t, w, http.StatusOK)
	var me map[string]string
	decodeBody(t, w, &me)
	if me["subject"] != "testadmin" || me["method"] != "password" {
		t.Errorf("me = %v", me)
	}

	// Il refresh token non vale come access token.
	expect(t, e.do(t, http.MethodGet, "/api/v1/admin/me", nil, rc.Value), http.StatusUnauthorized)

	req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/refresh", nil)
	req.AddCookie(rc)
	rw := httptest.NewRecorder()
	e.srv.ServeHTTP(rw, req)
	expect(t, rw, http.StatusOK)
	var refreshed tokenResponse
	decodeBody(t, rw, &refreshed)
	expect(t, e.do(t, http.MethodGet, "/api/v1/admin/me", nil, refreshed.Token), http.StatusOK)

	expect(t, e.do(t, http.MethodPost, "/api/v1/admin/refresh", nil, ""), http.StatusUnauthorized)

	lw := e.do(t, http.MethodPost, "/api/v1/admin/logout", nil, "")
	expect(t, lw, http.StatusNoContent)
	if c := refreshCookie(lw); c == nil || c.MaxAge >= 0 {
		t.Errorf("logout non cancella il cookie: %+v", c)
	}
}

func TestAdminLockout(t *testing.T) {
	e := newTestEnv(t)
	for i := 0; i < 5; i++ {
		e.do(t, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "testadmin", "password": "x"}, "", "X-Forwarded-For", "10.0.0."+string(rune('1'+i)))
	}
	w := e.do(t, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "testadmin", "password": "testpass123"}, "", "X-Forwarded-For", "10.0.1.1")
	expect(t, w, http.StatusTooManyRequests)
	if w.Header().Get("Retry-After") == "" {
		t.Error("Retry-After mancante")
	}
}

func TestNoFailOpenWithoutCredentials(t *testing.T) {
	e := newTestEnv(t, func(c *Config) { c.AdminUser, c.AdminPasswordHash, c.AdminEmails = "", "", nil })
	expect(t, e.do(t, http.MethodPost, "/api/v1/projects", domain.Project{Title: "X"}, ""), http.StatusUnauthorized)
	expect(t, e.do(t, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "", "password": ""}, ""), http.StatusUnauthorized)

	w := e.do(t, http.MethodGet, "/api/v1/admin/providers", nil, "")
	var p map[string]any
	decodeBody(t, w, &p)
	if p["password"] != false {
		t.Errorf("providers = %v", p)
	}
}

func TestProtectedEndpointsRequireToken(t *testing.T) {
	e := newTestEnv(t)
	for _, c := range []struct{ method, path string }{
		{http.MethodPut, "/api/v1/site"}, {http.MethodPut, "/api/v1/stats"}, {http.MethodPut, "/api/v1/skills"},
		{http.MethodPost, "/api/v1/projects"}, {http.MethodPut, "/api/v1/projects/devfolio-core"}, {http.MethodDelete, "/api/v1/projects/devfolio-core"},
		{http.MethodPost, "/api/v1/posts"}, {http.MethodDelete, "/api/v1/posts/design-system-minimo"},
		{http.MethodGet, "/api/v1/contact"}, {http.MethodPost, "/api/v1/upload"}, {http.MethodPost, "/api/v1/admin/import/github"},
		{http.MethodGet, "/api/v1/admin/me"},
	} {
		w := e.do(t, c.method, c.path, map[string]string{}, "not-a-token")
		if w.Code != http.StatusUnauthorized {
			t.Errorf("%s %s: status %d", c.method, c.path, w.Code)
		}
	}
}

func TestOAuthLogin(t *testing.T) {
	for _, tc := range []struct {
		name     string
		user     oauthx.User
		redirect string
		session  bool
	}{
		{"autorizzato", oauthx.User{Email: "Owner@Example.com", EmailVerified: true, Name: "Owner"}, "https://portfolio.example.com/admin", true},
		{"email non verificata", oauthx.User{Email: "owner@example.com"}, "https://portfolio.example.com/admin?error=forbidden", false},
		{"email non ammessa", oauthx.User{Email: "intruso@example.com", EmailVerified: true}, "https://portfolio.example.com/admin?error=forbidden", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			e := newTestEnv(t, func(c *Config) { c.OAuth = []oauthx.Provider{fakeProvider{user: tc.user}} })

			start := e.do(t, http.MethodGet, "/api/v1/admin/oauth/start/google", nil, "")
			expect(t, start, http.StatusFound)
			loc, _ := url.Parse(start.Header().Get("Location"))
			state := loc.Query().Get("state")

			req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/oauth/callback/google?code=abc&state="+url.QueryEscape(state), nil)
			for _, c := range start.Result().Cookies() {
				req.AddCookie(c)
			}
			w := httptest.NewRecorder()
			e.srv.ServeHTTP(w, req)
			expect(t, w, http.StatusFound)
			if got := w.Header().Get("Location"); got != tc.redirect {
				t.Errorf("redirect %q, atteso %q", got, tc.redirect)
			}
			if (refreshCookie(w) != nil) != tc.session {
				t.Errorf("sessione creata = %v", refreshCookie(w) != nil)
			}
		})
	}
}

func TestOAuthStateRequired(t *testing.T) {
	e := newTestEnv(t, func(c *Config) {
		c.OAuth = []oauthx.Provider{fakeProvider{user: oauthx.User{Email: "owner@example.com", EmailVerified: true}}}
	})
	w := e.do(t, http.MethodGet, "/api/v1/admin/oauth/callback/google?code=abc&state=forged", nil, "")
	expect(t, w, http.StatusFound)
	if refreshCookie(w) != nil || !strings.Contains(w.Header().Get("Location"), "error=oauth") {
		t.Fatalf("callback senza state valido accettato: %s", w.Header().Get("Location"))
	}
	var p map[string]any
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/admin/providers", nil, ""), &p)
	if ps, _ := p["providers"].([]any); len(ps) != 1 || ps[0] != "google" {
		t.Errorf("providers = %v", p)
	}
}

// --- Sito white-label e lingue ---

func TestSiteLocalizationAndUpdate(t *testing.T) {
	e := newTestEnv(t)
	var it, en domain.Site
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/site", nil, ""), &it)
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/site?lang=en", nil, ""), &en)
	if it.Tagline == en.Tagline || en.Tagline != "Developer portfolio" {
		t.Errorf("traduzione non applicata: it=%q en=%q", it.Tagline, en.Tagline)
	}
	if it.Translations != nil || it.Theme.FontSans == "" {
		t.Errorf("risposta pubblica inattesa: %+v", it)
	}

	token, _ := e.login(t)
	var raw domain.Site
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/site", nil, token), &raw)
	if raw.Translations["en"].Tagline == "" {
		t.Fatal("l'admin deve ricevere le traduzioni")
	}

	raw.Name = "Studio Rossi"
	raw.Theme.Accent = "#FF5500"
	raw.Theme.FontDisplay = "Fraunces"
	w := e.do(t, http.MethodPut, "/api/v1/site", raw, token)
	expect(t, w, http.StatusOK)
	var saved domain.Site
	decodeBody(t, w, &saved)
	if saved.Theme.Accent != "#ff5500" || saved.Accent != "#ff5500" || saved.Name != "Studio Rossi" {
		t.Errorf("salvataggio = %+v", saved.Theme)
	}

	for name, bad := range map[string]func(*domain.Site){
		"accento":    func(s *domain.Site) { s.Theme.Accent = "red" },
		"font":       func(s *domain.Site) { s.Theme.FontSans = "Comic Sans" },
		"social":     func(s *domain.Site) { s.Social = []domain.SocialLink{{Kind: "x", URL: "javascript:alert(1)"}} },
		"lingua":     func(s *domain.Site) { s.Locales = domain.Locales{Default: "fr", Enabled: []string{"fr"}} },
		"sezione":    func(s *domain.Site) { s.HiddenSections = []string{"shop"} },
		"nome vuoto": func(s *domain.Site) { s.Name = "" },
	} {
		s := saved
		s.Social = append([]domain.SocialLink(nil), saved.Social...)
		bad(&s)
		if w := e.do(t, http.MethodPut, "/api/v1/site", s, token); w.Code != http.StatusBadRequest {
			t.Errorf("%s: status %d", name, w.Code)
		}
	}
	// Campi sconosciuti rifiutati (gokit/httpx.Decode).
	expect(t, e.do(t, http.MethodPut, "/api/v1/site", map[string]any{"name": "X", "isAdmin": true}, token), http.StatusBadRequest)
}

func TestStatsAndSkills(t *testing.T) {
	e := newTestEnv(t)
	token, _ := e.login(t)
	expect(t, e.do(t, http.MethodPut, "/api/v1/stats", []domain.Stat{{Label: "Anni", Value: "15"}}, token), http.StatusOK)
	var stats []domain.Stat
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/stats", nil, ""), &stats)
	if len(stats) != 1 || stats[0].Value != "15" {
		t.Errorf("stats = %v", stats)
	}
	expect(t, e.do(t, http.MethodPut, "/api/v1/skills", []string{" Go ", "", "Java"}, token), http.StatusOK)
	var skills []string
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/skills", nil, ""), &skills)
	if strings.Join(skills, ",") != "Go,Java" {
		t.Errorf("skills = %v", skills)
	}
}

// --- Progetti e articoli ---

func TestProjectsVisibility(t *testing.T) {
	e := newTestEnv(t)
	var public []domain.Project
	w := e.do(t, http.MethodGet, "/api/v1/projects", nil, "")
	decodeBody(t, w, &public)
	for _, p := range public {
		if p.Status != "published" {
			t.Errorf("bozza visibile al pubblico: %s", p.Slug)
		}
	}
	if !strings.Contains(w.Header().Get("Cache-Control"), "public") {
		t.Error("le liste pubbliche devono essere in cache")
	}
	// Chiedere esplicitamente le bozze senza token non serve.
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/projects?status=draft", nil, ""), &public)
	for _, p := range public {
		if p.Status != "published" {
			t.Errorf("filtro status aggirato: %s", p.Slug)
		}
	}
	expect(t, e.do(t, http.MethodGet, "/api/v1/projects/admin-console", nil, ""), http.StatusNotFound)

	token, _ := e.login(t)
	var all []domain.Project
	w = e.do(t, http.MethodGet, "/api/v1/projects", nil, token)
	decodeBody(t, w, &all)
	if len(all) <= len(public) || w.Header().Get("Cache-Control") != "private, no-store" {
		t.Errorf("admin: %d progetti, cache %q", len(all), w.Header().Get("Cache-Control"))
	}
	expect(t, e.do(t, http.MethodGet, "/api/v1/projects/admin-console", nil, token), http.StatusOK)

	var en domain.Project
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/projects/devfolio-core?lang=en", nil, ""), &en)
	if !strings.HasPrefix(en.DescriptionShort, "White-label base") || en.Translations != nil {
		t.Errorf("progetto in inglese = %q", en.DescriptionShort)
	}
}

func TestProjectCRUD(t *testing.T) {
	e := newTestEnv(t)
	token, _ := e.login(t)

	expect(t, e.do(t, http.MethodPost, "/api/v1/projects", domain.Project{Title: ""}, token), http.StatusBadRequest)
	expect(t, e.do(t, http.MethodPost, "/api/v1/projects", domain.Project{Title: "X", LiveURL: "javascript:alert(1)"}, token), http.StatusBadRequest)
	expect(t, e.do(t, http.MethodPost, "/api/v1/projects", domain.Project{Title: "X", Status: "boh"}, token), http.StatusBadRequest)

	w := e.do(t, http.MethodPost, "/api/v1/projects", domain.Project{Title: "Nuovo Progetto", Image: "/uploads/a.png",
		Translations: map[string]domain.ProjectText{"en": {Title: "New Project"}}}, token)
	expect(t, w, http.StatusCreated)
	var created domain.Project
	decodeBody(t, w, &created)
	if created.Slug == "" || created.Status != "draft" {
		t.Fatalf("creato = %+v", created)
	}
	var dup domain.Project
	decodeBody(t, e.do(t, http.MethodPost, "/api/v1/projects", domain.Project{Title: "Nuovo Progetto"}, token), &dup)
	if dup.Slug == created.Slug {
		t.Error("slug duplicato")
	}

	created.Status = "published"
	expect(t, e.do(t, http.MethodPut, "/api/v1/projects/"+created.Slug, created, token), http.StatusOK)
	var en domain.Project
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/projects/"+created.Slug+"?lang=en", nil, ""), &en)
	if en.Title != "New Project" {
		t.Errorf("titolo inglese = %q", en.Title)
	}
	expect(t, e.do(t, http.MethodPut, "/api/v1/projects/inesistente", created, token), http.StatusNotFound)
	expect(t, e.do(t, http.MethodDelete, "/api/v1/projects/"+created.Slug, nil, token), http.StatusNoContent)
	expect(t, e.do(t, http.MethodDelete, "/api/v1/projects/"+created.Slug, nil, token), http.StatusNotFound)
}

func TestPostCRUD(t *testing.T) {
	e := newTestEnv(t)
	token, _ := e.login(t)
	w := e.do(t, http.MethodPost, "/api/v1/posts", domain.Post{Title: "Ciao", Excerpt: "it",
		Translations: map[string]domain.PostText{"en": {Title: "Hello"}}}, token)
	expect(t, w, http.StatusCreated)
	var p domain.Post
	decodeBody(t, w, &p)

	var en domain.Post
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/posts/"+p.Slug+"?lang=en", nil, ""), &en)
	if en.Title != "Hello" || en.Excerpt != "it" {
		t.Errorf("post en = %+v", en)
	}
	p.Excerpt = "aggiornato"
	expect(t, e.do(t, http.MethodPut, "/api/v1/posts/"+p.Slug, p, token), http.StatusOK)
	expect(t, e.do(t, http.MethodDelete, "/api/v1/posts/"+p.Slug, nil, token), http.StatusNoContent)
	expect(t, e.do(t, http.MethodGet, "/api/v1/posts/"+p.Slug, nil, ""), http.StatusNotFound)
}

// --- Contatti ---

func TestContactFlow(t *testing.T) {
	e := newTestEnv(t)
	for _, bad := range []ContactRequest{
		{Name: "", Email: "a@b.it", Message: "x"},
		{Name: "A", Email: "non-email", Message: "x"},
		{Name: "A", Email: "Nome <a@b.it>", Message: "x"},
		{Name: "A\r\nBcc: x@y.z", Email: "a@b.it", Message: "x"},
		{Name: "A", Email: "a@b.it", Message: strings.Repeat("x", maxContactMessage+1)},
	} {
		if w := e.do(t, http.MethodPost, "/api/v1/contact", bad, "", "X-Forwarded-For", "198.51.100."+string(rune('1'+len(bad.Message)%9))); w.Code != http.StatusBadRequest {
			t.Errorf("%+v: status %d", bad.Name, w.Code)
		}
	}

	expect(t, e.do(t, http.MethodPost, "/api/v1/contact", ContactRequest{Name: "Mario", Email: "mario@example.com", Message: "Ciao <b>!</b>"}, ""), http.StatusCreated)
	if len(e.notify.msgs) != 1 || !strings.Contains(e.notify.msgs[0], "Mario") {
		t.Errorf("telegram = %v", e.notify.msgs)
	}
	if len(e.mail.sent) != 1 || !strings.HasPrefix(e.mail.sent[0], "owner@example.com|") || !strings.Contains(e.mail.sent[0], "&lt;b&gt;") {
		t.Errorf("email = %v", e.mail.sent)
	}

	// Honeypot: risposta positiva, nessun salvataggio né notifica.
	expect(t, e.do(t, http.MethodPost, "/api/v1/contact", ContactRequest{Name: "Bot", Email: "bot@example.com", Message: "spam", Website: "http://spam"}, ""), http.StatusCreated)
	if len(e.notify.msgs) != 1 {
		t.Error("il honeypot non deve notificare")
	}

	token, _ := e.login(t)
	var list struct {
		Count int `json:"count"`
	}
	decodeBody(t, e.do(t, http.MethodGet, "/api/v1/contact", nil, token), &list)
	if list.Count != 1 {
		t.Errorf("contatti salvati = %d", list.Count)
	}
}

func TestContactRateLimitPerEmail(t *testing.T) {
	e := newTestEnv(t)
	for i := 0; i < 5; i++ {
		ip := "192.0.2." + string(rune('1'+i))
		expect(t, e.do(t, http.MethodPost, "/api/v1/contact", ContactRequest{Name: "A", Email: "spam@example.com", Message: "x"}, "", "X-Forwarded-For", ip), http.StatusCreated)
	}
	expect(t, e.do(t, http.MethodPost, "/api/v1/contact", ContactRequest{Name: "A", Email: "SPAM@example.com", Message: "x"}, "", "X-Forwarded-For", "198.51.100.1"), http.StatusTooManyRequests)
}

func TestContactRateLimitPerIP(t *testing.T) {
	e := newTestEnv(t)
	var last int
	for i := 0; i < 6; i++ {
		last = e.do(t, http.MethodPost, "/api/v1/contact", ContactRequest{Name: "A", Email: "u" + string(rune('a'+i)) + "@example.com", Message: "x"}, "", "X-Forwarded-For", "203.0.113.9").Code
	}
	if last != http.StatusTooManyRequests {
		t.Errorf("sesta richiesta dallo stesso IP: %d", last)
	}
}


// Un CF-Connecting-IP inventato non deve dare un IP nuovo a ogni richiesta:
// dietro Traefik vale solo se il peer è un indirizzo Cloudflare (gokit v0.8.0).
func TestContactRateLimitIgnoresSpoofedCFConnectingIP(t *testing.T) {
	e := newTestEnv(t)
	var last int
	for i := 0; i < 6; i++ {
		last = e.do(t, http.MethodPost, "/api/v1/contact", ContactRequest{Name: "A", Email: "v" + string(rune('a'+i)) + "@example.com", Message: "x"}, "",
			"X-Forwarded-For", "203.0.113.10", "CF-Connecting-IP", "198.51.100."+string(rune('1'+i))).Code
	}
	if last != http.StatusTooManyRequests {
		t.Errorf("sesta richiesta dallo stesso IP con CF-Connecting-IP falso: %d", last)
	}
}

// --- Upload ---

func upload(t *testing.T, e *testEnv, token, name string, content []byte) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	fw, _ := mw.CreateFormFile("file", name)
	_, _ = fw.Write(content)
	_ = mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/v1/upload", &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	e.srv.ServeHTTP(w, req)
	return w
}

var pngHeader = []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00")

func TestUploadAndServe(t *testing.T) {
	e := newTestEnv(t)
	token, _ := e.login(t)

	w := upload(t, e, token, "../../foto.png", pngHeader)
	expect(t, w, http.StatusCreated)
	var res map[string]string
	decodeBody(t, w, &res)
	if !strings.HasPrefix(res["url"], "/uploads/") || !strings.HasSuffix(res["url"], ".png") || strings.Contains(res["url"], "foto") {
		t.Fatalf("url = %q", res["url"])
	}
	got := e.do(t, http.MethodGet, res["url"], nil, "")
	expect(t, got, http.StatusOK)
	if got.Header().Get("Content-Type") != "image/png" || !bytes.Equal(got.Body.Bytes(), pngHeader) {
		t.Errorf("file servito: %q", got.Header().Get("Content-Type"))
	}

	pdf := upload(t, e, token, "cv.pdf", []byte("%PDF-1.7\n1 0 obj\n"))
	expect(t, pdf, http.StatusCreated)
	decodeBody(t, pdf, &res)
	if g := e.do(t, http.MethodGet, res["url"], nil, ""); g.Header().Get("Content-Type") != "application/pdf" {
		t.Errorf("pdf servito come %q", g.Header().Get("Content-Type"))
	}

	// Il contenuto decide, non l'estensione: HTML/SVG travestiti da immagine sono rifiutati.
	expect(t, upload(t, e, token, "x.png", []byte("<html><script>alert(1)</script></html>")), http.StatusUnsupportedMediaType)
	expect(t, upload(t, e, token, "x.svg", []byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`)), http.StatusUnsupportedMediaType)
	expect(t, upload(t, e, token, "big.png", append(pngHeader, make([]byte, 3<<20)...)), http.StatusRequestEntityTooLarge)

	expect(t, e.do(t, http.MethodGet, "/uploads/..%2f..%2fetc%2fpasswd", nil, ""), http.StatusNotFound)
	expect(t, e.do(t, http.MethodGet, "/uploads/inesistente.png", nil, ""), http.StatusNotFound)
}

// --- Import GitHub ---

func TestGitHubImport(t *testing.T) {
	gh := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/users/ghost/repos" {
			http.NotFound(w, r)
			return
		}
		if r.URL.Path != "/users/gigliofr/repos" {
			t.Errorf("path inatteso %s", r.URL.Path)
		}
		_ = json.NewEncoder(w).Encode([]githubimport.Repo{
			{Name: "mana-wise", Description: "Analizzatore di mazzi", HTMLURL: "https://github.com/gigliofr/mana-wise", Language: "Go", Topics: []string{"mtg", "go"}, Homepage: "https://manawise.example"},
			{Name: "quota-zero", HTMLURL: "https://github.com/gigliofr/quota-zero", Language: "Go"},
			{Name: "fork-di-altro", HTMLURL: "https://github.com/gigliofr/fork-di-altro", Fork: true},
			{Name: "vecchio", HTMLURL: "https://github.com/gigliofr/vecchio", Archived: true},
			{Name: "Rinominato", HTMLURL: "https://github.com/gigliofr/devfolio-core"},
		})
	}))
	defer gh.Close()

	e := newTestEnv(t, func(c *Config) {
		c.GitHub = &githubimport.Client{BaseURL: gh.URL, HTTP: gh.Client()}
		c.GitHubUser = "gigliofr"
	})
	token, _ := e.login(t)
	// Un progetto esistente con lo stesso URL GitHub non va duplicato.
	p, _ := e.repo.GetProject("devfolio-core")
	p.GitHubURL = "https://github.com/gigliofr/devfolio-core"
	_, _ = e.repo.UpdateProject("devfolio-core", p)

	w := e.do(t, http.MethodPost, "/api/v1/admin/import/github", nil, token)
	expect(t, w, http.StatusOK)
	var res githubImportResponse
	decodeBody(t, w, &res)
	if strings.Join(res.Created, ",") != "mana-wise,quota-zero" || res.Skipped != 3 {
		t.Fatalf("import = %+v", res)
	}
	mw, _ := e.repo.GetProject("mana-wise")
	if mw.Status != "draft" || mw.Source != "github" || mw.LiveURL != "https://manawise.example" || strings.Join(mw.Technologies, ",") != "Go,mtg" {
		t.Errorf("progetto importato = %+v", mw)
	}

	decodeBody(t, e.do(t, http.MethodPost, "/api/v1/admin/import/github", nil, token), &res)
	if len(res.Created) != 0 {
		t.Errorf("secondo import ha creato %v", res.Created)
	}
	expect(t, e.do(t, http.MethodPost, "/api/v1/admin/import/github", githubImportRequest{Username: "ghost"}, token), http.StatusNotFound)
	expect(t, e.do(t, http.MethodPost, "/api/v1/admin/import/github", githubImportRequest{Username: "../etc"}, token), http.StatusBadRequest)
}
