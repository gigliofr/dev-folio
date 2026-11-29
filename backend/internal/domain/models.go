package domain

// Site raccoglie tutto ciò che rende un'installazione white-label:
// identità, proprietario, tema, link social, sezioni visibili e lingue.
// I valori iniziali arrivano dal seed e dalle variabili d'ambiente;
// poi si modificano dal pannello admin e restano su MongoDB.
type Site struct {
	Name        string `json:"name" bson:"name"`
	Tagline     string `json:"tagline" bson:"tagline"`
	Description string `json:"description" bson:"description"`
	// Accent è mantenuto per compatibilità: coincide con Theme.Accent.
	Accent  string `json:"accent" bson:"accent"`
	LogoURL string `json:"logoUrl,omitempty" bson:"logoUrl,omitempty"`
	CVURL   string `json:"cvUrl,omitempty" bson:"cvUrl,omitempty"`

	Owner          Owner               `json:"owner" bson:"owner"`
	Theme          Theme               `json:"theme" bson:"theme"`
	Social         []SocialLink        `json:"social" bson:"social"`
	HiddenSections []string            `json:"hiddenSections" bson:"hiddenSections"`
	Locales        Locales             `json:"locales" bson:"locales"`
	Translations   map[string]SiteText `json:"translations,omitempty" bson:"translations,omitempty"`
}

// Owner è la persona (o lo studio) a cui appartiene il portfolio.
type Owner struct {
	Name      string `json:"name" bson:"name"`
	Role      string `json:"role" bson:"role"`
	Bio       string `json:"bio" bson:"bio"`
	Location  string `json:"location" bson:"location"`
	Email     string `json:"email" bson:"email"`
	AvatarURL string `json:"avatarUrl,omitempty" bson:"avatarUrl,omitempty"`
}

// Theme guida i token CSS del frontend.
type Theme struct {
	Accent      string `json:"accent" bson:"accent"`
	FontSans    string `json:"fontSans" bson:"fontSans"`
	FontDisplay string `json:"fontDisplay" bson:"fontDisplay"`
	Radius      string `json:"radius" bson:"radius"`           // sm | md | lg
	DefaultMode string `json:"defaultMode" bson:"defaultMode"` // system | light | dark
}

// SocialLink è un collegamento esterno mostrato in header/footer.
type SocialLink struct {
	Kind  string `json:"kind" bson:"kind"` // github, linkedin, x, mastodon, email, website, ...
	Label string `json:"label" bson:"label"`
	URL   string `json:"url" bson:"url"`
}

// Locales indica la lingua predefinita e quelle abilitate.
type Locales struct {
	Default string   `json:"default" bson:"default"`
	Enabled []string `json:"enabled" bson:"enabled"`
}

// SiteText contiene i testi del sito tradotti in una lingua.
type SiteText struct {
	Tagline     string `json:"tagline,omitempty" bson:"tagline,omitempty"`
	Description string `json:"description,omitempty" bson:"description,omitempty"`
	Role        string `json:"role,omitempty" bson:"role,omitempty"`
	Bio         string `json:"bio,omitempty" bson:"bio,omitempty"`
	CVURL       string `json:"cvUrl,omitempty" bson:"cvUrl,omitempty"`
}

type Project struct {
	Title            string                 `json:"title" bson:"title"`
	Slug             string                 `json:"slug" bson:"slug"`
	DescriptionShort string                 `json:"descriptionShort" bson:"descriptionShort"`
	DescriptionLong  string                 `json:"descriptionLong" bson:"descriptionLong"`
	Technologies     []string               `json:"technologies" bson:"technologies"`
	Status           string                 `json:"status" bson:"status"`
	Featured         bool                   `json:"featured" bson:"featured"`
	Year             string                 `json:"year" bson:"year"`
	Image            string                 `json:"image" bson:"image"`
	LiveURL          string                 `json:"liveUrl,omitempty" bson:"liveUrl,omitempty"`
	GitHubURL        string                 `json:"githubUrl,omitempty" bson:"githubUrl,omitempty"`
	Source           string                 `json:"source,omitempty" bson:"source,omitempty"` // "github" se importato
	Translations     map[string]ProjectText `json:"translations,omitempty" bson:"translations,omitempty"`
}

// ProjectText contiene i testi di un progetto tradotti in una lingua.
type ProjectText struct {
	Title            string `json:"title,omitempty" bson:"title,omitempty"`
	DescriptionShort string `json:"descriptionShort,omitempty" bson:"descriptionShort,omitempty"`
	DescriptionLong  string `json:"descriptionLong,omitempty" bson:"descriptionLong,omitempty"`
}

type Post struct {
	Title        string              `json:"title" bson:"title"`
	Slug         string              `json:"slug" bson:"slug"`
	Excerpt      string              `json:"excerpt" bson:"excerpt"`
	Category     string              `json:"category" bson:"category"`
	ReadTime     string              `json:"readTime" bson:"readTime"`
	PublishedAt  string              `json:"publishedAt" bson:"publishedAt"`
	Tags         []string            `json:"tags" bson:"tags"`
	Sections     []PostSection       `json:"sections,omitempty" bson:"sections,omitempty"`
	Translations map[string]PostText `json:"translations,omitempty" bson:"translations,omitempty"`
}

// PostText contiene i testi di un articolo tradotti in una lingua.
type PostText struct {
	Title    string        `json:"title,omitempty" bson:"title,omitempty"`
	Excerpt  string        `json:"excerpt,omitempty" bson:"excerpt,omitempty"`
	Category string        `json:"category,omitempty" bson:"category,omitempty"`
	ReadTime string        `json:"readTime,omitempty" bson:"readTime,omitempty"`
	Sections []PostSection `json:"sections,omitempty" bson:"sections,omitempty"`
}

type PostSection struct {
	Heading    string   `json:"heading" bson:"heading"`
	Paragraphs []string `json:"paragraphs" bson:"paragraphs"`
	Bullets    []string `json:"bullets,omitempty" bson:"bullets,omitempty"`
}

type Stat struct {
	Label string `json:"label" bson:"label"`
	Value string `json:"value" bson:"value"`
}

type Data struct {
	Site     Site      `json:"site"`
	Projects []Project `json:"projects"`
	Posts    []Post    `json:"posts"`
	Stats    []Stat    `json:"stats"`
	Skills   []string  `json:"skills"`
}
