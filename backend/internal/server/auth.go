package server

import (
	"context"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"github.com/gigliofr/gokit/authx"
	"github.com/gigliofr/gokit/httpx"
)

type ctxKey struct{}

// requireAdmin accetta solo un access token valido nell'header Authorization.
// Non esiste più l'accesso "aperto" quando le credenziali non sono configurate.
func (s *Server) requireAdmin(next http.HandlerFunc) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		claims, ok := s.adminClaims(r)
		if !ok {
			httpx.Error(w, http.StatusUnauthorized, "autenticazione richiesta")
			return
		}
		next(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, claims)))
	})
}

func (s *Server) adminClaims(r *http.Request) (*Claims, bool) {
	token := httpx.BearerToken(r)
	if token == "" {
		return nil, false
	}
	claims, err := s.tokens.Verify(token, authx.Access)
	return claims, err == nil
}

// isAdmin dice se la richiesta porta un token admin valido (per le GET che
// mostrano anche le bozze agli amministratori).
func (s *Server) isAdmin(r *http.Request) bool {
	_, ok := s.adminClaims(r)
	return ok
}

type loginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type tokenResponse struct {
	Token     string `json:"token"`
	ExpiresIn int    `json:"expiresIn"`
}

func (s *Server) handleAdminLogin(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if !decode(w, r, &req) {
		return
	}
	user := strings.TrimSpace(req.Username)
	if ok, wait := s.lockout.Allowed(user); !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(wait.Seconds())+1))
		httpx.Error(w, http.StatusTooManyRequests, "troppi tentativi, riprova più tardi")
		return
	}
	if s.cfg.AdminUser == "" || s.cfg.AdminPasswordHash == "" {
		httpx.Error(w, http.StatusUnauthorized, "accesso con password non configurato")
		return
	}
	// Il confronto della password avviene sempre, anche con utente errato,
	// per non rivelare dai tempi di risposta se l'utente esiste.
	passOK := authx.CheckPassword(s.cfg.AdminPasswordHash, req.Password)
	if !passOK || !strings.EqualFold(user, s.cfg.AdminUser) {
		s.lockout.Fail(user)
		httpx.Error(w, http.StatusUnauthorized, "credenziali non valide")
		return
	}
	s.lockout.Reset(user)
	s.issueSession(w, http.StatusOK, s.cfg.AdminUser, s.cfg.AdminUser, "password")
}

// issueSession restituisce l'access token nel JSON e mette il refresh token
// in un cookie HttpOnly (non leggibile da JavaScript).
func (s *Server) issueSession(w http.ResponseWriter, status int, subject, name, method string) {
	access, refresh, err := s.tokens.IssuePair(func() *Claims {
		c := &Claims{Name: name, Method: method}
		c.Subject = subject
		return c
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "errore interno")
		return
	}
	s.refresh.Set(w, refresh, s.tokens.RefreshTTL())
	w.Header().Set("Cache-Control", "no-store")
	if status == 0 {
		return
	}
	httpx.JSON(w, status, tokenResponse{Token: access, ExpiresIn: int(s.tokens.AccessTTL().Seconds())})
}

func (s *Server) handleAdminRefresh(w http.ResponseWriter, r *http.Request) {
	claims, err := s.tokens.Verify(s.refresh.Get(r), authx.Refresh)
	if err != nil {
		s.refresh.Clear(w)
		httpx.Error(w, http.StatusUnauthorized, "sessione scaduta")
		return
	}
	// Una sessione OAuth resta valida solo se l'email è ancora autorizzata.
	if claims.Method != "password" && !s.emailAllowed(claims.Subject) {
		s.refresh.Clear(w)
		httpx.Error(w, http.StatusUnauthorized, "accesso revocato")
		return
	}
	s.issueSession(w, http.StatusOK, claims.Subject, claims.Name, claims.Method)
}

func (s *Server) handleAdminLogout(w http.ResponseWriter, _ *http.Request) {
	s.refresh.Clear(w)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleAdminMe(w http.ResponseWriter, r *http.Request) {
	c := r.Context().Value(ctxKey{}).(*Claims)
	httpx.JSON(w, http.StatusOK, map[string]string{"subject": c.Subject, "name": c.Name, "method": c.Method})
}

// handleAdminProviders elenca i metodi di accesso disponibili per la pagina di login.
func (s *Server) handleAdminProviders(w http.ResponseWriter, _ *http.Request) {
	names := []string{}
	if s.flow != nil {
		names = s.flow.Names()
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"password":  s.cfg.AdminUser != "" && s.cfg.AdminPasswordHash != "",
		"providers": names,
	})
}

func (s *Server) handleOAuthStart(w http.ResponseWriter, r *http.Request) {
	if s.flow == nil {
		httpx.Error(w, http.StatusNotFound, "accesso esterno non configurato")
		return
	}
	if err := s.flow.Start(w, r, r.PathValue("provider")); err != nil {
		httpx.Error(w, http.StatusNotFound, "provider sconosciuto")
	}
}

func (s *Server) handleOAuthCallback(w http.ResponseWriter, r *http.Request) {
	back := strings.TrimRight(s.cfg.PublicURL, "/") + "/admin"
	if s.flow == nil {
		http.Redirect(w, r, back+"?error=oauth", http.StatusFound)
		return
	}
	provider := r.PathValue("provider")
	u, err := s.flow.Finish(w, r, provider)
	if err != nil {
		s.log.Warn("login esterno fallito", "provider", provider, "err", err)
		http.Redirect(w, r, back+"?error=oauth", http.StatusFound)
		return
	}
	email := strings.ToLower(strings.TrimSpace(u.Email))
	if !u.EmailVerified || !s.emailAllowed(email) {
		s.log.Warn("login esterno non autorizzato", "provider", provider, "email", email)
		http.Redirect(w, r, back+"?error=forbidden", http.StatusFound)
		return
	}
	s.issueSession(w, 0, email, u.Name, provider)
	http.Redirect(w, r, back, http.StatusFound)
}

func (s *Server) emailAllowed(email string) bool {
	email = strings.ToLower(strings.TrimSpace(email))
	return email != "" && slices.ContainsFunc(s.cfg.AdminEmails, func(e string) bool {
		return strings.EqualFold(strings.TrimSpace(e), email)
	})
}
