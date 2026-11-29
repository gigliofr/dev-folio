# Deploy su Coolify

dev-folio sono due container definiti in `docker-compose.yml`:

| Servizio | Dockerfile | Porta | Note |
|----------|------------|-------|------|
| `web` | `Dockerfile` (Next.js standalone) | 3000 | l'unico da esporre sul dominio |
| `api` | `backend/Dockerfile` (Go) | 8080 | raggiunto da `web` come `http://api:8080`; volume `uploads` per immagini e CV |

1. In Coolify: **New resource → Docker Compose** dal repository GitHub, ramo principale.
2. Assegna il dominio al servizio `web` (porta 3000).
3. Imposta le variabili (vedi `.env.example`). Minimo per la produzione:
   - `PUBLIC_URL` — es. `https://francescogiglio.it`
   - `MONGODB_URI` — cluster Atlas gratuito, database `devfolio`
   - `JWT_SECRET` — almeno 32 caratteri casuali (`openssl rand -base64 48`)
   - `ADMIN_USER` + `ADMIN_PASSWORD`, oppure `ADMIN_EMAILS` con `GOOGLE_*`/`GITHUB_*`
4. Facoltative: `GITHUB_USER` (import), `RESEND_API_KEY` o `SMTP_*` e `CONTACT_TO` (email dei contatti),
   `TELEGRAM_*` (notifiche contatti), `OPS_TELEGRAM_*` (avvisi operativi, stessa chat di Uptime Kuma).
5. Per il sito servito sullo stesso dominio impostare anche `SITE_URL` sul servizio `web`
   (sitemap e metadati).

## Login con Google o GitHub

Registra come URL di callback `<PUBLIC_URL>/api/v1/admin/oauth/callback/google` (o `/github`).
Accedono solo le email elencate in `ADMIN_EMAILS` e verificate dal provider.

## Nuovo cliente white-label

Un'installazione per cliente: stesso repository, nuova risorsa Coolify, database Mongo dedicato.
`SITE_NAME`, `OWNER_*`, `SITE_ACCENT` e `DEFAULT_LOCALE` preparano il primo avvio; poi il cliente
personalizza tutto da `/admin` (le modifiche non vengono mai sovrascritte ai riavvii).

## Controlli

- `GET /api/health` (web) e `GET /health` (api) per Uptime Kuma.
- Healthcheck già definiti nei Dockerfile.
- In produzione l'API non parte senza `MONGODB_URI`, `JWT_SECRET` valido e credenziali admin.
