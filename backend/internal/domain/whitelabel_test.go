package domain

import "testing"

func TestSafeURL(t *testing.T) {
	for raw, want := range map[string]bool{
		"":                            true,
		"https://example.com/x":       true,
		"http://example.com":          true,
		"/uploads/abc.png":            true,
		"javascript:alert(1)":         false,
		"JaVaScRiPt:alert(1)":         false,
		"data:text/html,<script>":     false,
		"//evil.example/x":            false,
		"/\\evil.example":             false,
		"https://":                    false,
		"ftp://example.com/file":      false,
		"https://example.com/\r\nSet": false,
	} {
		if got := SafeURL(raw); got != want {
			t.Errorf("SafeURL(%q) = %v, atteso %v", raw, got, want)
		}
	}
}

func TestNormalizeDefaults(t *testing.T) {
	s := Site{Name: "X", Accent: "#ABCDEF"}
	if err := s.Normalize(); err != nil {
		t.Fatal(err)
	}
	if s.Theme.Accent != "#abcdef" || s.Theme.FontSans != "Inter" || s.Locales.Default != "it" || len(s.Locales.Enabled) != 2 {
		t.Errorf("default non applicati: %+v %+v", s.Theme, s.Locales)
	}
	if s.Social == nil || s.HiddenSections == nil {
		t.Error("le liste devono essere vuote, non nil (JSON [] invece di null)")
	}
}
