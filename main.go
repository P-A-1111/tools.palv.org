package main

import (
	"bytes"
	"compress/gzip"
	"crypto/hmac"
	"crypto/sha256"
	"embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"sort"
	"strings"
	"time"
)

//go:embed static data/tools.json data/descriptions-*.json data/redirects.json
var assets embed.FS

type Tool struct {
	Name     string          `json:"name"`
	Slug     string          `json:"slug"`
	Category string          `json:"category"`
	Family   string          `json:"family"`
	Engine   string          `json:"engine"`
	Config   json.RawMessage `json:"config,omitempty"`
}

var tools []Tool
var bySlug = map[string]*Tool{}
var categories []string
var catSlug = map[string]string{} // category name -> slug
var slugCat = map[string]string{} // slug -> category name

const lastmod = "2026-12-17"
const githubURL = "https://github.com/P-A-1111/tools.palv.org"
const assetV = "20261217f"

// Assets (CSS/JS/libs/Pagefind index) are served from R2 via
// static.palv.org under a versioned path when ASSET_BASE is set,
// e.g. ASSET_BASE=https://static.palv.org/tools/20261216d
// Empty means same-origin /static (local dev and fallback).
var assetBase = strings.TrimSuffix(os.Getenv("ASSET_BASE"), "/")

func asset(path string) string {
	if assetBase != "" {
		return assetBase + "/" + path
	}
	return "/static/" + path
}

// Speculation Rules: prerender likely internal pages on hover/touch
// (moderate eagerness). Downloaders and anything with side effects
// are excluded. Browsers without support get quicklink prefetch.
const speculationRules = `<script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/*-downloader"}},{"not":{"href_matches":"/category/downloaders"}},{"not":{"href_matches":"/*\\?*"}}]},"eagerness":"moderate"}]}</script>`

func prefetchScripts() string {
	return speculationRules +
		fmt.Sprintf(`<script>window.TOOLS_ASSET_BASE=%q</script>`, asset("")) +
		`<script src="` + asset("vendor/quicklink.umd.js") + `?v=` + assetV + `" defer></script>` +
		`<script defer>window.addEventListener('load',function(){` +
		`if(window.HTMLScriptElement&&HTMLScriptElement.supports&&HTMLScriptElement.supports('speculationrules'))return;` +
		`var c=navigator.connection||{};if(c.saveData||/2g/.test(c.effectiveType||''))return;` +
		`if(window.quicklink)quicklink.listen({throttle:3,timeout:2000,ignores:[/-downloader/,/saved=/,/llms/,/sitemap/]});});</script>`
}

// AdSense stays fully off until a real publisher ID is configured.
var adsenseID = os.Getenv("ADSENSE_PUBLISHER_ID")
var adsTxtLine = os.Getenv("ADS_TXT_LINE")

func adSlot() string {
	if adsenseID == "" {
		return `<div class="ad-slot ad-reserved" aria-label="Advertisement placeholder"><span>Advertisement</span><small>Reserved ad space</small></div>`
	}
	return `<div class="ad-slot" aria-label="Advertisement"><ins class="adsbygoogle" style="display:block" data-ad-client="` +
		esc(adsenseID) + `" data-ad-format="auto" data-full-width-responsive="true"></ins></div>`
}

func adRails() string {
	if adsenseID != "" {
		return ""
	}
	return `<aside class="ad-rail ad-rail-l ad-reserved" aria-label="Advertisement placeholder"><span>Advertisement</span><small>Reserved ad space</small></aside>` +
		`<aside class="ad-rail ad-rail-r ad-reserved" aria-label="Advertisement placeholder"><span>Advertisement</span><small>Reserved ad space</small></aside>`
}

func consentScript() string {
	if adsenseID == "" {
		return ""
	}
	return `<div id="consent" class="consent" role="dialog" aria-label="Cookie consent" hidden>` +
		`<p>We use cookies to show ads and measure traffic. Tools themselves run locally and never upload your data. <a href="/cookies">Cookie policy</a></p>` +
		`<div class="row"><button class="btn btn-p" id="consent-yes" type="button">Accept</button>` +
		`<button class="btn" id="consent-no" type="button">Decline</button></div></div>` +
		`<script>(function(){var k='tools-consent',v=null;try{v=localStorage.getItem(k)}catch(e){}` +
		`function loadAds(){var s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';` +
		`s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=` + esc(adsenseID) + `';` +
		`s.onload=function(){document.querySelectorAll('.adsbygoogle').forEach(function(){(window.adsbygoogle=window.adsbygoogle||[]).push({})})};document.head.appendChild(s)}` +
		`if(v==='yes'){loadAds();return}if(v==='no')return;var b=document.getElementById('consent');b.hidden=false;` +
		`document.getElementById('consent-yes').onclick=function(){try{localStorage.setItem(k,'yes')}catch(e){}b.hidden=true;loadAds()};` +
		`document.getElementById('consent-no').onclick=function(){try{localStorage.setItem(k,'no')}catch(e){}b.hidden=true}})()</script>`
}

type Description struct {
	Meta    string   `json:"meta"`
	About   []string `json:"about"`
	How     []string `json:"how"`
	Example *struct {
		Input  string `json:"input"`
		Output string `json:"output"`
	} `json:"example"`
	Notes []string    `json:"notes"`
	FAQ   [][2]string `json:"faq"`
}

var descriptions = map[string]*Description{}
var redirects = map[string]string{}

func slugify(s string) string {
	s = strings.ToLower(s)
	var b strings.Builder
	lastDash := false
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
			lastDash = false
		} else if !lastDash && b.Len() > 0 {
			b.WriteByte('-')
			lastDash = true
		}
	}
	return strings.Trim(b.String(), "-")
}

func esc(s string) string { return html.EscapeString(s) }

func footerHTML() string {
	popular := []string{"tiktok-downloader", "instagram-downloader", "fancy-text-generator", "case-converter",
		"word-counter", "json-formatter", "qr-code-generator", "images-to-pdf"}
	var pop strings.Builder
	for _, slug := range popular {
		if t, ok := bySlug[slug]; ok {
			pop.WriteString(`<a href="/` + slug + `">` + esc(t.Name) + `</a>`)
		}
	}
	topCats := []string{"Downloaders", "Text", "Image", "PDF", "Coding", "Encode & Decode", "Audio & Music", "Games & Random"}
	var cats strings.Builder
	for _, c := range topCats {
		if slug, ok := catSlug[c]; ok {
			cats.WriteString(`<a href="/category/` + slug + `">` + esc(c) + `</a>`)
		}
	}
	return `<footer data-pagefind-ignore><div class="foot-grid">` +
		`<div class="foot-brand"><a class="brand" href="/"><img src="` + asset("p.svg") + `" alt="">tools</a>` +
		`<p>` + fmt.Sprint(len(tools)) + ` free tools. Most run entirely in your browser; downloaders fetch public media through the backend. No sign-up.</p>` +
		`<p class="foot-note">Open source on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p></div>` +
		`<nav class="foot-col" aria-label="Popular tools"><h2>Popular tools</h2>` + pop.String() + `</nav>` +
		`<nav class="foot-col" aria-label="Categories"><h2>Categories</h2>` + cats.String() +
		`<a href="/categories">All categories</a></nav>` +
		`</div><nav class="foot-legal" aria-label="Site"><a class="foot-palv" href="https://palv.org" aria-label="palv"><img src="` + asset("palv.svg") + `" alt="palv" height="26"></a>` +
		`<a href="/about"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/></svg>About</a><a href="/contact"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>Contact</a><a href="/privacy"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>Privacy</a>` +
		`<a href="/terms"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>Terms</a><a href="/cookies"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 12.2A8.5 8.5 0 1 1 11.8 3.5a3.2 3.2 0 0 0 3.4 3.4 3.2 3.2 0 0 0 5.3 5.3z"/><circle cx="8.5" cy="10" r=".7" fill="currentColor"/><circle cx="12" cy="15.5" r=".7" fill="currentColor"/><circle cx="16" cy="13" r=".7" fill="currentColor"/></svg>Cookies</a><a href="/credits"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5"/><path d="m8.8 13.2-1.6 7 4.8-2.7 4.8 2.7-1.6-7"/><path d="m12 6.2 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke="none"/></svg>Credits</a>` +
		`<a href="/ad-choices">AdChoices <svg class="adchoices" viewBox="0 0 24 24" width="22" height="22" role="img" aria-label="AdChoices"><path d="M5.2 3.6c-.9-.5-2 .1-2 1.2v14.4c0 1 .9 1.7 1.9 1.3l13.7-7.2c.9-.5.9-1.8 0-2.3z" fill="#00adef"/><circle cx="8.6" cy="8.2" r="1.55" fill="#fff"/><path d="M7.3 11h2.6v6.1c0 .7-.6 1.3-1.3 1.3s-1.3-.6-1.3-1.3z" fill="#fff"/></svg></a>` +
		`<a href="/privacy-choices">Your Privacy Choices <svg class="privacychoices" viewBox="0 0 36 18" width="44" height="22" role="img" aria-label="Your Privacy Choices"><rect x="1" y="1" width="34" height="16" rx="8" fill="#fff" stroke="#0066ff" stroke-width="2"/><path d="M18 1h9a8 8 0 0 1 0 16h-9z" fill="#0066ff"/><path d="m5.2 9.4 2.6 2.6 4.6-5.2" fill="none" stroke="#0066ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="m23.4 6.4 5.2 5.2m0-5.2-5.2 5.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg></a>` +
		`<a href="/sustainability"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19C5 10 12 4 20 4c0 8-5 15-14 15"/><path d="M5 19c3-6 7-10 12-12"/></svg>Sustainability</a>` +
		`<a href="/accessibility"><svg class="foot-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="4.2" r="2"/><path d="M20.8 8.2c-2.8.7-5.7 1-8.8 1s-6-.3-8.8-1l-.5 2c2.4.6 4.8 1 7.3 1.1v3.2l-2.7 6.4 1.9.8 2.8-6 2.8 6 1.9-.8-2.7-6.4v-3.2c2.5-.1 4.9-.5 7.3-1.1z"/></svg>Accessibility</a>` +
		`<a href="/sitemap.xml"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/></svg>Sitemap</a>` +
		`<a href="/llms.txt"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 8V4M8 4h8"/><circle cx="9.5" cy="13" r=".7" fill="currentColor"/><circle cx="14.5" cy="13" r=".7" fill="currentColor"/><path d="M9.5 16.5h5"/></svg>llms.txt</a>` +
		`<a href="/llms-full.txt"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>llms-full.txt</a>` +
		`</nav><div class="foot-trees"><div data-widget-type="tree-counter" data-tree-nation-code="c8d9a132bdca5534" data-lang="en" data-theme="dark"></div></div>` +
		`<script src="https://widgets.tree-nation.com/js/widgets/v3/widgets.min.js" defer></script>` +
		`<div class="foot-bar"><p class="foot-copy">© ` + fmt.Sprint(time.Now().Year()) + ` P.A. LLC. The <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> logo, the <img class="inline-p" src="` + asset("p.svg") + `" alt="p"> symbol and the <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> name are trademarks of P.A. LLC. They may not be used, copied, modified or presented in a way that suggests endorsement by <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> without prior written authorization. The source code of this site is licensed under AGPL-3.0, but that license does not grant any right to use the <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> logo, the <img class="inline-p" src="` + asset("p.svg") + `" alt="p"> symbol or any other <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> brand asset. <a href="/trademarks">Learn more</a>.</p>` +
		`<span>Most tools run in your browser · downloaders use the backend</span>` +
		`<button class="foot-top" id="to-top" type="button">Back to top ↑</button></div></footer>`
}

func page(title, desc, canonical, bodyAttrs, headExtra, body string) string {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
		`<meta name="viewport" content="width=device-width,initial-scale=1">` +
		`<title>` + esc(title) + `</title>` +
		`<meta name="description" content="` + esc(desc) + `">` +
		`<link rel="canonical" href="` + canonical + `">` +
		`<meta property="og:title" content="` + esc(title) + `">` +
		`<meta property="og:description" content="` + esc(desc) + `">` +
		`<meta property="og:type" content="website">` +
		`<meta property="og:url" content="` + canonical + `">` +
		`<meta property="og:image" content="https://tools.palv.org/static/p.svg">` +
		`<meta name="twitter:card" content="summary">` +
		`<meta name="twitter:title" content="` + esc(title) + `">` +
		`<meta name="twitter:description" content="` + esc(desc) + `">` +
		`<link rel="icon" href="` + asset("p.svg") + `" type="image/svg+xml">` +
		`<link rel="manifest" href="/manifest.webmanifest">` +
		`<link rel="stylesheet" href="` + asset("vendor/bootstrap-2.3.2.css") + `?v=` + assetV + `">` +
		`<link rel="stylesheet" href="` + asset("vendor/bootstrap-responsive-2.3.2.css") + `?v=` + assetV + `">` +
		`<link rel="stylesheet" href="` + asset("style.css") + `?v=` + assetV + `">` + headExtra + `</head>` +
		`<body ` + bodyAttrs + `>` +
		`<a class="skip" href="#main">Skip to content</a>` +
		`<header class="top navbar navbar-inverse" data-pagefind-ignore><a class="brand" href="/" aria-label="tools home"><img src="` + asset("p.svg") + `" alt=""><span>tools</span></a>` +
		`<nav class="top-nav" aria-label="Main"><a href="/#featured">Featured</a><a href="/category/downloaders">Downloaders</a><a href="/categories">Categories</a><a href="/?saved=1">Saved</a></nav>` +
		`<form class="top-search" action="/" method="get" role="search">` +
		`<input id="top-q" type="search" name="q" aria-label="Search tools" placeholder="Search tools…  ( / )" autocomplete="off"></form>` +
		`<button class="burger btn btn-navbar" id="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="top-menu"><span class="icon-bar"></span><span class="icon-bar"></span><span class="icon-bar"></span></button>` +
		`<nav class="top-menu" id="top-menu" aria-label="Main" hidden>` +
		`<a href="/#featured">Featured</a><a href="/category/downloaders">Downloaders</a><a href="/categories">Categories</a><a href="/?saved=1">Saved</a>` +
		`<a href="/about"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/></svg>About</a><a href="/contact"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>Contact</a><a href="/privacy"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>Privacy</a><a href="/terms"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>Terms</a><a href="/credits"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5"/><path d="m8.8 13.2-1.6 7 4.8-2.7 4.8 2.7-1.6-7"/><path d="m12 6.2 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke="none"/></svg>Credits</a>` +
		`<a href="` + githubURL + `" rel="noopener">GitHub</a></nav></header>` +
		`<main id="main" data-pagefind-body>` + body + `</main>` + adRails() +
		footerHTML() + consentScript() +
		prefetchScripts() +
		`<script src="` + asset("site.js") + `?v=` + assetV + `" defer></script>` +
		`</body></html>`
}

func hub(w http.ResponseWriter, r *http.Request) {
	var catLinks []string
	for _, c := range categories {
		n := 0
		for _, t := range tools {
			if t.Category == c {
				n++
			}
		}
		catLinks = append(catLinks, fmt.Sprintf(`<a class="card" href="/category/%s"><b>%s</b><span>%d tools</span></a>`, catSlug[c], esc(c), n))
	}
	ld := `<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"tools.palv.org","url":"https://tools.palv.org/","description":"Free browser tools that run entirely on your device."}</script>`
	featured := []struct{ slug, label, cls string }{
		{"tiktok-downloader", "Downloader", "label-important"},
		{"instagram-downloader", "Downloader", "label-important"},
		{"twitter-downloader", "Downloader", "label-important"},
		{"facebook-downloader", "Downloader", "label-important"},
		{"twitch-clip-downloader", "Downloader", "label-important"},
		{"vimeo-downloader", "Downloader", "label-important"},
		{"fancy-text-generator", "Popular", "label-info"},
		{"case-converter", "Popular", "label-info"},
		{"word-counter", "Popular", "label-info"},
		{"json-formatter", "Popular", "label-info"},
		{"qr-code-generator", "Popular", "label-info"},
		{"password-generator", "Popular", "label-info"},
		{"image-resizer", "Popular", "label-info"},
		{"jpg-to-png-converter", "Popular", "label-info"},
		{"images-to-pdf", "Popular", "label-info"},
	}
	var featCards []string
	for _, f := range featured {
		if t, ok := bySlug[f.slug]; ok {
			featCards = append(featCards, `<a class="card" href="/`+f.slug+`"><span class="label `+f.cls+`">`+f.label+`</span><b>`+esc(t.Name)+`</b><span>`+esc(t.Category)+`</span></a>`)
		}
	}
	featuredHTML := `<section class="sec" id="featured"><h2>Featured tools</h2><div class="grid">` + strings.Join(featCards, "") + `</div>` +
		`<p class="note" style="margin-top:12px">Downloaders save public media you own or have the right to keep — <a href="/category/downloaders">see all downloaders</a>.</p></section>`
	body := fmt.Sprintf(`<section class="hero hero-unit"><h1>Free online tools</h1>`+
		`<p>%d tools, picked to be worth using. Downloaders for the platforms you actually use, plus text, image, code and PDF tools that run in your browser. No sign-up.</p>`+
		`<div class="search"><input id="q" type="search" aria-label="Search tools" placeholder="Search %d tools…" autocomplete="off" autofocus></div>`+
		`<div class="chips" id="chips"></div><p class="note" id="count" style="margin-top:16px"></p></section>`+
		adSlot()+featuredHTML+`<div id="results"></div>`+
		`<section class="sec"><h2>Browse by category</h2><div class="grid">`+strings.Join(catLinks, "")+`</div></section>`+
		`<script src="`+asset("hub.js")+`?v=`+assetV+`" defer></script>`, len(tools), len(tools))
	writeHTML(w, page("tools.palv.org — free browser tools",
		fmt.Sprintf("%d free online tools that run in your browser: text, image, code, color, games and more. Nothing is uploaded.", len(tools)),
		"https://tools.palv.org/", "", ld, body))
}

func toolPage(w http.ResponseWriter, r *http.Request, t *Tool) {
	cfg := "{}"
	if len(t.Config) > 0 {
		cfg = string(t.Config)
	}
	toolJSON, _ := json.Marshal(map[string]any{
		"slug": t.Slug, "name": t.Name, "category": t.Category,
		"engine": t.Engine, "config": json.RawMessage(cfg),
	})
	var related []string
	for i := range tools {
		o := &tools[i]
		if o.Category == t.Category && o.Slug != t.Slug && len(related) < 8 {
			related = append(related, `<a class="card" href="/`+o.Slug+`"><b>`+esc(o.Name)+`</b><span>`+esc(o.Category)+`</span></a>`)
		}
	}
	rel := ""
	if len(related) > 0 {
		rel = `<section class="sec"><h2>Related tools</h2><div class="grid">` + strings.Join(related, "") + `</div></section>`
	}
	d := descriptions[t.Slug]
	desc := t.Name + " — free online tool that runs entirely in your browser. Nothing you type or open is uploaded."
	aboutHTML, ld := "", ""
	if d != nil {
		if d.Meta != "" {
			desc = d.Meta
		}
		var b strings.Builder
		b.WriteString(`<section class="sec desc"><h2>About ` + esc(t.Name) + `</h2>`)
		for _, para := range d.About {
			b.WriteString(`<p>` + esc(para) + `</p>`)
		}
		if len(d.How) > 0 {
			b.WriteString(`<h3>How to use</h3><ol>`)
			for _, step := range d.How {
				b.WriteString(`<li>` + esc(step) + `</li>`)
			}
			b.WriteString(`</ol>`)
		}
		if d.Example != nil && (d.Example.Input != "" || d.Example.Output != "") {
			b.WriteString(`<h3>Example</h3><div class="ex"><div><span>Input</span><pre>` + esc(d.Example.Input) + `</pre></div><div><span>Output</span><pre>` + esc(d.Example.Output) + `</pre></div></div>`)
		}
		if len(d.Notes) > 0 {
			b.WriteString(`<h3>Notes and limits</h3><ul>`)
			for _, n := range d.Notes {
				b.WriteString(`<li>` + esc(n) + `</li>`)
			}
			b.WriteString(`</ul>`)
		}
		if len(d.FAQ) > 0 {
			b.WriteString(`<h3>FAQ</h3>`)
			for _, qa := range d.FAQ {
				b.WriteString(`<h4>` + esc(qa[0]) + `</h4><p>` + esc(qa[1]) + `</p>`)
			}
		}
		b.WriteString(`</section>`)
		aboutHTML = b.String()
	}
	ldObj := map[string]any{
		"@context": "https://schema.org",
		"@graph": []any{
			map[string]any{"@type": "WebApplication", "name": t.Name, "url": "https://tools.palv.org/" + t.Slug,
				"description": desc, "applicationCategory": "UtilitiesApplication", "operatingSystem": "Any",
				"browserRequirements": "Requires JavaScript",
				"offers":              map[string]any{"@type": "Offer", "price": "0", "priceCurrency": "USD"}},
			map[string]any{"@type": "BreadcrumbList", "itemListElement": []any{
				map[string]any{"@type": "ListItem", "position": 1, "name": "Tools", "item": "https://tools.palv.org/"},
				map[string]any{"@type": "ListItem", "position": 2, "name": t.Category, "item": "https://tools.palv.org/category/" + catSlug[t.Category]},
				map[string]any{"@type": "ListItem", "position": 3, "name": t.Name, "item": "https://tools.palv.org/" + t.Slug},
			}},
		},
	}
	if d != nil && len(d.FAQ) > 0 {
		var qs []any
		for _, qa := range d.FAQ {
			qs = append(qs, map[string]any{"@type": "Question", "name": qa[0],
				"acceptedAnswer": map[string]any{"@type": "Answer", "text": qa[1]}})
		}
		ldObj["@graph"] = append(ldObj["@graph"].([]any),
			map[string]any{"@type": "FAQPage", "mainEntity": qs})
	}
	ldJSON, _ := json.Marshal(ldObj)
	ld = `<script type="application/ld+json">` + string(ldJSON) + `</script>`
	body := `<div class="tool-head"><div class="crumb breadcrumb" data-pagefind-ignore><a href="/">tools</a> / <a href="/category/` + catSlug[t.Category] + `">` + esc(t.Category) + `</a></div>` +
		`<h1>` + esc(t.Name) + `</h1><p>` + esc(desc) + `</p>` +
		`<div class="row" data-pagefind-ignore><button class="btn" id="fav" type="button">☆ Save</button>` +
		`<button class="btn" id="share" type="button">Copy link</button></div></div>` +
		`<div class="panel well" id="app"></div>` +
		adSlot() + aboutHTML + rel +
		`<script>window.TOOL=` + string(toolJSON) + `;window.TOOLS_JWT=` + fmt.Sprintf("%q", issueJWT()) + `</script>` +
		`<script src="` + asset("base.js") + `?v=` + assetV + `"></script>` +
		`<script src="` + asset("families/"+t.Family+".js") + `?v=` + assetV + `"></script>` +
		`<script>ToolFamilies[` + fmt.Sprintf("%q", t.Family) + `].mount(document.getElementById('app'),window.TOOL)</script>`
	writeHTML(w, page(t.Name+" — Free Online Tool | tools.palv.org", desc, "https://tools.palv.org/"+t.Slug,
		`data-slug="`+t.Slug+`"`, ld, body))
}

var catText = map[string]string{
	"Downloaders":               "Save public media you own or have the right to keep: TikTok, Instagram, X, Facebook, Vimeo, Dailymotion, Bluesky, Tumblr, Twitch, Snapchat, VK, Rutube, OK.ru and Streamable, one page per platform. Paste a public link, pick Video only, Video+audio or Audio only, and get the file. No sign-up, no watermark added, and nothing private — if a post needs a login to view, these tools cannot see it either.",
	"Text":                      "Style, reshape and clean up text: fancy Unicode fonts you can copy anywhere, case conversion, reversing, repeating and wrapping. Paste, tap a result, copy — it all happens in your browser.",
	"Clean & Extract":           "Pull the useful parts out of messy text and strip the rest: emails, URLs, duplicates, accents, extra spaces and markup. Nothing you paste is uploaded.",
	"Color & CSS":               "Colors and CSS you can see before you copy: converters, contrast checks, gradients, shadows and generators with live previews and ready-to-paste code.",
	"PDF":                       "PDF tools that run on your device: turn images into a PDF and inspect a file's metadata without uploading documents to a stranger's server.",
	"Audio & Music":             "Make and practice music in the browser: slowed and reverb, pitch and key tools, drum machines, tuners and ear training, all processed locally.",
	"Social":                    "Profile-ready text and graphics for social media: styled names, stickers, grids, thumbnails and meta tags, generated on your device.",
	"Games & Random":            "Fair picks and quick games: wheels, dice, random groups, bingo and classroom draws, using your browser's random generator.",
	"Calculators":               "Straight answers to everyday math: percentages, dates, units, loans, tips and measurements, computed instantly in the page.",
	"Text Transform":            "Rewrite text in place: change case, reverse, repeat, wrap, pad and reshape strings without opening an editor. Every tool here runs locally in your browser, so drafts and private notes never leave your device.",
	"Lines & Lists":             "Work line by line: sort, shuffle, dedupe, number, join, split and filter lists. Handy for cleaning CSV columns, word lists, logs and copy-pasted data before it goes into a spreadsheet or script.",
	"Clean & Convert":           "Strip the mess out of pasted text and convert between formats: remove extra spaces, line breaks, accents and markup, or turn text into slugs, entities and other clean forms.",
	"Encode & Decode":           "Encode and decode Base64, URLs, HTML entities, Morse, binary and more, entirely on your device. Useful for debugging APIs, links and payloads without sending them to a server.",
	"Coding":                    "Small developer utilities for JSON, YAML, CSV, Markdown, regex and diffs. Paste, check, format and copy back — your code and data stay in the browser tab.",
	"CSS":                       "Generate CSS visually: gradients, shadows, borders and effects with copy-ready code. Adjust sliders, preview live, paste the result into your stylesheet.",
	"Color":                     "Pick, convert and explore colors: HEX, RGB, HSL, shades and palettes, with values ready to copy into design tools and code.",
	"Image":                     "Edit images locally with canvas: resize, crop, convert, filter and inspect colors. Files are opened on your device and never uploaded.",
	"Social Media":              "Make profile-ready graphics and text: monograms, stickers, grids and styled bios, generated in your browser and ready to download.",
	"Music & Audio":             "Practice and create with sound: metronomes, tuners, ear training, drum tools and audio file utilities that run on your device.",
	"Games & Randomizers":       "Fair picks and quick games: wheels, dice, random names, groups and draws, using your browser's random generator with nothing sent anywhere.",
	"Gaming":                    "Tools for players and streamers: calculators, trackers, name generators and helpers for popular games, all client-side.",
	"Sports":                    "Scoreboards, timers, stat trackers and calculators for game day, from basketball shot clocks to savings-style training challenges.",
	"Typing":                    "Measure and improve typing speed with timed tests and games that score words per minute and accuracy right in the page.",
	"Security":                  "Passwords, hashes and checks computed locally. Secrets you paste here are processed in your browser and never transmitted.",
	"QR & Barcode":              "Create QR codes and barcodes from text or links and download them as images, generated entirely on your device.",
	"Generate":                  "Generators for text, names, numbers and placeholders: lorem ipsum, usernames, styled text and other ready-to-copy output.",
	"Analyze & Extract":         "Pull structure out of raw text: extract emails, URLs and numbers, count words and characters, and inspect what a block of text contains.",
	"Editors":                   "Focused in-browser editors for text, tables and notes, with no account and no upload — close the tab and nothing was sent anywhere.",
	"Device Tests":              "Check your screen, keyboard, mouse, microphone and connection with quick tests that read your hardware locally.",
	"Science & Math Simulators": "Interactive simulators and calculators for physics and math: change the inputs and watch the model respond in real time.",
	"Faith":                     "Prayer, rosary and scripture tools for daily practice, usable offline in the browser once loaded.",
	"Military":                  "Fitness and readiness calculators for service members. Scores are estimates for training, not official results.",
	"Miscellaneous":             "Everything that does not fit elsewhere: calculators, planners, converters and small utilities that run entirely in your browser.",
}

func categoryPage(w http.ResponseWriter, r *http.Request, cat string) {
	var items []string
	names := []string{}
	for _, t := range tools {
		if t.Category == cat {
			items = append(items, `<a class="card" href="/`+t.Slug+`"><b>`+esc(t.Name)+`</b><span>`+esc(t.Category)+`</span></a>`)
			if len(names) < 6 {
				names = append(names, t.Name)
			}
		}
	}
	intro := catText[cat]
	if intro == "" {
		intro = fmt.Sprintf("Free %s tools that run entirely in your browser. No uploads, no sign-up, nothing leaves your device.", strings.ToLower(cat))
	}
	desc := fmt.Sprintf("%d free %s tools — %s and more. All run in your browser, nothing is uploaded.", len(items), cat, strings.Join(names, ", "))
	if len(desc) > 160 {
		desc = desc[:157] + "…"
	}
	body := `<div class="tool-head"><div class="crumb breadcrumb" data-pagefind-ignore><a href="/">tools</a> / ` + esc(cat) + `</div>` +
		`<h1>` + esc(cat) + ` tools</h1><p>` + esc(intro) + `</p></div>` +
		`<section class="sec"><h2>` + fmt.Sprint(len(items)) + ` tools</h2><div class="grid">` + strings.Join(items, "") + `</div></section>`
	ld := `<script type="application/ld+json">{"@context":"https://schema.org","@type":"CollectionPage","name":` +
		fmt.Sprintf("%q", cat+" tools") + `,"url":"https://tools.palv.org/category/` + catSlug[cat] + `"}</script>`
	writeHTML(w, page(cat+" Tools — Free Online | tools.palv.org", desc,
		"https://tools.palv.org/category/"+catSlug[cat], "", ld, body))
}

func categoriesPage(w http.ResponseWriter, r *http.Request) {
	var items []string
	for _, c := range categories {
		n := 0
		for _, t := range tools {
			if t.Category == c {
				n++
			}
		}
		items = append(items, fmt.Sprintf(`<a class="card" href="/category/%s"><b>%s</b><span>%d tools</span></a>`, catSlug[c], esc(c), n))
	}
	body := `<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Categories</span></nav>` +
		`<h1>Categories</h1><p>Browse all ` + fmt.Sprint(len(tools)) + ` tools by category. Every tool runs in your browser.</p></div>` +
		`<section class="sec"><div class="grid">` + strings.Join(items, "") + `</div></section>`
	writeHTML(w, page("Tool Categories — tools.palv.org",
		fmt.Sprintf("Browse %d free browser tools by category: text, image, code, color, games and more.", len(tools)),
		"https://tools.palv.org/categories", "", "", body))
}

func writeHTML(w http.ResponseWriter, s string) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=300")
	fmt.Fprint(w, s)
}

type gzWriter struct {
	http.ResponseWriter
	gz *gzip.Writer
}

func (g gzWriter) Write(b []byte) (int, error) { return g.gz.Write(b) }

func gzipWrap(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=(self)")
		if !strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			next.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Content-Encoding", "gzip")
		w.Header().Add("Vary", "Accept-Encoding")
		gz := gzip.NewWriter(w)
		defer gz.Close()
		next.ServeHTTP(gzWriter{w, gz}, r)
	})
}

var toolKeywords = map[string]string{
	"tiktok-downloader":         "tiktok download video mp4 no watermark audio",
	"instagram-downloader":      "instagram reel download video photo carousel",
	"twitter-downloader":        "twitter x video download gif mp4",
	"facebook-downloader":       "facebook video reel download mp4",
	"vimeo-downloader":          "vimeo video download mp4",
	"dailymotion-downloader":    "dailymotion video download mp4",
	"bluesky-downloader":        "bluesky bsky video download post",
	"tumblr-downloader":         "tumblr video gif photo download",
	"twitch-clip-downloader":    "twitch clip download mp4",
	"snapchat-downloader":       "snapchat spotlight video download",
	"vk-downloader":             "vk video download mp4 vkontakte",
	"rutube-downloader":         "rutube video download mp4",
	"ok-ru-downloader":          "ok.ru odnoklassniki video download mp4",
	"streamable-downloader":     "streamable video download mp4",
	"fancy-text-generator":      "instagram fonts fancy text unicode copy paste bio",
	"uuid-generator":            "guid random id unique identifier",
	"cron-expression-generator": "crontab schedule cron job",
	"subnet-calculator":         "cidr ip network mask",
	"unix-timestamp-converter":  "epoch time date",
	"qr-code-generator":         "qrcode link",
	"wifi-qr-code-generator":    "wifi password qrcode",
	"password-generator":        "random secure passphrase",
	"hash-generator":            "md5 sha1 sha256 checksum",
	"file-hash-calculator":      "sha256 checksum verify file",
	"aes-encrypt-decrypt":       "encrypt decrypt password cipher",
	"totp-generator":            "2fa otp authenticator",
	"merge-pdf":                 "combine pdf join",
	"images-to-pdf":             "jpg png photo to pdf",
	"jpg-to-png-converter":      "jpeg convert image",
	"png-to-jpg-converter":      "jpeg convert image",
	"convert-to-webp":           "webp convert image compress",
	"word-counter":              "count words characters",
	"case-converter":            "uppercase lowercase title camel snake",
	"json-formatter":            "json beautify pretty print validate",
	"base64-encode-decode":      "b64 encode decode",
	"image-resizer":             "resize scale dimensions",
	"audio-trimmer":             "cut mp3 wav audio",
	"contrast-checker":          "wcag accessibility color ratio",
	"color-converter":           "hex rgb hsl cmyk",
	"percentage-calculator":     "percent discount increase",
	"random-number-generator":   "rng random pick",
	"spin-the-wheel":            "random picker name wheel",
}

// Downloader backend access: the client never sees the backend address
// or its API key. Downloader pages carry a short-lived HS256 JWT
// signed with TOOLS_JWT_SECRET (server env only); /api/download
// validates it, checks the Origin, then calls the backend configured
// in RESOLVER_URL with COBALT_API_KEY, both server env only.
var jwtSecret = os.Getenv("TOOLS_JWT_SECRET")
var resolverURL = os.Getenv("RESOLVER_URL")
var cobaltKey = os.Getenv("COBALT_API_KEY")

func b64(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

func issueJWT() string {
	if jwtSecret == "" {
		return ""
	}
	header := b64([]byte(`{"alg":"HS256","typ":"JWT"}`))
	claims := b64([]byte(fmt.Sprintf(`{"iss":"tools.palv.org","aud":"download","exp":%d}`,
		time.Now().Add(10*time.Minute).Unix())))
	mac := hmac.New(sha256.New, []byte(jwtSecret))
	mac.Write([]byte(header + "." + claims))
	return header + "." + claims + "." + b64(mac.Sum(nil))
}

func validJWT(tok string) bool {
	if jwtSecret == "" {
		return false
	}
	parts := strings.Split(tok, ".")
	if len(parts) != 3 {
		return false
	}
	mac := hmac.New(sha256.New, []byte(jwtSecret))
	mac.Write([]byte(parts[0] + "." + parts[1]))
	if !hmac.Equal([]byte(b64(mac.Sum(nil))), []byte(parts[2])) {
		return false
	}
	raw, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return false
	}
	var claims struct {
		Aud string `json:"aud"`
		Exp int64  `json:"exp"`
	}
	if json.Unmarshal(raw, &claims) != nil {
		return false
	}
	return claims.Aud == "download" && claims.Exp > time.Now().Unix()
}

func downloadProxy(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.method"}}`)
		return
	}
	if origin := r.Header.Get("Origin"); origin != "" &&
		origin != "https://tools.palv.org" &&
		!strings.HasPrefix(origin, "http://127.0.0.1") &&
		!strings.HasPrefix(origin, "http://localhost") {
		w.WriteHeader(403)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.origin"}}`)
		return
	}
	if !validJWT(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")) {
		w.WriteHeader(401)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.auth.jwt"}}`)
		return
	}
	if resolverURL == "" {
		w.WriteHeader(503)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.auth.key.missing"}}`)
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 8192))
	if err != nil {
		w.WriteHeader(400)
		return
	}
	req, err := http.NewRequest(http.MethodPost, resolverURL, bytes.NewReader(body))
	if err != nil {
		w.WriteHeader(502)
		return
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Content-Type", "application/json")
	if cobaltKey != "" {
		req.Header.Set("Authorization", "Api-Key "+cobaltKey)
	}
	client := &http.Client{Timeout: 60 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		w.WriteHeader(502)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.fetch.fail"}}`)
		return
	}
	defer res.Body.Close()
	w.WriteHeader(res.StatusCode)
	io.Copy(w, io.LimitReader(res.Body, 1<<20))
}

func main() {
	raw, err := assets.ReadFile("data/tools.json")
	if err != nil {
		log.Fatal(err)
	}
	if err := json.Unmarshal(raw, &tools); err != nil {
		log.Fatal(err)
	}
	sort.Slice(tools, func(i, j int) bool { return tools[i].Name < tools[j].Name })
	catSet := map[string]bool{}
	for i := range tools {
		bySlug[tools[i].Slug] = &tools[i]
		if !catSet[tools[i].Category] {
			catSet[tools[i].Category] = true
			categories = append(categories, tools[i].Category)
		}
	}
	sort.Strings(categories)
	for _, c := range categories {
		catSlug[c] = slugify(c)
		slugCat[catSlug[c]] = c
	}
	descFiles, _ := fs.Glob(assets, "data/descriptions-*.json")
	for _, f := range descFiles {
		rawDesc, err := assets.ReadFile(f)
		if err != nil {
			log.Fatal(err)
		}
		var m map[string]*Description
		if err := json.Unmarshal(rawDesc, &m); err != nil {
			log.Fatalf("%s: %v", f, err)
		}
		for slug, d := range m {
			descriptions[slug] = d
		}
	}
	if rawRedir, err := assets.ReadFile("data/redirects.json"); err == nil {
		json.Unmarshal(rawRedir, &redirects)
	}
	log.Printf("tools-palv: %d descriptions loaded", len(descriptions))

	staticFS, _ := fs.Sub(assets, "static")
	mux := http.NewServeMux()
	mux.Handle("/static/", http.StripPrefix("/static/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=86400")
		http.FileServer(http.FS(staticFS)).ServeHTTP(w, r)
	})))
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "ok") })
	mux.HandleFunc("/robots.txt", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain")
		fmt.Fprint(w, "User-agent: *\nAllow: /\nSitemap: https://tools.palv.org/sitemap.xml\n")
	})
	mux.HandleFunc("/sitemap.xml", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/xml")
		w.Header().Set("Cache-Control", "public, max-age=3600")
		var b strings.Builder
		b.WriteString(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`)
		b.WriteString(`<sitemap><loc>https://tools.palv.org/sitemaps/pages.xml</loc><lastmod>` + lastmod + `</lastmod></sitemap>`)
		for _, c := range categories {
			b.WriteString(`<sitemap><loc>https://tools.palv.org/sitemaps/` + catSlug[c] + `.xml</loc><lastmod>` + lastmod + `</lastmod></sitemap>`)
		}
		b.WriteString(`</sitemapindex>`)
		fmt.Fprint(w, b.String())
	})
	mux.HandleFunc("/sitemaps/", func(w http.ResponseWriter, r *http.Request) {
		name := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/sitemaps/"), ".xml")
		var urls []string
		if name == "pages" {
			urls = []string{"/", "/categories", "/about", "/contact", "/privacy", "/terms", "/cookies", "/credits", "/ad-choices", "/privacy-choices", "/sustainability", "/accessibility", "/trademarks"}
			for _, c := range categories {
				urls = append(urls, "/category/"+catSlug[c])
			}
		} else if cat, ok := slugCat[name]; ok {
			for _, t := range tools {
				if t.Category == cat {
					urls = append(urls, "/"+t.Slug)
				}
			}
		} else {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "application/xml")
		w.Header().Set("Cache-Control", "public, max-age=3600")
		var b strings.Builder
		b.WriteString(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`)
		for _, u := range urls {
			b.WriteString(`<url><loc>https://tools.palv.org` + u + `</loc><lastmod>` + lastmod + `</lastmod></url>`)
		}
		b.WriteString(`</urlset>`)
		fmt.Fprint(w, b.String())
	})

	staticPages := map[string]struct{ title, desc, body string }{
		"about": {"About — tools.palv.org", "What tools.palv.org is: hundreds of free tools that run entirely in your browser, with no uploads and no sign-up.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">About</span></nav><h1>About</h1></div><section class="sec desc">` +
				`<p>tools.palv.org is a collection of free everyday tools — text, image, code, color, calculators, games and more — built to be fast, private and usable without an account.</p>` +
				`<p>Almost every tool runs entirely in your browser: text you type and files you open are processed on your own device and never uploaded. The exception is the downloader pages, where the public link you paste is sent to the backend so it can fetch the media file for you.</p>` +
				`<p>The site is open source. You can read how each tool works, report a bug or suggest a new tool on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p></section>`},
		"credits": {"Credits — tools.palv.org", "Open source credits for tools.palv.org: the projects that inspired this toolbox and their licenses.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Credits</span></nav><h1>Credits</h1></div><section class="sec desc">` +
				`<p>This toolbox is original code, written for this site. The tool selection and interface were informed by studying a few excellent open source projects:</p><ul>` +
				`<li><a href="https://github.com/CorentinTh/it-tools" rel="noopener">IT-Tools</a> by Corentin Thomasset (GPL-3.0) — reference for developer-tool selection and UX. No code copied.</li>` +
				`<li><a href="https://github.com/iib0011/omni-tools" rel="noopener">OmniTools</a> (MIT) — reference for everyday image, PDF, audio and data tools.</li>` +
				`<li><a href="https://github.com/gchq/CyberChef" rel="noopener">CyberChef</a> by GCHQ (Apache-2.0) — reference for encoding, hashing and data operations.</li>` +
				`<li><a href="https://github.com/Stirling-Tools/Stirling-PDF" rel="noopener">Stirling-PDF</a> (open-core; core MIT) — reference for which PDF tools people actually need. No proprietary code used.</li>` +
				`<li><a href="https://github.com/1612elphi/delphitools" rel="noopener">delphitools</a> (0BSD) — reference for creative, local-only browser tools.</li>` +
				`<li><a href="https://github.com/twbs/bootstrap" rel="noopener">Bootstrap 2.3.2</a> (Apache-2.0) — the classic design language this site recreates in its own small stylesheet. No framework files shipped.</li>` +
				`<li><a href="https://github.com/GoogleChromeLabs/quicklink" rel="noopener">quicklink</a> (Apache-2.0) — prefetches visible links in idle time on browsers without Speculation Rules, respecting data saver and slow connections. Navigation itself uses the native Speculation Rules API (prerender on hover, downloaders excluded).</li>` +
				`<li><a href="https://github.com/Pagefind/pagefind" rel="noopener">Pagefind</a> (MIT) — the static search index behind the search box. The index is built from the published pages and served from this site; queries never leave your browser.</li>` +
				`<li><a href="https://github.com/imputnet/cobalt" rel="noopener">Cobalt</a> (AGPL-3.0) — the open source media resolver behind the downloader pages, self-hosted behind this site.</li></ul>` +
				`<p>Where an implementation follows a standard algorithm (QR codes, hashes, ciphers), it was written from the specification for this site. This site's own source is AGPL-3.0 licensed on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p></section>`},
		"contact": {"Contact — tools.palv.org", "How to contact tools.palv.org: email for questions, bug reports and tool requests.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Contact</span></nav><h1>Contact</h1></div><section class="sec desc">` +
				`<p>Questions, bug reports and tool requests are welcome by email: <a href="mailto:contact@palv.org">contact@palv.org</a>.</p>` +
				`<p>For bugs, please include the tool name, what you entered, what you expected and what happened instead. Never send passwords, private keys or sensitive documents — tools here never need them, and neither do we.</p>` +
				`<p>Code issues and feature ideas can also be opened on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p></section>`},
		"privacy": {"Privacy Policy — tools.palv.org", "Privacy policy for tools.palv.org: tools run locally in your browser, what is stored, cookies and advertising.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Privacy Policy</span></nav><h1>Privacy Policy</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p><h3>Your data stays on your device</h3>` +
				`<p>Almost all tools on this site run in your browser. Text you type and files you open are processed locally and are not uploaded, stored or seen by us. The exception is the downloader pages: the public link you paste is sent to the backend, which fetches the media and returns a temporary download link. Pasted links are not stored by us beyond standard server logs.</p>` +
				`<h3>What is stored in your browser</h3><p>Favorites and recently used tools are saved in your browser's local storage so the hub can show them back to you. This data never leaves your device and you can clear it any time in your browser settings. If advertising is enabled and you accept cookies, your consent choice is also stored locally.</p>` +
				`<h3>Cookies and advertising</h3><p>When advertising is active, Google AdSense may set cookies to serve and measure ads, including personalized ads where allowed. You can decline in the consent banner, manage choices in your <a href="https://adssettings.google.com" rel="noopener">Google Ads settings</a>, and read how Google uses data at <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">policies.google.com/technologies/partner-sites</a>. See also our <a href="/cookies">Cookie Policy</a>.</p>` +
				`<h3>Server logs</h3><p>Like most websites, our hosting and CDN (Cloudflare) keep standard technical logs such as IP address, browser type and requested page, used for security, abuse prevention and reliability. Logs are not used to profile tool contents, which we never receive.</p>` +
				`<h3>Contact</h3><p>Privacy questions: <a href="mailto:contact@palv.org">contact@palv.org</a>.</p></section>`},
		"terms": {"Terms of Use — tools.palv.org", "Terms of use for tools.palv.org: free browser tools provided as-is, acceptable use and liability.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Terms of Use</span></nav><h1>Terms of Use</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p>` +
				`<p>tools.palv.org provides free tools, most running in your browser and downloaders fetching public media through the backend, provided "as is". Only download content that is yours or that you have the right to save; you are responsible for how you use downloaded files. The tools are provided "as is" without warranties of any kind. Results — calculations, conversions, generated files — should be checked before you rely on them for legal, medical, financial or safety-critical decisions; estimators on this site are not official measurements.</p>` +
				`<p>You may use the tools for personal and commercial work and use their output freely. You agree not to use the site to break the law, infringe others' rights, impersonate real people, or attack, scrape abusively or disrupt the service.</p>` +
				`<p>To the maximum extent permitted by law, we are not liable for damages arising from use of the tools or their output. The source code is available under the AGPL-3.0 license on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p>` +
				`<p>Questions about these terms: <a href="mailto:contact@palv.org">contact@palv.org</a>.</p></section>`},
		"cookies": {"Cookie Policy — tools.palv.org", "Cookie policy for tools.palv.org: local storage, consent and advertising cookies.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Cookie Policy</span></nav><h1>Cookie Policy</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p>` +
				`<p>The tools themselves do not need cookies. Favorites, recent tools and your consent choice are kept in local storage on your device, not sent to us.</p>` +
				`<p>If advertising is enabled, Google AdSense and its partners may set cookies to serve ads, limit how often you see the same ad and measure performance. These cookies are only loaded after you accept in the consent banner. Declining keeps the site fully usable without advertising cookies.</p>` +
				`<p>You can withdraw consent by clearing this site's data in your browser, and manage ad personalization in your <a href="https://adssettings.google.com" rel="noopener">Google Ads settings</a>.</p></section>`},
		"ad-choices": {"Ad Choices — tools.palv.org", "Ad choices for tools.palv.org: current advertising status, consent, cookies and how to manage Google ad personalization.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Ad Choices</span></nav><h1>Ad Choices</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p>` +
				`<h3>Current status</h3><p>No advertising is active on tools.palv.org at the moment. The site is prepared for Google AdSense, but the ad code stays switched off until a publisher account is configured. Until then, no advertising cookies are loaded and no ad network receives data from this site.</p>` +
				`<h3>When advertising is switched on</h3><p>If advertising is enabled, Google AdSense and its partners may use cookies and similar technologies to serve ads, limit how often the same ad is shown, measure performance and, where allowed, personalize ads. Advertising scripts only load after acceptance in the consent banner. Declining keeps every tool fully usable without advertising cookies.</p>` +
				`<h3>Choices available</h3><p>Consent can be withdrawn at any time by clearing this site's data in the browser. Ad personalization across Google services is managed in <a href="https://adssettings.google.com" rel="noopener">Google Ads settings</a>, and the way Google uses data from partner sites is explained at <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">policies.google.com/technologies/partner-sites</a>. Site-level details are covered by the <a href="/privacy">Privacy Policy</a> and the <a href="/cookies">Cookie Policy</a>.</p>` +
				`<h3>Tools stay local</h3><p>Advertising choices do not change how the tools work. Text and files opened in the tools are processed in the browser and are not uploaded for advertising purposes.</p></section>`},
		"privacy-choices": {"Your Privacy Choices — tools.palv.org", "Your privacy choices on tools.palv.org: no sale or sharing of personal data, no active advertising, local-only storage and how to exercise privacy rights.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Your Privacy Choices</span></nav><h1>Your Privacy Choices</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p>` +
				`<h3>No sale or sharing of personal data</h3><p>tools.palv.org does not sell personal data and does not share personal data for cross-context behavioral advertising. There is no data broker, no audience segment and no profile built from tool use.</p>` +
				`<h3>No active advertising</h3><p>No advertising is active on this site at the moment, so no advertising network receives data from a visit. If advertising is switched on later, it only loads after consent, and the choices are explained on the <a href="/ad-choices">Ad Choices</a> page.</p>` +
				`<h3>What stays on the device</h3><p>Almost every tool runs entirely in the browser: text typed and files opened are processed locally and never uploaded. Favorites, recently used tools and any consent choice are kept in the browser's local storage, never sent to a server, and can be cleared at any time in the browser settings. Downloader pages send only the public link pasted, so the backend can fetch the media; pasted links are not kept beyond standard server logs.</p>` +
				`<h3>Cookies</h3><p>The tools need no cookies. Hosting and CDN logs hold standard technical data such as IP address and requested page, used for security and reliability. Details are covered by the <a href="/privacy">Privacy Policy</a> and the <a href="/cookies">Cookie Policy</a>.</p>` +
				`<h3>Exercising privacy rights</h3><p>Access, correction and deletion requests, and any privacy question, go to <a href="mailto:contact@palv.org">contact@palv.org</a>. Because tool contents never leave the device, there is usually nothing stored to retrieve or delete beyond technical logs.</p></section>`},
		"sustainability": {"Sustainability — tools.palv.org", "How tools.palv.org is built to stay light: tools run in the browser, a small Go server, CDN-cached assets and no uploads.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Sustainability</span></nav><h1>Sustainability</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p>` +
				`<p>tools.palv.org is designed to do as little server work as possible. That is the whole sustainability approach here: fewer requests, smaller pages and no heavy processing per visit. No certification is claimed and no carbon figure is published, because none has been measured or audited.</p>` +
				`<h3>Tools run on the device</h3><p>Almost every tool runs entirely in the browser. Text typed and files opened are processed locally, so there is no upload, no server-side conversion job and no storage of user files. The exception is the downloader pages, where the backend fetches a public media file for the pasted link; nothing is kept after the download.</p>` +
				`<h3>A small server</h3><p>The site itself is a single lightweight Go program serving server-rendered pages from a small container, instead of a stack of application servers and databases. There is no database behind the tools: favorites and recent tools live in the browser's local storage.</p>` +
				`<h3>Light pages, cached assets</h3><p>Pages are plain HTML with a small shared stylesheet and script, no web fonts and no framework runtime shipped to the browser. Static assets are versioned and served through a CDN with long cache lifetimes, so repeat visits download very little. Search runs against a static index in the browser instead of querying a server.</p>` +
				`<h3>What is not claimed</h3><p>The hosting and CDN providers publish their own energy and emissions reporting; this site does not repeat those numbers as its own and holds no green certification. If a measured footprint is ever published here, it will state how it was measured.</p>` +
				`<h3>Contact</h3><p>Questions about how the site is built: <a href="mailto:contact@palv.org">contact@palv.org</a>. The source code is open on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p></section>`},
		"accessibility": {"Accessibility — tools.palv.org", "Accessibility on tools.palv.org: keyboard use, visible focus, contrast, screen readers, known limitations and how to report a barrier.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Accessibility</span></nav><h1>Accessibility</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p>` +
				`<p>tools.palv.org aims to be usable with a keyboard, a screen reader, browser zoom and touch, on small and large screens. Accessibility is treated as part of whether a tool works, not as decoration. This page states what is in place and what is known to fall short; no formal conformance certification is claimed.</p>` +
				`<h3>Keyboard</h3><p>Every tool can be reached and operated with the keyboard: links, inputs and buttons follow the visual order, a skip-to-content link is the first stop on each page, and the search box has a keyboard shortcut. Focus is shown with a visible outline instead of being removed.</p>` +
				`<h3>Screen readers and structure</h3><p>Pages use real headings, landmarks, labels on inputs and buttons, and breadcrumb navigation, so assistive technology can announce where things are. Decorative icons are hidden from screen readers and informative ones carry a text label. Tool results are plain text that can be selected and copied.</p>` +
				`<h3>Contrast, motion and zoom</h3><p>Text is set in light colors on a dark background with contrast kept readable for body text and links, and layout survives browser zoom and narrow screens without horizontal scrolling. Animation is minimal, and the site respects the reduced-motion setting of the operating system.</p>` +
				`<h3>Known limitations</h3><p>Some tools are visual by nature — color pickers, image editors, games and drawing tools — and cannot offer an equivalent non-visual experience; their numeric inputs and text outputs remain usable. A few third-party embeds and downloaded files are outside this site's control. Older assistive technology may not handle every modern browser feature the search and prefetch use, though the tools themselves stay plain HTML forms.</p>` +
				`<h3>Reporting a barrier</h3><p>If a tool cannot be used with assistive technology, the barrier can be reported to <a href="mailto:contact@palv.org">contact@palv.org</a> with the tool name, the device and assistive technology used, and what blocked the task. Code-level reports can also be opened on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p></section>`},
		"trademarks": {"Trademarks — tools.palv.org", "Trademark notice for tools.palv.org: the palv logo, the p symbol and the palv name are trademarks of P.A. LLC and are not covered by the AGPL-3.0 code license.",
			`<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Trademarks</span></nav><h1>Trademarks</h1></div><section class="sec desc">` +
				`<p>Last updated: ` + lastmod + `.</p>` +
				`<p>© ` + fmt.Sprint(time.Now().Year()) + ` P.A. LLC. The <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> logo, the <img class="inline-p" src="` + asset("p.svg") + `" alt="p"> symbol, the <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> name and the visual identity of this site are trademarks and brand assets of P.A. LLC.</p>` +
				`<h3>Code license is not a brand license</h3><p>The source code of tools.palv.org is available under the GNU Affero General Public License v3.0 (AGPL-3.0), with a separate commercial license available by agreement. That license covers the code only. It does not grant any right, express or implied, to use the <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> logo, the <img class="inline-p" src="` + asset("p.svg") + `" alt="p"> symbol, the <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> name or any confusingly similar mark, name, logo or trade dress.</p>` +
				`<h3>Use that needs written authorization</h3><p>Prior written authorization from P.A. LLC is required to use these marks on a website, app, product, service, domain name, social account, advertisement or merchandise, to modify or redraw them, or to present a fork, mirror or derivative work as if it were <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> or endorsed by <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv">. Anyone running a modified copy under AGPL-3.0 must remove or replace the <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> logo and the <img class="inline-p" src="` + asset("p.svg") + `" alt="p"> symbol and use a distinct name and identity.</p>` +
				`<h3>Fair nominative use</h3><p>Truthful references are fine: naming <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> or tools.palv.org in articles, reviews, documentation, compatibility notes and links, as long as the reference does not suggest sponsorship, partnership or endorsement and does not use the logo as the identity of another product or service.</p>` +
				`<h3>Third-party marks</h3><p>Names, logos and icons of third parties shown on this site, including platform names on downloader pages and the AdChoices and Your Privacy Choices symbols, belong to their respective owners. Their appearance here is for identification and user-choice purposes only and does not imply endorsement.</p>` +
				`<h3>Authorization requests</h3><p>Requests to use the <img class="inline-logo" src="` + asset("palv.svg") + `" alt="palv"> marks, and reports of confusing use, go to <a href="mailto:contact@palv.org">contact@palv.org</a> with a description of the intended use, where it would appear and for how long. No use is authorized until written permission is received.</p></section>`},
	}
	for slug, sp := range staticPages {
		slug, sp := slug, sp
		mux.HandleFunc("/"+slug, func(w http.ResponseWriter, r *http.Request) {
			writeHTML(w, page(sp.title, sp.desc, "https://tools.palv.org/"+slug, "", "", sp.body))
		})
	}
	mux.HandleFunc("/ads.txt", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain")
		if adsTxtLine != "" {
			fmt.Fprintln(w, adsTxtLine)
		} else {
			fmt.Fprintln(w, "# ads.txt — no advertising partner configured yet")
		}
	})
	mux.HandleFunc("/manifest.webmanifest", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/manifest+json")
		fmt.Fprint(w, `{"name":"tools.palv.org","short_name":"tools","start_url":"/","display":"standalone","background_color":"#f5f5f5","theme_color":"#1b1b1b","icons":[{"src":"/static/p.svg","sizes":"any","type":"image/svg+xml"}]}`)
	})
	llms := func(full bool) string {
		var b strings.Builder
		b.WriteString("# tools.palv.org\n\n")
		b.WriteString(fmt.Sprintf("> %d free online tools. Most run entirely in the visitor's browser (text, image, code, color, PDF, calculators, games); downloader pages fetch public media through a self-hosted resolver. No sign-up.\n\n", len(tools)))
		b.WriteString("## Featured\n\n")
		for _, slug := range []string{"tiktok-downloader", "instagram-downloader", "twitter-downloader", "facebook-downloader", "twitch-clip-downloader", "vimeo-downloader", "fancy-text-generator", "case-converter", "word-counter", "json-formatter", "qr-code-generator", "images-to-pdf"} {
			if t, ok := bySlug[slug]; ok {
				d := ""
				if desc := descriptions[slug]; desc != nil {
					d = desc.Meta
				}
				b.WriteString(fmt.Sprintf("- [%s](https://tools.palv.org/%s): %s\n", t.Name, slug, d))
			}
		}
		b.WriteString("\n## Categories\n\n")
		for _, c := range categories {
			n := 0
			for _, t := range tools {
				if t.Category == c {
					n++
				}
			}
			b.WriteString(fmt.Sprintf("- [%s tools](https://tools.palv.org/category/%s): %d tools\n", c, catSlug[c], n))
		}
		if full {
			b.WriteString("\n## All tools\n\n")
			for _, c := range categories {
				b.WriteString("### " + c + "\n\n")
				for _, t := range tools {
					if t.Category != c {
						continue
					}
					d := ""
					if desc := descriptions[t.Slug]; desc != nil {
						d = desc.Meta
					}
					b.WriteString(fmt.Sprintf("- [%s](https://tools.palv.org/%s): %s\n", t.Name, t.Slug, d))
				}
				b.WriteString("\n")
			}
		}
		b.WriteString("\n## Site\n\n")
		b.WriteString("- [About](https://tools.palv.org/about)\n- [Contact](https://tools.palv.org/contact)\n- [Privacy](https://tools.palv.org/privacy)\n- [Terms](https://tools.palv.org/terms)\n- [Cookies](https://tools.palv.org/cookies)\n- [Ad Choices](https://tools.palv.org/ad-choices)\n- [Your Privacy Choices](https://tools.palv.org/privacy-choices)\n- [Credits](https://tools.palv.org/credits)\n- [Sustainability](https://tools.palv.org/sustainability)\n- [Accessibility](https://tools.palv.org/accessibility)\n- [Trademarks](https://tools.palv.org/trademarks)\n")
		b.WriteString("- [Sitemap](https://tools.palv.org/sitemap.xml)\n- [Full tool list for LLMs](https://tools.palv.org/llms-full.txt)\n")
		b.WriteString("- [Source code](https://github.com/P-A-1111/tools.palv.org): AGPL-3.0 licensed\n")
		return b.String()
	}
	mux.HandleFunc("/api/download", downloadProxy)
	mux.HandleFunc("/llms.txt", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Cache-Control", "public, max-age=3600")
		fmt.Fprint(w, llms(false))
	})
	mux.HandleFunc("/llms-full.txt", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Cache-Control", "public, max-age=3600")
		fmt.Fprint(w, llms(true))
	})
	mux.HandleFunc("/index.json", func(w http.ResponseWriter, r *http.Request) {
		type item struct {
			N string `json:"n"`
			S string `json:"s"`
			C string `json:"c"`
			K string `json:"k,omitempty"`
		}
		items := make([]item, len(tools))
		for i, t := range tools {
			items[i] = item{t.Name, t.Slug, t.Category, toolKeywords[t.Slug]}
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "public, max-age=3600")
		json.NewEncoder(w).Encode(items)
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" {
			hub(w, r)
			return
		}
		if r.URL.Path == "/categories" {
			categoriesPage(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/category/") {
			if cat, ok := slugCat[strings.TrimPrefix(r.URL.Path, "/category/")]; ok {
				categoryPage(w, r, cat)
				return
			}
		}
		slug := strings.Trim(r.URL.Path, "/")
		if t, ok := bySlug[slug]; ok && !strings.Contains(slug, "/") {
			toolPage(w, r, t)
			return
		}
		if dest, ok := redirects[slug]; ok && !strings.Contains(slug, "/") {
			if dest == "410" {
				w.WriteHeader(410)
				writeHTML(w, page("Removed — tools.palv.org", "This tool was removed in a quality cleanup.", "https://tools.palv.org/",
					"", `<meta name="robots" content="noindex">`, `<section class="hero hero-unit"><h1>Removed</h1><p>That tool did not make the quality cut and was removed.</p><a class="btn btn-p" href="/">Browse the tools that stayed</a></section>`))
				return
			}
			http.Redirect(w, r, dest, http.StatusMovedPermanently)
			return
		}
		w.WriteHeader(404)
		writeHTML(w, page("Not found — tools.palv.org", "Tool not found.", "https://tools.palv.org/",
			"", `<meta name="robots" content="noindex">`, `<section class="hero hero-unit"><h1>Not found</h1><p>That tool does not exist yet.</p><a class="btn btn-p" href="/">Browse all tools</a></section>`))
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "9460"
	}
	log.Printf("tools-palv: %d tools on :%s", len(tools), port)
	log.Fatal(http.ListenAndServe("127.0.0.1:"+port, gzipWrap(mux)))
}
