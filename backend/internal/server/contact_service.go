package server

import (
	"context"
	"errors"
	"fmt"
	"html"
	"log/slog"
	"net/mail"
	"strings"
	"time"
	"unicode/utf8"

	"devfolio/backend/internal/domain"
	"devfolio/backend/internal/store"

	"github.com/gigliofr/gokit/mailx"
	"github.com/gigliofr/gokit/mw"
	"github.com/gigliofr/gokit/notifyx"
)

var (
	ErrContactInvalid   = errors.New("contact submission is invalid")
	ErrContactRateLimit = errors.New("contact submission rate limited")
	ErrContactStore     = errors.New("contact submission could not be saved")
)

// Limiti dei campi del form contatti.
const (
	maxContactName    = 120
	maxContactMessage = 5000
)

type ContactRequest struct {
	Name    string `json:"name"`
	Email   string `json:"email"`
	Message string `json:"message"`
	// Website è un campo trappola invisibile: se compilato è un bot.
	Website string `json:"website,omitempty"`
}

// ContactService salva i messaggi e avvisa il proprietario del sito.
// La notifica è asincrona: un provider email lento o giù non fa fallire
// l'invio del form, ma genera un avviso operativo.
type ContactService struct {
	repo     store.Repository
	perEmail *mw.Limiter
	mailer   mailx.Sender
	notifier notifyx.Notifier
	to       string
	ops      *notifyx.Ops
	log      *slog.Logger
	sync     bool
	siteName func() string
}

func NewContactService(repo store.Repository, cfg Config) *ContactService {
	return &ContactService{
		repo:     repo,
		perEmail: mw.NewLimiter(mw.RateLimitOptions{Requests: 5, Window: time.Hour}),
		mailer:   cfg.Mailer,
		notifier: cfg.Notifier,
		to:       cfg.ContactTo,
		ops:      cfg.Ops,
		log:      cfg.Logger,
		sync:     cfg.SyncNotify,
		siteName: func() string { return repo.Site().Name },
	}
}

func (s *ContactService) Submit(req ContactRequest) (domain.ContactSubmission, error) {
	name := strings.TrimSpace(req.Name)
	email := strings.TrimSpace(req.Email)
	message := strings.TrimSpace(req.Message)
	if name == "" || email == "" || message == "" ||
		utf8.RuneCountInString(name) > maxContactName || utf8.RuneCountInString(message) > maxContactMessage ||
		strings.ContainsAny(name, "\r\n") {
		return domain.ContactSubmission{}, ErrContactInvalid
	}
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email {
		return domain.ContactSubmission{}, ErrContactInvalid
	}
	if ok, _ := s.perEmail.Allow(strings.ToLower(email)); !ok {
		return domain.ContactSubmission{}, ErrContactRateLimit
	}

	submission := domain.ContactSubmission{Name: name, Email: email, Message: message, CreatedAt: time.Now().UTC()}
	if err := s.repo.SaveContactSubmission(submission); err != nil {
		return domain.ContactSubmission{}, fmt.Errorf("%w: %v", ErrContactStore, err)
	}
	if s.sync {
		s.notify(submission)
	} else {
		go s.notify(submission)
	}
	return submission, nil
}

func (s *ContactService) notify(c domain.ContactSubmission) {
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	site := s.siteName()

	text := fmt.Sprintf("✉️ Nuovo messaggio da %s\n%s <%s>\n\n%s", site, c.Name, c.Email, c.Message)
	if err := s.notifier.Notify(ctx, text); err != nil {
		s.log.Error("notifica contatto non inviata", "canale", "telegram", "err", err)
		s.ops.Error("contact-telegram", "notifica Telegram del form contatti non inviata", err)
	}
	if s.to == "" {
		return
	}
	body := fmt.Sprintf("<p><strong>%s</strong> &lt;%s&gt; ha scritto dal sito %s:</p><p>%s</p>",
		html.EscapeString(c.Name), html.EscapeString(c.Email), html.EscapeString(site),
		strings.ReplaceAll(html.EscapeString(c.Message), "\n", "<br>"))
	if err := s.mailer.Send(s.to, "Nuovo messaggio da "+c.Name, "", body); err != nil {
		s.log.Error("notifica contatto non inviata", "canale", "email", "err", err)
		s.ops.Error("contact-email", "email del form contatti non inviata", err)
	}
}

func (s *ContactService) List() []domain.ContactSubmission {
	return s.repo.ListContactSubmissions()
}
