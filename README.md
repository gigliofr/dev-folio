# DevFolio

Portfolio per sviluppatori **white-label**: ogni installazione è un sito personale con brand, tema,
testi e lingue modificabili dal pannello admin, senza toccare il codice.

- **Frontend**: Next.js 14 (App Router, TypeScript, Tailwind) — stile della base comune dei progetti
  (Inter, palette neutra in stile Apple HIG, token `--tone-*`, chiaro/scuro).
- **API**: Go su [gokit](https://github.com/gigliofr/gokit) (`envx`, `mongox`, `httpx`, `mw`, `authx`,
  `authx/session`, `authx/lockout`, `logx`, `mailx`, `notifyx`, `oauthx`, `storagex`).
- **Dati**: MongoDB (in sviluppo basta lo store in memoria).

## Funzioni

| Area | Cosa fa |
|------|---------|
| White-label | Nome, slogan, logo, proprietario (bio, foto, CV), colore accento, font, arrotondamenti, modalità chiara/scura, link social, sezioni visibili, lingue. Salvati su Mongo; i valori iniziali arrivano da `SITE_*`/`OWNER_*`. |
| Lingue | Italiano e inglese: interfaccia tradotta, contenuti tradotti dall'admin (campi vuoti = lingua predefinita), selettore nell'header. |
| Admin | Login con utente/password (bcrypt, blocco dopo 5 tentativi) o con Google/GitHub limitato a `ADMIN_EMAILS`. Access token in memoria, refresh in cookie HttpOnly. |
| Contenuti | Progetti (bozza/pubblicato/archiviato, in evidenza, traduzioni), articoli (sezioni, elenchi, traduzioni), numeri e competenze. |
| Import GitHub | Crea bozze dai repository pubblici (descrizione, linguaggio, topic, sito, anno); rilanciarlo non crea doppioni. |
| Upload | Immagini (jpg, png, webp, gif) e CV in PDF, riconosciuti dal contenuto e non dal nome. |
| Contatti | Form con honeypot e limiti per IP e per email; notifica via email (Resend o SMTP) e Telegram. |
| Operatività | Log JSON con dati personali oscurati (`logx`), avvisi Telegram su avvio/arresto/panic/Mongo giù (`notifyx.Ops`), arresto ordinato. |

## Sviluppo

```bash
npm install
cd backend && go run ./cmd/devfolio-api     # API su :8080 (admin / admin-dev-password, store in memoria)
DEVFOLIO_API_URL=http://localhost:8080 npm run dev   # sito su :3000, admin su /admin
```

Test:

```bash
cd backend && go test -race ./...
npm run typecheck && npm run lint && npm run build
npm run test:e2e        # PW_CHANNEL=chrome per usare il Chrome di sistema
```

## Architettura

```
browser ──► Next.js (web) ──► API Go (api) ──► MongoDB Atlas
              │  /api/v1/* e /uploads/* inoltrati (stessa origine: niente CORS, cookie di refresh SameSite=Strict)
              └─ pagine renderizzate sul server con ?lang=it|en, cache 30 s invalidata dall'admin a ogni salvataggio
```

Il browser non parla mai direttamente con l'API: `DEVFOLIO_API_URL` è un indirizzo interno.

## Deploy

Vedi [DEPLOYMENT.md](DEPLOYMENT.md) (Coolify con `docker-compose.yml`). Tutte le variabili sono
documentate in [.env.example](.env.example); i vecchi nomi `DEVFOLIO_*` sono ancora accettati.
