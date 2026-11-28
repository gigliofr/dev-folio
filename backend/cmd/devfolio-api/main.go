package main

import (
	"context"
	"log"
	"log/slog"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"devfolio/backend/internal/data"
	"devfolio/backend/internal/domain"
	"devfolio/backend/internal/githubimport"
	"devfolio/backend/internal/server"
	"devfolio/backend/internal/store"

	"github.com/gigliofr/gokit/authx"
	"github.com/gigliofr/gokit/envx"
	"github.com/gigliofr/gokit/httpx"
	"github.com/gigliofr/gokit/logx"
	"github.com/gigliofr/gokit/mailx"
	"github.com/gigliofr/gokit/mongox"
	"github.com/gigliofr/gokit/notifyx"
	"github.com/gigliofr/gokit/oauthx"
	"github.com/gigliofr/gokit/storagex"
)

const app = "dev-folio"

// legacyEnv mappa i vecchi nomi DEVFOLIO_* sui nomi standard dei progetti,
// così le installazioni esistenti continuano a funzionare senza modifiche.
var legacyEnv = map[string]string{
	"MONGODB_URI":          "DEVFOLIO_MONGO_URI",
	"MONGODB_DB_NAME":      "DEVFOLIO_MONGO_DB",
	"JWT_SECRET":           "DEVFOLIO_JWT_SECRET",
	"ADMIN_USER":           "DEVFOLIO_ADMIN_USER",
	"ADMIN_PASSWORD":       "DEVFOLIO_ADMIN_PASS",
	"CORS_ALLOWED_ORIGINS": "DEVFOLIO_ALLOWED_ORIGINS",
	"CONTACT_TO":           "DEVFOLIO_CONTACT_TO",
	"SMTP_HOST":            "DEVFOLIO_SMTP_HOST",
	"SMTP_PORT":            "DEVFOLIO_SMTP_PORT",
	"SMTP_USER":            "DEVFOLIO_SMTP_USER",
	"SMTP_PASSWORD":        "DEVFOLIO_SMTP_PASS",
	"MAIL_FROM":            "DEVFOLIO_SMTP_FROM",
}

func main() {
	if err := envx.LoadDotEnv(".env"); err != nil {
		log.Printf("lettura .env: %v", err)
	}
	for std, old := range legacyEnv {
		if os.Getenv(std) == "" && os.Getenv(old) != "" {
			_ = os.Setenv(std, os.Getenv(old))
		}
	}

	logger := logx.Setup(app)
	env := strings.ToLower(envx.String("ENVIRONMENT", "development"))
	prod := env == "production"
	ops := notifyx.OpsFromEnv(app)
	fatal := func(msg string, err error) {
		ops.Error("startup", msg, err)
		ops.Flush()
		logger.Error(msg, "err", err)
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// --- Segreti e credenziali admin ---
	jwtSecret := envx.String("JWT_SECRET", "")
	if len(jwtSecret) < authx.MinSecretLength {
		if prod {
			fatal("JWT_SECRET è obbligatorio in produzione (minimo 32 caratteri)", nil)
		}
		jwtSecret = "dev-folio-local-dev-secret-change-me-0123456789"
		logger.Warn("JWT_SECRET non impostato: uso una chiave di sviluppo")
	}
	adminUser := envx.String("ADMIN_USER", "")
	adminHash := envx.String("ADMIN_PASSWORD_HASH", "")
	if pw := envx.String("ADMIN_PASSWORD", ""); adminHash == "" && pw != "" {
		h, err := authx.HashPassword(pw)
		if err != nil {
			fatal("ADMIN_PASSWORD non valida", err)
		}
		adminHash = h
	}
	adminEmails := envx.List("ADMIN_EMAILS", nil)
	if !prod && adminUser == "" && len(adminEmails) == 0 {
		adminUser = "admin"
		adminHash, _ = authx.HashPassword("admin-dev-password")
		logger.Warn("credenziali admin non impostate: in sviluppo uso admin / admin-dev-password")
	}
	if prod && (adminUser == "" || adminHash == "") && len(adminEmails) == 0 {
		fatal("imposta ADMIN_USER e ADMIN_PASSWORD, oppure ADMIN_EMAILS con un provider OAuth", nil)
	}

	publicURL := strings.TrimRight(envx.First("PUBLIC_URL", "APP_BASE_URL"), "/")
	if publicURL == "" {
		publicURL = "http://localhost:3000"
	}
	providers, err := oauthx.ProvidersFromEnv(ctx, publicURL+"/api/v1/admin/oauth/callback")
	if err != nil {
		logger.Error("configurazione OAuth incompleta", "err", err)
	}
	if len(providers) > 0 && len(adminEmails) == 0 {
		logger.Warn("provider OAuth configurati ma ADMIN_EMAILS è vuota: nessuno potrà accedere con essi")
	}

	// --- Dati ---
	seed := data.Seed()
	applySiteEnv(&seed.Site)
	repo, closeStore := openStore(ctx, logger, ops, seed, prod, fatal)
	defer closeStore()

	files, err := storagex.NewLocal(envx.String("UPLOAD_DIR", "./data/uploads"), storagex.Policy{
		AllowedExt: []string{".jpg", ".png", ".webp", ".gif", ".pdf"},
		MaxBytes:   envx.Int64("MAX_UPLOAD_MB", 10) << 20,
	})
	if err != nil {
		fatal("cartella upload non utilizzabile", err)
	}

	mailer, why := mailx.FromEnv(mailx.Options{SubjectPrefix: "[" + seed.Site.Name + "] "})
	logger.Info(why)
	var notifier notifyx.Notifier = notifyx.Noop{}
	if tg := notifyx.TelegramFromEnv(""); tg != nil {
		notifier = tg
	}

	api, err := server.New(repo, server.Config{
		Production:        prod,
		JWTSecret:         jwtSecret,
		AdminUser:         adminUser,
		AdminPasswordHash: adminHash,
		AdminEmails:       adminEmails,
		OAuth:             providers,
		AllowedOrigins:    envx.List("CORS_ALLOWED_ORIGINS", nil),
		PublicURL:         publicURL,
		Files:             files,
		MaxUploadMB:       envx.Int64("MAX_UPLOAD_MB", 10),
		GitHub:            githubimport.New(envx.String("GITHUB_TOKEN", "")),
		GitHubUser:        envx.String("GITHUB_USER", ""),
		ContactTo:         envx.First("CONTACT_TO", "OWNER_EMAIL"),
		Mailer:            mailer,
		Notifier:          notifier,
		Ops:               ops,
		Logger:            logger,
	})
	if err != nil {
		fatal("avvio API fallito", err)
	}

	srv := httpx.NewServer(":"+envx.String("PORT", "8080"), api)
	logger.Info("devfolio-api in ascolto", "addr", srv.Addr, "env", env)
	ops.Started(envx.String("APP_VERSION", ""))
	if err := httpx.Run(ctx, srv, 10*time.Second); err != nil {
		ops.Error("server", "server HTTP arrestato per errore", err)
		ops.Flush()
		logger.Error("server HTTP arrestato", "err", err)
		return
	}
	ops.Stopping("arresto richiesto")
	logger.Info("arresto completato")
}

// openStore usa MongoDB se configurato; in sviluppo ricade sullo store in memoria.
func openStore(ctx context.Context, logger *slog.Logger, ops *notifyx.Ops, seed domain.Data, prod bool, fatal func(string, error)) (store.Repository, func()) {
	uri := envx.First("MONGODB_URI", "MONGO_URL", "MONGODB_URL", "DATABASE_URL")
	if uri == "" {
		if prod {
			fatal("MONGODB_URI è obbligatorio in produzione", nil)
		}
		logger.Warn("MONGODB_URI non impostato: store in memoria (i dati si perdono al riavvio)")
		return store.New(seed), func() {}
	}
	client, err := mongox.Connect(ctx, uri, mongox.WithAppName(app))
	if err == nil {
		var ms *store.MongoStore
		ms, err = store.NewMongo(ctx, client, envx.String("MONGODB_DB_NAME", "devfolio"), seed)
		if err == nil {
			ops.Watch(ctx, "MongoDB", time.Minute, ms.Ping)
			logger.Info("connesso a MongoDB")
			return ms, func() { mongox.Disconnect(client, 5*time.Second) }
		}
		mongox.Disconnect(client, 5*time.Second)
	}
	if prod {
		fatal("MongoDB non raggiungibile", err)
	}
	logger.Warn("MongoDB non raggiungibile: store in memoria", "err", err)
	return store.New(seed), func() {}
}

// applySiteEnv personalizza il seed white-label al primo avvio: dopo, i dati
// si modificano dal pannello admin.
func applySiteEnv(s *domain.Site) {
	set := func(dst *string, key string) {
		if v := envx.String(key, ""); v != "" {
			*dst = v
		}
	}
	set(&s.Name, "SITE_NAME")
	set(&s.Tagline, "SITE_TAGLINE")
	set(&s.Description, "SITE_DESCRIPTION")
	set(&s.Theme.Accent, "SITE_ACCENT")
	set(&s.Owner.Name, "OWNER_NAME")
	set(&s.Owner.Role, "OWNER_ROLE")
	set(&s.Owner.Email, "OWNER_EMAIL")
	set(&s.Owner.Location, "OWNER_LOCATION")
	set(&s.Locales.Default, "DEFAULT_LOCALE")
	if gh := envx.String("GITHUB_USER", ""); gh != "" {
		s.Social = []domain.SocialLink{{Kind: "github", Label: "GitHub", URL: "https://github.com/" + gh}}
	}
	if err := s.Normalize(); err != nil {
		log.Printf("valori SITE_* non validi, uso i default: %v", err)
		*s = data.Seed().Site
	}
}
