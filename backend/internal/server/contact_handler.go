package server

import (
	"errors"
	"net/http"

	"github.com/gigliofr/gokit/httpx"
)

func (s *Server) handleContact(w http.ResponseWriter, r *http.Request) {
	var req ContactRequest
	if !decode(w, r, &req) {
		return
	}
	if req.Website != "" {
		// Honeypot compilato: si risponde come se fosse andato tutto bene.
		httpx.JSON(w, http.StatusCreated, map[string]string{"message": "submission received"})
		return
	}
	submission, err := s.contacts.Submit(req)
	switch {
	case errors.Is(err, ErrContactInvalid):
		httpx.ErrorCode(w, http.StatusBadRequest, "invalid", "nome, email valida e messaggio sono obbligatori")
	case errors.Is(err, ErrContactRateLimit):
		httpx.ErrorCode(w, http.StatusTooManyRequests, "rate_limited", "troppi messaggi da questa email, riprova più tardi")
	case err != nil:
		s.log.Error("salvataggio contatto fallito", "err", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "store", "impossibile salvare il messaggio")
	default:
		httpx.JSON(w, http.StatusCreated, map[string]string{"message": "submission received", "name": submission.Name})
	}
}

func (s *Server) handleListContacts(w http.ResponseWriter, _ *http.Request) {
	submissions := s.contacts.List()
	w.Header().Set("Cache-Control", "private, no-store")
	httpx.JSON(w, http.StatusOK, map[string]any{"submissions": submissions, "count": len(submissions)})
}
