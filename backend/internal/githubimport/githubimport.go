// Package githubimport legge i repository pubblici di un utente GitHub e li
// trasforma in bozze di progetto per il portfolio.
package githubimport

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"devfolio/backend/internal/domain"
)

// ErrUserNotFound indica un utente GitHub inesistente.
var ErrUserNotFound = errors.New("utente GitHub non trovato")

var validUser = regexp.MustCompile(`^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$`)

// ValidUser controlla il formato di un nome utente GitHub.
func ValidUser(u string) bool { return validUser.MatchString(u) }

// Repo è il sottoinsieme dei campi dell'API GitHub che serve al portfolio.
type Repo struct {
	Name        string    `json:"name"`
	Description string    `json:"description"`
	HTMLURL     string    `json:"html_url"`
	Homepage    string    `json:"homepage"`
	Language    string    `json:"language"`
	Topics      []string  `json:"topics"`
	Fork        bool      `json:"fork"`
	Archived    bool      `json:"archived"`
	Private     bool      `json:"private"`
	Stars       int       `json:"stargazers_count"`
	CreatedAt   time.Time `json:"created_at"`
	PushedAt    time.Time `json:"pushed_at"`
}

// Client interroga l'API REST di GitHub. Token è facoltativo (alza il limite
// di richieste da 60 a 5000 l'ora).
type Client struct {
	BaseURL string
	Token   string
	HTTP    *http.Client
}

func New(token string) *Client {
	return &Client{BaseURL: "https://api.github.com", Token: token, HTTP: &http.Client{Timeout: 15 * time.Second}}
}

// Repos restituisce i repository pubblici di cui user è proprietario
// (al massimo 300, dal più recente).
func (c *Client) Repos(ctx context.Context, user string) ([]Repo, error) {
	if !ValidUser(user) {
		return nil, ErrUserNotFound
	}
	var all []Repo
	for page := 1; page <= 3; page++ {
		u := fmt.Sprintf("%s/users/%s/repos?type=owner&sort=pushed&per_page=100&page=%d",
			strings.TrimRight(c.BaseURL, "/"), url.PathEscape(user), page)
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Accept", "application/vnd.github+json")
		req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
		if c.Token != "" {
			req.Header.Set("Authorization", "Bearer "+c.Token)
		}
		resp, err := c.HTTP.Do(req)
		if err != nil {
			return nil, err
		}
		var batch []Repo
		switch {
		case resp.StatusCode == http.StatusNotFound:
			resp.Body.Close()
			return nil, ErrUserNotFound
		case resp.StatusCode != http.StatusOK:
			resp.Body.Close()
			return nil, fmt.Errorf("GitHub ha risposto %d", resp.StatusCode)
		}
		err = json.NewDecoder(resp.Body).Decode(&batch)
		resp.Body.Close()
		if err != nil {
			return nil, err
		}
		all = append(all, batch...)
		if len(batch) < 100 {
			break
		}
	}
	return all, nil
}

// Eligible dice se un repository va proposto come progetto.
func (r Repo) Eligible(includeForks bool) bool {
	return !r.Private && !r.Archived && (includeForks || !r.Fork)
}

// ToProject crea una bozza di progetto dal repository.
func (r Repo) ToProject() domain.Project {
	tech := []string{}
	seen := map[string]bool{}
	add := func(t string) {
		t = strings.TrimSpace(t)
		if t != "" && !seen[strings.ToLower(t)] {
			seen[strings.ToLower(t)] = true
			tech = append(tech, t)
		}
	}
	add(r.Language)
	for _, t := range r.Topics {
		add(t)
	}
	title := strings.NewReplacer("-", " ", "_", " ").Replace(r.Name)
	if title != "" {
		title = strings.ToUpper(title[:1]) + title[1:]
	}
	desc := strings.TrimSpace(r.Description)
	p := domain.Project{
		Title:            title,
		Slug:             strings.ToLower(r.Name),
		DescriptionShort: desc,
		DescriptionLong:  desc,
		Technologies:     tech,
		Status:           "draft",
		GitHubURL:        r.HTMLURL,
		Source:           "github",
	}
	if !r.CreatedAt.IsZero() {
		p.Year = r.CreatedAt.Format("2006")
	}
	if domain.SafeURL(r.Homepage) && strings.HasPrefix(r.Homepage, "http") {
		p.LiveURL = r.Homepage
	}
	return p
}
