package domain

import (
	"errors"
	"fmt"
	"net/url"
	"regexp"
	"slices"
	"strings"
)

// ErrInvalid è la causa comune degli errori di validazione: i messaggi sono
// pensati per essere mostrati all'amministratore.
var ErrInvalid = errors.New("dati non validi")

func invalid(format string, args ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalid, fmt.Sprintf(format, args...))
}

// Valori ammessi dal tema. I font sono quelli caricati dal frontend con next/font:
// un font fuori lista non verrebbe caricato.
var (
	Fonts           = []string{"Inter", "Manrope", "IBM Plex Sans", "Source Serif 4", "Fraunces", "JetBrains Mono"}
	Radii           = []string{"sm", "md", "lg"}
	Modes           = []string{"system", "light", "dark"}
	Sections        = []string{"about", "projects", "blog", "contact"}
	ProjectStatuses = []string{"draft", "published", "archived"}
	SupportedLangs  = []string{"it", "en"}
)

var (
	hexColor = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	langCode = regexp.MustCompile(`^[a-z]{2}$`)
)

// DefaultTheme è la base comune dei progetti (Inter, palette neutra, accento blu).
func DefaultTheme() Theme {
	return Theme{Accent: "#0063c7", FontSans: "Inter", FontDisplay: "Inter", Radius: "md", DefaultMode: "system"}
}

// Normalize completa i campi mancanti con i default e valida il resto.
func (s *Site) Normalize() error {
	s.Name = strings.TrimSpace(s.Name)
	if s.Name == "" {
		return invalid("il nome del sito è obbligatorio")
	}
	def := DefaultTheme()
	if s.Theme.Accent == "" {
		s.Theme.Accent = s.Accent
	}
	if s.Theme.Accent == "" {
		s.Theme.Accent = def.Accent
	}
	if !hexColor.MatchString(s.Theme.Accent) {
		return invalid("colore accento non valido (formato #rrggbb)")
	}
	s.Theme.Accent = strings.ToLower(s.Theme.Accent)
	s.Accent = s.Theme.Accent
	for _, f := range []*string{&s.Theme.FontSans, &s.Theme.FontDisplay} {
		if *f == "" {
			*f = def.FontSans
		}
		if !slices.Contains(Fonts, *f) {
			return invalid("font non disponibile: %s", *f)
		}
	}
	if s.Theme.Radius == "" {
		s.Theme.Radius = def.Radius
	}
	if !slices.Contains(Radii, s.Theme.Radius) {
		return invalid("arrotondamento non valido: %s", s.Theme.Radius)
	}
	if s.Theme.DefaultMode == "" {
		s.Theme.DefaultMode = def.DefaultMode
	}
	if !slices.Contains(Modes, s.Theme.DefaultMode) {
		return invalid("modalità colore non valida: %s", s.Theme.DefaultMode)
	}

	for _, u := range []struct{ name, v string }{
		{"logo", s.LogoURL}, {"CV", s.CVURL}, {"avatar", s.Owner.AvatarURL},
	} {
		if !SafeURL(u.v) {
			return invalid("URL %s non valido", u.name)
		}
	}
	if s.Owner.Email != "" && !strings.Contains(s.Owner.Email, "@") {
		return invalid("email del proprietario non valida")
	}
	if s.Social == nil {
		s.Social = []SocialLink{}
	}
	for i := range s.Social {
		l := &s.Social[i]
		l.Kind, l.Label, l.URL = strings.ToLower(strings.TrimSpace(l.Kind)), strings.TrimSpace(l.Label), strings.TrimSpace(l.URL)
		if l.URL == "" || !(SafeURL(l.URL) || strings.HasPrefix(l.URL, "mailto:")) {
			return invalid("link social non valido: %q", l.URL)
		}
	}
	hidden := []string{}
	for _, h := range s.HiddenSections {
		if !slices.Contains(Sections, h) {
			return invalid("sezione sconosciuta: %s", h)
		}
		if !slices.Contains(hidden, h) {
			hidden = append(hidden, h)
		}
	}
	s.HiddenSections = hidden

	if len(s.Locales.Enabled) == 0 {
		s.Locales.Enabled = append([]string(nil), SupportedLangs...)
	}
	for _, l := range s.Locales.Enabled {
		if !slices.Contains(SupportedLangs, l) {
			return invalid("lingua non supportata: %s", l)
		}
	}
	if s.Locales.Default == "" {
		s.Locales.Default = s.Locales.Enabled[0]
	}
	if !slices.Contains(s.Locales.Enabled, s.Locales.Default) {
		return invalid("la lingua predefinita deve essere tra quelle abilitate")
	}
	for lang, t := range s.Translations {
		if !langCode.MatchString(lang) {
			return invalid("codice lingua non valido: %s", lang)
		}
		if !SafeURL(t.CVURL) {
			return invalid("URL CV (%s) non valido", lang)
		}
	}
	return nil
}

// Validate controlla un progetto prima del salvataggio.
func (p *Project) Validate() error {
	p.Title = strings.TrimSpace(p.Title)
	if p.Title == "" {
		return invalid("il titolo è obbligatorio")
	}
	if p.Status == "" {
		p.Status = "draft"
	}
	if !slices.Contains(ProjectStatuses, p.Status) {
		return invalid("stato non valido: %s", p.Status)
	}
	for _, u := range []string{p.Image, p.LiveURL, p.GitHubURL} {
		if !SafeURL(u) {
			return invalid("URL non valido: %q", u)
		}
	}
	if p.Technologies == nil {
		p.Technologies = []string{}
	}
	return validLangs(p.Translations)
}

// Validate controlla un articolo prima del salvataggio.
func (p *Post) Validate() error {
	p.Title = strings.TrimSpace(p.Title)
	if p.Title == "" {
		return invalid("il titolo è obbligatorio")
	}
	if p.Tags == nil {
		p.Tags = []string{}
	}
	return validLangs(p.Translations)
}

func validLangs[T any](m map[string]T) error {
	for lang := range m {
		if !langCode.MatchString(lang) {
			return invalid("codice lingua non valido: %s", lang)
		}
	}
	return nil
}

// SafeURL accetta stringhe vuote, URL http/https assoluti e percorsi locali
// ("/uploads/..."): esclude javascript:, data: e simili.
func SafeURL(raw string) bool {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return true
	}
	if strings.HasPrefix(raw, "/") && !strings.HasPrefix(raw, "//") {
		return !strings.ContainsAny(raw, "\\\r\n")
	}
	u, err := url.Parse(raw)
	return err == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Host != ""
}

// Localized restituisce il sito con i testi nella lingua richiesta
// (fallback sui testi base) e senza la mappa delle traduzioni.
func (s Site) Localized(lang string) Site {
	if t, ok := s.Translations[lang]; ok {
		s.Tagline = pick(t.Tagline, s.Tagline)
		s.Description = pick(t.Description, s.Description)
		s.Owner.Role = pick(t.Role, s.Owner.Role)
		s.Owner.Bio = pick(t.Bio, s.Owner.Bio)
		s.CVURL = pick(t.CVURL, s.CVURL)
	}
	if lang != "" {
		s.Translations = nil
	}
	return s
}

// Localized restituisce il progetto nella lingua richiesta.
func (p Project) Localized(lang string) Project {
	if t, ok := p.Translations[lang]; ok {
		p.Title = pick(t.Title, p.Title)
		p.DescriptionShort = pick(t.DescriptionShort, p.DescriptionShort)
		p.DescriptionLong = pick(t.DescriptionLong, p.DescriptionLong)
	}
	if lang != "" {
		p.Translations = nil
	}
	return p
}

// Localized restituisce l'articolo nella lingua richiesta.
func (p Post) Localized(lang string) Post {
	if t, ok := p.Translations[lang]; ok {
		p.Title = pick(t.Title, p.Title)
		p.Excerpt = pick(t.Excerpt, p.Excerpt)
		p.Category = pick(t.Category, p.Category)
		p.ReadTime = pick(t.ReadTime, p.ReadTime)
		if len(t.Sections) > 0 {
			p.Sections = t.Sections
		}
	}
	if lang != "" {
		p.Translations = nil
	}
	return p
}

func pick(v, fallback string) string {
	if strings.TrimSpace(v) != "" {
		return v
	}
	return fallback
}
