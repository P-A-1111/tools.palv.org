package main

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

//go:embed static data/tools.json data/descriptions-*.json data/redirects.json data/guides.json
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
const assetV = "20261217ab"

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

// Downloaders stay reachable by direct link only: excluded from the
// home, featured, categories, search index, sitemap and llms lists,
// noindex on their pages, and AdSense never loads on them.
func isDownloader(t *Tool) bool { return t.Category == "Downloaders" }
func visibleCount() int {
	n := 0
	for i := range tools {
		if !isDownloader(&tools[i]) {
			n++
		}
	}
	return n
}

// Advertica is stored but disabled by default. Set
// ADVERTICA_ENABLED=1 in the server environment to reactivate the
// preserved placements below; while off, no slot is rendered and
// the responsive.js loader is never injected. When on, the loader
// still runs only after affirmative targeted-advertising consent,
// no opt-out, no GPC.
var adverticaEnabled = os.Getenv("ADVERTICA_ENABLED") == "1"

const adverticaLeaderboard = `<ins style="width:728px;height:90px" data-width="728" data-height="90" class="j54b0dd76d7" data-domain="//data527.click" data-affquery="/1d568e6386c86f008ef7/54b0dd76d7/?placementName=tools_palv_org"></ins>`
const adverticaBox = `<ins style="width:300px;height:250px" data-width="300" data-height="250" class="w6e1aab1709" data-domain="//data527.click" data-affquery="/bb69b4479b70dc3658f7/6e1aab1709/?placementName=tools_palv_org"></ins>`

func adSlot() string {
	if !adverticaEnabled {
		return ""
	}
	return `<div class="ad-slot advertica advertica-leaderboard" aria-label="Advertisement"><span class="ad-label">Advertisement</span>` + adverticaLeaderboard + `</div>`
}

func adBox() string {
	if !adverticaEnabled {
		return ""
	}
	return `<div class="ad-slot advertica advertica-box" aria-label="Advertisement"><span class="ad-label">Advertisement</span>` + adverticaBox + `</div>`
}

// Side rails: Advertica 300x250 boxes stacked two high on very
// wide screens only, inert until consent loads responsive.js.
func adRail(side string) string {
	if !adverticaEnabled {
		return ""
	}
	box := `<div class="advertica advertica-rail-box" aria-label="Advertisement"><span class="ad-label">Advertisement</span>` + adverticaBox + `</div>`
	return `<aside class="ad-rail ad-rail-` + side + `" aria-label="Advertisement">` + box + box + `</aside>`
}

// Consent banner: always shown to undecided visitors, even while no
// advertising partner is active. The choice is shared across
// *.palv.org via the palv-consent cookie (Domain=.palv.org, 180 days)
// and mirrored in localStorage under the same key and value. AdSense
// only loads when a publisher ID is configured AND targeted
// advertising was accepted AND the visitor is not opted out AND no
// Global Privacy Control signal is present, so no advertising cookie
// is set before acceptance. GPC forces ads off / opt-out on and the
// banner never asks a GPC visitor to accept targeted advertising.
func consentScript(monetag, libtl bool) string {
	adsID := adsenseID
	if monetag {
		adsID = ""
	}
	partnerNote := "Monetag vignette runs on downloader pages and the Monetag rewarded SDK runs on the home and downloader pages; both load only after you accept targeted advertising below."
	if adverticaEnabled {
		partnerNote = "Advertica banners run on tools pages, Monetag vignette runs on downloader pages, and the Monetag rewarded SDK runs on the home and downloader pages; all load only after you accept targeted advertising below."
	}
	flag := func(on bool) string {
		if on {
			return "1"
		}
		return "0"
	}
	return `<div id="palv-consent-banner" class="consent cookie-consent" data-cookie-consent="true" data-advertica="` + flag(adverticaEnabled) + `" data-monetag="` + flag(monetag) + `" data-libtl="` + flag(libtl) + `" data-adsense-id="` + esc(adsID) + `" role="dialog" aria-modal="false" aria-label="Cookie consent" aria-labelledby="palv-consent-title" aria-describedby="palv-consent-text" tabindex="-1">` +
		`<h2 id="palv-consent-title">Cookie consent and privacy choices</h2>` +
		`<p id="palv-consent-text">We use cookies for analytics and, only with your consent, targeted advertising &mdash; the sale or sharing of personal information for cross-context behavioral advertising. ` + partnerNote +
		` Content you enter into a tool is never shared for advertising. <a href="https://palv.org/privacy">Privacy</a> &middot; <a href="https://palv.org/cookies">Cookies</a> &middot; <a href="https://palv.org/privacy-choices">Your Privacy Choices</a></p>` +
		`<p id="palv-consent-gpc" class="consent-gpc" hidden>Your Global Privacy Control signal is honored: targeted advertising is off, you are opted out of sale/sharing, and we will not ask you to accept targeted advertising.</p>` +
		`<div id="palv-consent-custom" class="consent-custom" hidden>` +
		`<label class="consent-opt" for="palv-consent-analytics"><input type="checkbox" id="palv-consent-analytics"><span><b>Analytics</b><small>Cookies that help measure visits and which tools are used.</small></span></label>` +
		`<label class="consent-opt" for="palv-consent-ads"><input type="checkbox" id="palv-consent-ads"><span><b>Targeted advertising</b><small>Sale or sharing of personal information for cross-context behavioral advertising.</small><small id="palv-consent-ads-gpc" hidden>Off &mdash; your Global Privacy Control signal is honored.</small></span></label>` +
		`</div>` +
		`<div class="consent-actions">` +
		`<button class="btn" id="palv-consent-accept" type="button">Accept all</button>` +
		`<button class="btn" id="palv-consent-reject" type="button">Reject all</button>` +
		`<button class="btn" id="palv-consent-customize" type="button" aria-expanded="false" aria-controls="palv-consent-custom">Customize</button>` +
		`<button class="btn" id="palv-consent-save" type="button" hidden>Save choices</button>` +
		`</div></div>` +
		`<script data-cfasync="false" src="` + asset("consent.js") + `?v=` + assetV + `"></script>`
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

type GuideSection struct {
	Heading    string   `json:"heading"`
	Paragraphs []string `json:"paragraphs"`
}
type Guide struct {
	Slug        string         `json:"slug"`
	Title       string         `json:"title"`
	Description string         `json:"description"`
	Category    string         `json:"category"`
	Author      string         `json:"author"`
	Date        string         `json:"date"`
	Updated     string         `json:"updated"`
	Intro       string         `json:"intro"`
	Sections    []GuideSection `json:"sections"`
	Steps       []string       `json:"steps"`
	Example     struct {
		Title string `json:"title"`
		Body  string `json:"body"`
	} `json:"example"`
	Mistakes []string    `json:"mistakes"`
	FAQ      [][2]string `json:"faq"`
	Related  []string    `json:"related"`
}

var guides []Guide
var guideBySlug = map[string]*Guide{}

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
	popular := []string{"fancy-text-generator", "case-converter", "uuid-generator", "qr-code-generator",
		"word-counter", "json-formatter", "qr-code-generator", "images-to-pdf"}
	var pop strings.Builder
	for _, slug := range popular {
		if t, ok := bySlug[slug]; ok {
			pop.WriteString(`<a href="/` + slug + `">` + esc(t.Name) + `</a>`)
		}
	}
	topCats := []string{"Text", "Image", "PDF", "Coding", "Encode & Decode", "Audio & Music", "Games & Random"}
	var cats strings.Builder
	for _, c := range topCats {
		if slug, ok := catSlug[c]; ok {
			cats.WriteString(`<a href="/category/` + slug + `">` + esc(c) + `</a>`)
		}
	}
	return `<footer data-pagefind-ignore><div class="foot-grid">` +
		`<div class="foot-brand"><a class="brand" href="/"><img src="https://static.palv.org/brand/p.svg" alt="palv logo">tools</a>` +
		`<p>` + fmt.Sprint(visibleCount()) + ` free tools. Most run entirely in your browser. No sign-up.</p>` +
		`<p class="foot-note">Open source on <a href="` + githubURL + `" rel="noopener">GitHub</a>.</p></div>` +
		`<nav class="foot-col" aria-label="Popular tools"><h2>Popular tools</h2>` + pop.String() + `</nav>` +
		`<nav class="foot-col" aria-label="Categories"><h2>Categories</h2>` + cats.String() +
		`<a href="/categories">All categories</a><a href="/guides">Guides</a></nav>` +
		`</div><nav class="foot-legal" aria-label="Site"><a class="foot-palv" href="https://palv.org" aria-label="palv"><img src="https://static.palv.org/brand/palv.svg" alt="palv" height="26"></a>` +
		`<a href="https://palv.org/about"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/></svg>About</a><a href="https://palv.org/contact"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>Contact</a><a href="https://palv.org/privacy"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>Privacy</a>` +
		`<a href="https://palv.org/terms"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>Terms</a><a href="https://palv.org/cookies"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 12.2A8.5 8.5 0 1 1 11.8 3.5a3.2 3.2 0 0 0 3.4 3.4 3.2 3.2 0 0 0 5.3 5.3z"/><circle cx="8.5" cy="10" r=".7" fill="currentColor"/><circle cx="12" cy="15.5" r=".7" fill="currentColor"/><circle cx="16" cy="13" r=".7" fill="currentColor"/></svg>Cookies</a><a href="https://palv.org/credits#tools.palv.org"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5"/><path d="m8.8 13.2-1.6 7 4.8-2.7 4.8 2.7-1.6-7"/><path d="m12 6.2 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke="none"/></svg>Credits</a>` +
		`<a href="https://palv.org/ad-choices">AdChoices <img class="adchoices" src="https://static.palv.org/brand/adchoices.png" alt="AdChoices" width="14" height="15"></a>` +
		`<a href="https://palv.org/privacy-choices">Your Privacy Choices <img class="privacychoices" src="https://static.palv.org/brand/privacy-choices.svg" alt="Your Privacy Choices" width="32" height="15"></a>` +
		`<button type="button" id="cookie-preferences"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>Cookie preferences</button>` +
		`<a href="https://palv.org/sustainability"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19C5 10 12 4 20 4c0 8-5 15-14 15"/><path d="M5 19c3-6 7-10 12-12"/></svg>Sustainability</a>` +
		`<a href="https://palv.org/accessibility"><svg class="foot-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="4.2" r="2"/><path d="M20.8 8.2c-2.8.7-5.7 1-8.8 1s-6-.3-8.8-1l-.5 2c2.4.6 4.8 1 7.3 1.1v3.2l-2.7 6.4 1.9.8 2.8-6 2.8 6 1.9-.8-2.7-6.4v-3.2c2.5-.1 4.9-.5 7.3-1.1z"/></svg>Accessibility</a>` +
		`<a href="/sitemap.xml"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/></svg>Sitemap</a>` +
		`<a href="/llms.txt"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 8V4M8 4h8"/><circle cx="9.5" cy="13" r=".7" fill="currentColor"/><circle cx="14.5" cy="13" r=".7" fill="currentColor"/><path d="M9.5 16.5h5"/></svg>llms.txt</a>` +
		`<a href="/llms-full.txt"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>llms-full.txt</a>` +
		`</nav><div class="foot-trees"><div data-widget-type="tree-counter" data-tree-nation-code="c8d9a132bdca5534" data-lang="en" data-theme="dark"></div></div>` +
		`<script src="https://widgets.tree-nation.com/js/widgets/v3/widgets.min.js" defer></script>` +
		`<div class="foot-bar"><p class="foot-copy">© ` + fmt.Sprint(time.Now().Year()) + ` P.A. LLC. The <img class="inline-logo" src="https://static.palv.org/brand/palv.svg" alt="palv"> logo, the <img class="inline-p" src="https://static.palv.org/brand/p.svg" alt="p"> symbol and the <img class="inline-logo" src="https://static.palv.org/brand/palv.svg" alt="palv"> name are trademarks of P.A. LLC. They may not be used, copied, modified or presented in a way that suggests endorsement by <img class="inline-logo" src="https://static.palv.org/brand/palv.svg" alt="palv"> without prior written authorization. The source code of this site is licensed under AGPL-3.0, but that license does not grant any right to use the <img class="inline-logo" src="https://static.palv.org/brand/palv.svg" alt="palv"> logo, the <img class="inline-p" src="https://static.palv.org/brand/p.svg" alt="p"> symbol or any other <img class="inline-logo" src="https://static.palv.org/brand/palv.svg" alt="palv"> brand asset. <a href="https://palv.org/trademarks">Learn more</a>.</p>` +
		`<span>Most tools run in your browser</span>` +
		`<button class="foot-top" id="to-top" type="button">Back to top ↑</button></div></footer>`
}

func page(title, desc, canonical, bodyAttrs, headExtra, body string) string {
	return pageAds(title, desc, canonical, bodyAttrs, headExtra, body, false, false)
}
func pageAds(title, desc, canonical, bodyAttrs, headExtra, body string, monetag, libtl bool) string {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
		`<meta name="viewport" content="width=device-width,initial-scale=1">` +
		`<title>` + esc(title) + `</title>` +
		`<meta name="description" content="` + esc(desc) + `">` +
		`<link rel="canonical" href="` + canonical + `">` +
		`<meta property="og:title" content="` + esc(title) + `">` +
		`<meta property="og:description" content="` + esc(desc) + `">` +
		`<meta property="og:type" content="website">` +
		`<meta property="og:url" content="` + canonical + `">` +
		`<meta property="og:image" content="https://static.palv.org/brand/p.svg">` +
		`<meta name="twitter:card" content="summary">` +
		`<meta name="twitter:title" content="` + esc(title) + `">` +
		`<meta name="twitter:description" content="` + esc(desc) + `">` +
		`<link rel="icon" href="https://static.palv.org/brand/p.svg" type="image/svg+xml">` +
		`<link rel="manifest" href="/manifest.webmanifest">` +
		`<link rel="stylesheet" href="` + asset("vendor/bootstrap-2.3.2.css") + `?v=` + assetV + `">` +
		`<link rel="stylesheet" href="` + asset("vendor/bootstrap-responsive-2.3.2.css") + `?v=` + assetV + `">` +
		`<link rel="stylesheet" href="` + asset("style.css") + `?v=` + assetV + `">` + headExtra + `</head>` +
		`<body ` + bodyAttrs + `>` +
		`<a class="skip" href="#main">Skip to content</a>` +
		`<header class="top navbar navbar-inverse" data-pagefind-ignore><div class="top-inner"><a class="brand" href="/" aria-label="tools home"><img src="https://static.palv.org/brand/p.svg" alt="palv logo"><span>tools</span></a>` +
		`<nav class="top-nav" aria-label="Main"><a href="/#featured">Featured</a><a href="/categories">Categories</a><a href="/guides">Guides</a><a href="/?saved=1">Saved</a></nav>` +
		`<form class="top-search" action="/" method="get" role="search">` +
		`<svg class="search-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>` +
		`<input id="top-q" type="search" name="q" aria-label="Search tools" placeholder="Search tools" autocomplete="off" aria-haspopup="dialog" aria-controls="search-popup"><kbd aria-hidden="true">/</kbd></form>` +
		`<button class="burger btn btn-navbar" id="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="top-menu"><span class="icon-bar"></span><span class="icon-bar"></span><span class="icon-bar"></span></button>` +
		`<nav class="top-menu" id="top-menu" aria-label="Main" hidden>` +
		`<a href="/#featured">Featured</a><a href="/categories">Categories</a><a href="/guides">Guides</a><a href="/?saved=1">Saved</a>` +
		`<a href="https://palv.org/about"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor"/></svg>About</a><a href="https://palv.org/contact"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>Contact</a><a href="https://palv.org/privacy"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="m9 12 2 2 4-4"/></svg>Privacy</a><a href="https://palv.org/terms"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/></svg>Terms</a><a href="https://palv.org/credits#tools.palv.org"><svg class="foot-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5"/><path d="m8.8 13.2-1.6 7 4.8-2.7 4.8 2.7-1.6-7"/><path d="m12 6.2 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="currentColor" stroke="none"/></svg>Credits</a>` +
		`<a href="` + githubURL + `" rel="noopener">GitHub</a></nav></div></header>` +
		`<div class="search-overlay" id="search-overlay" hidden><div class="search-popup" id="search-popup" role="dialog" aria-modal="true" aria-label="Search tools">` +
		`<div class="search-popup-head"><svg class="search-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>` +
		`<input id="popup-q" type="search" aria-label="Search tools" placeholder="Search tools" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="search-results" aria-activedescendant="">` +
		`<button class="search-close" id="search-close" type="button" aria-label="Close search">Esc</button></div>` +
		`<div class="search-results" id="search-results" role="listbox" aria-label="Search results"></div>` +
		`<div class="search-hint"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>` +
		`</div></div>` +
		`<div class="content-wrap">` + adRail("l") + `<main id="main" data-pagefind-body>` + body + `</main>` + adRail("r") + `</div>` +
		footerHTML() + consentScript(monetag, libtl) +
		prefetchScripts() +
		`<script src="` + asset("site.js") + `?v=` + assetV + `" defer></script>` +
		`</body></html>`
}

func guideCards(limit int) string {
	var cards []string
	for i := range guides {
		if limit > 0 && len(cards) >= limit {
			break
		}
		g := &guides[i]
		cards = append(cards, `<a class="card guide-card" href="/guides/`+g.Slug+`"><span class="label label-info">`+esc(g.Category)+`</span><b>`+esc(g.Title)+`</b><span>`+esc(g.Description)+`</span><small>`+esc(g.Author)+` &middot; <time datetime="`+esc(g.Date)+`">`+esc(g.Date)+`</time></small></a>`)
	}
	return strings.Join(cards, "")
}

func guidesPage(w http.ResponseWriter, r *http.Request) {
	ld := `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Blog","name":"tools.palv.org guides","url":"https://tools.palv.org/guides","description":"Practical guides to text, image, code, PDF and privacy tasks, written around free browser tools."}</script>`
	body := `<section class="home-head"><div class="home-title"><h1>Guides</h1>` +
		`<p>Practical, worked-through guides to common text, image, code, PDF and privacy tasks. Each guide links the free browser tools that do the job, with examples, limits and mistakes to avoid.</p></div></section>` +
		adSlot() +
		`<section class="sec"><div class="grid guide-grid">` + guideCards(0) + `</div></section>` + adBox()
	writeHTML(w, pageAds("Guides — practical how-tos | tools.palv.org",
		"Practical guides to text, image, code, PDF and privacy tasks, with worked examples and free browser tools for each step.",
		"https://tools.palv.org/guides", "", ld, body, false, false))
}

func guidePage(w http.ResponseWriter, r *http.Request, g *Guide) {
	var b strings.Builder
	b.WriteString(`<article class="guide"><div class="crumb breadcrumb" data-pagefind-ignore><a href="/">tools</a> / <a href="/guides">Guides</a> / ` + esc(g.Category) + `</div>`)
	b.WriteString(`<h1>` + esc(g.Title) + `</h1><p class="guide-lede">` + esc(g.Description) + `</p>`)
	b.WriteString(`<p class="guide-byline">By ` + esc(g.Author) + ` &middot; Published <time datetime="` + esc(g.Date) + `">` + esc(g.Date) + `</time> &middot; Updated <time datetime="` + esc(g.Updated) + `">` + esc(g.Updated) + `</time></p>`)
	b.WriteString(adSlot())
	b.WriteString(`<p>` + esc(g.Intro) + `</p>`)
	for _, sec := range g.Sections {
		b.WriteString(`<h2>` + esc(sec.Heading) + `</h2>`)
		for _, para := range sec.Paragraphs {
			b.WriteString(`<p>` + esc(para) + `</p>`)
		}
	}
	if len(g.Steps) > 0 {
		b.WriteString(`<h2>Step by step</h2><ol>`)
		for _, step := range g.Steps {
			b.WriteString(`<li>` + esc(step) + `</li>`)
		}
		b.WriteString(`</ol>`)
	}
	if g.Example.Body != "" {
		b.WriteString(`<h2>` + esc(g.Example.Title) + `</h2><div class="guide-example"><p>` + esc(g.Example.Body) + `</p></div>`)
	}
	if len(g.Mistakes) > 0 {
		b.WriteString(`<h2>Common mistakes</h2><ul>`)
		for _, m := range g.Mistakes {
			b.WriteString(`<li>` + esc(m) + `</li>`)
		}
		b.WriteString(`</ul>`)
	}
	if len(g.FAQ) > 0 {
		b.WriteString(`<h2>FAQ</h2>`)
		for _, qa := range g.FAQ {
			b.WriteString(`<h3>` + esc(qa[0]) + `</h3><p>` + esc(qa[1]) + `</p>`)
		}
	}
	b.WriteString(adBox())
	var rel []string
	for _, slug := range g.Related {
		if t, ok := bySlug[slug]; ok && !isDownloader(t) {
			rel = append(rel, `<a class="card" href="/`+slug+`"><b>`+esc(t.Name)+`</b><span>`+esc(t.Category)+`</span></a>`)
		}
	}
	if len(rel) > 0 {
		b.WriteString(`<section class="sec"><h2>Tools used in this guide</h2><div class="grid">` + strings.Join(rel, "") + `</div></section>`)
	}
	var more []string
	for i := range guides {
		o := &guides[i]
		if o.Slug != g.Slug && o.Category == g.Category && len(more) < 3 {
			more = append(more, `<a class="card guide-card" href="/guides/`+o.Slug+`"><b>`+esc(o.Title)+`</b><span>`+esc(o.Description)+`</span></a>`)
		}
	}
	if len(more) > 0 {
		b.WriteString(`<section class="sec"><h2>More guides</h2><div class="grid">` + strings.Join(more, "") + `</div></section>`)
	}
	b.WriteString(`</article>`)
	ldObj := map[string]any{
		"@context": "https://schema.org", "@type": "Article",
		"headline": g.Title, "description": g.Description,
		"url":           "https://tools.palv.org/guides/" + g.Slug,
		"datePublished": g.Date, "dateModified": g.Updated,
		"author":           map[string]any{"@type": "Organization", "name": g.Author, "url": "https://palv.org/about"},
		"publisher":        map[string]any{"@type": "Organization", "name": "palv", "url": "https://palv.org"},
		"mainEntityOfPage": "https://tools.palv.org/guides/" + g.Slug,
	}
	ldJSON, _ := json.Marshal(ldObj)
	ld := `<meta property="og:type" content="article"><script type="application/ld+json">` + string(ldJSON) + `</script>`
	writeHTML(w, pageAds(g.Title+" | tools.palv.org guides", g.Description,
		"https://tools.palv.org/guides/"+g.Slug, "", ld, b.String(), false, false))
}

func hub(w http.ResponseWriter, r *http.Request) {
	var catLinks []string
	for _, c := range categories {
		if c == "Downloaders" {
			continue
		}
		n := 0
		for _, t := range tools {
			if t.Category == c {
				n++
			}
		}
		catLinks = append(catLinks, fmt.Sprintf(`<a class="card" href="/category/%s"><b>%s</b><span>%d tools</span></a>`, catSlug[c], esc(c), n))
	}
	ld := `<meta name="monetag" content="d19add91b227bb2670044e9b78746fd1">` +
		`<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"tools.palv.org","url":"https://tools.palv.org/","description":"Free browser tools that run entirely on your device.","sameAs":["https://github.com/P-A-1111/tools.palv.org"]}</script>`
	featured := []struct{ slug, label, cls string }{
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
	featuredHTML := `<section class="sec" id="featured"><div class="sec-head"><h2>Featured</h2></div><div class="grid">` + strings.Join(featCards, "") + `</div>` + `</section>`
	body := fmt.Sprintf(`<section class="home-head"><div class="home-title"><h1>Free online tools</h1>`+
		`<p>Text, image, code and PDF tools. Most run in your browser. No sign-up.</p></div>`+
		`<p class="home-meta"><b>%d</b><span>tools</span></p></section>`+
		`<div class="home-tools"><div class="chips" id="chips" aria-label="Filter by category"></div>`+
		`<p class="note" id="count" aria-live="polite"></p></div>`+
		`<input id="q" type="hidden" value="">`+
		featuredHTML+adSlot()+`<div id="results"></div>`+adBox()+
		`<section class="sec"><div class="sec-head"><h2>Guides</h2><a class="sec-link" href="/guides">All guides</a></div><div class="grid guide-grid">`+guideCards(6)+`</div></section>`+
		`<section class="sec"><div class="sec-head"><h2>Categories</h2><a class="sec-link" href="/categories">View all</a></div><div class="grid cat-grid">`+strings.Join(catLinks, "")+`</div></section>`+
		`<script src="`+asset("hub.js")+`?v=`+assetV+`" defer></script>`, visibleCount())
	writeHTML(w, pageAds("tools.palv.org — free browser tools",
		fmt.Sprintf("%d free online tools that run in your browser: text, image, code, color, games and more. Nothing is uploaded.", visibleCount()),
		"https://tools.palv.org/", "", ld, body, false, true))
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
	if t.Category == "Downloaders" {
		ld = `<meta name="robots" content="noindex,nofollow">` +
			`<meta name="monetag" content="d19add91b227bb2670044e9b78746fd1">` + ld
		if target := r.URL.Query().Get("url"); target != "" {
			if dt, _, ok := supportedDownloader(target); ok && dt.Slug == t.Slug {
				embed := "https://tools.palv.org/embed/preview.mp4?u=" + url.QueryEscape(target)
				ld += `<meta property="og:type" content="video.other">` +
					`<meta property="og:video" content="` + esc(embed) + `">` +
					`<meta property="og:video:secure_url" content="` + esc(embed) + `">` +
					`<meta property="og:video:type" content="video/mp4">` +
					`<meta property="og:video:width" content="720"><meta property="og:video:height" content="1280">` +
					`<meta name="twitter:card" content="player">` +
					`<meta name="twitter:player" content="` + esc(embed) + `">` +
					`<meta name="twitter:player:width" content="720"><meta name="twitter:player:height" content="1280">` +
					`<meta name="twitter:player:stream" content="` + esc(embed) + `">` +
					`<meta name="twitter:player:stream:content_type" content="video/mp4">`
			}
		}
	}
	body := `<div class="tool-head"><div class="crumb breadcrumb" data-pagefind-ignore><a href="/">tools</a> / <a href="/category/` + catSlug[t.Category] + `">` + esc(t.Category) + `</a></div>` +
		`<h1>` + esc(t.Name) + `</h1><p>` + esc(desc) + `</p>` +
		`<div class="row" data-pagefind-ignore><button class="btn" id="fav" type="button">☆ Save</button>` +
		`<button class="btn" id="share" type="button">Copy link</button></div></div>` +
		adSlot() + `<div class="panel well" id="app"></div>` + adBox() +
		aboutHTML + rel +
		`<script>window.TOOL=` + string(toolJSON) + `;window.TOOLS_JWT=` + fmt.Sprintf("%q", issueJWT()) + `;window.TOOLS_TURNSTILE_SITE_KEY=` + fmt.Sprintf("%q", os.Getenv("TURNSTILE_SITE_KEY")) + `;window.TOOLS_ADVERTICA=` + fmt.Sprintf("%t", adverticaEnabled) + `</script>` +
		toolScripts(t)
	writeHTML(w, pageAds(t.Name+" — Free Online Tool | tools.palv.org", desc, "https://tools.palv.org/"+t.Slug,
		`data-slug="`+t.Slug+`"`, ld, body, t.Category == "Downloaders", t.Category == "Downloaders"))
}

// toolScripts: every downloader page loads the same single global
// bundle (base helpers + downloader family + auto-mount), cached
// immutably under its versioned URL, instead of per-page scripts.
// Only the small inline TOOL/JWT/Turnstile config differs per page.
func toolScripts(t *Tool) string {
	if t.Family == "download" {
		return `<script src="/static/downloaders.js?v=` + assetV + `"></script>`
	}
	return `<script src="` + asset("base.js") + `?v=` + assetV + `"></script>` +
		`<script src="` + asset("families/"+t.Family+".js") + `?v=` + assetV + `"></script>` +
		`<script>ToolFamilies[` + fmt.Sprintf("%q", t.Family) + `].mount(document.getElementById('app'),window.TOOL)</script>`
}

var downloaderBundle []byte

func serveDownloaderBundle(w http.ResponseWriter, r *http.Request) {
	if downloaderBundle == nil {
		base, _ := assets.ReadFile("static/base.js")
		dl, _ := assets.ReadFile("static/families/download.js")
		downloaderBundle = append(append(append(base, '\n'), dl...),
			[]byte("\nToolFamilies.download.mount(document.getElementById('app'),window.TOOL);\n")...)
	}
	w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	w.Write(downloaderBundle)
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
	if cat == "Downloaders" {
		ld = `<meta name="robots" content="noindex,nofollow">` + ld
	}
	writeHTML(w, page(cat+" Tools — Free Online | tools.palv.org", desc,
		"https://tools.palv.org/category/"+catSlug[cat], "", ld, body))
}

func categoriesPage(w http.ResponseWriter, r *http.Request) {
	var items []string
	for _, c := range categories {
		if c == "Downloaders" {
			continue
		}
		n := 0
		for _, t := range tools {
			if t.Category == c {
				n++
			}
		}
		items = append(items, fmt.Sprintf(`<a class="card" href="/category/%s"><b>%s</b><span>%d tools</span></a>`, catSlug[c], esc(c), n))
	}
	body := `<div class="tool-head"><nav class="crumb" aria-label="Breadcrumb"><a href="/">tools</a> / <span aria-current="page">Categories</span></nav>` +
		`<h1>Categories</h1><p>Browse all ` + fmt.Sprint(visibleCount()) + ` tools by category. Every tool runs in your browser.</p></div>` +
		`<section class="sec"><div class="grid">` + strings.Join(items, "") + `</div></section>`
	writeHTML(w, page("Tool Categories — tools.palv.org",
		fmt.Sprintf("Browse %d free browser tools by category: text, image, code, color, games and more.", visibleCount()),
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
		w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		// Ad partners (Advertica, Monetag/libtl), Turnstile, Vidstack,
		// Tree-Nation and downloader previews load from third-party
		// HTTPS origins that rotate, so subresource directives allow
		// https: while object/base/frame-ancestors stay locked down.
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' https: 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; style-src 'self' https: 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self' https: data:; connect-src 'self' https: wss:; media-src 'self' https: data: blob:; frame-src https:; child-src https: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self' https:; frame-ancestors 'self'; upgrade-insecure-requests")
		if strings.HasSuffix(r.URL.Path, ".xml.gz") || !strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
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
var turnstileSecret = os.Getenv("TURNSTILE_SECRET")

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
	// Turnstile: enforced only when the server has a secret
	// configured (TURNSTILE_SECRET + TURNSTILE_SITE_KEY env).
	// The token never reaches the resolver backend.
	if turnstileSecret != "" && !validCaptchaCookie(r) {
		var payload map[string]any
		if json.Unmarshal(body, &payload) != nil {
			w.WriteHeader(400)
			return
		}
		token, _ := payload["turnstileToken"].(string)
		delete(payload, "turnstileToken")
		form := url.Values{"secret": {turnstileSecret}, "response": {token}}
		vres, verr := http.PostForm("https://challenges.cloudflare.com/turnstile/v0/siteverify", form)
		ok := false
		if verr == nil {
			var verdict struct {
				Success bool `json:"success"`
			}
			json.NewDecoder(io.LimitReader(vres.Body, 8192)).Decode(&verdict)
			vres.Body.Close()
			ok = verdict.Success
		}
		if !ok {
			w.WriteHeader(403)
			fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.captcha"}}`)
			return
		}
		setCaptchaCookie(w)
		body, _ = json.Marshal(payload)
	}
	status, out := callResolver(body)
	w.WriteHeader(status)
	w.Write(out)
}

func callResolver(body []byte) (int, []byte) {
	req, err := http.NewRequest(http.MethodPost, resolverURL, bytes.NewReader(body))
	if err != nil {
		return 502, []byte(`{"status":"error","error":{"code":"error.api.fetch.fail"}}`)
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Content-Type", "application/json")
	if cobaltKey != "" {
		req.Header.Set("Authorization", "Api-Key "+cobaltKey)
	}
	client := &http.Client{Timeout: 60 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		return 502, []byte(`{"status":"error","error":{"code":"error.api.fetch.fail"}}`)
	}
	defer res.Body.Close()
	out, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	return res.StatusCode, out
}

// HLS preview: the player never receives the single-file download
// URL. The server re-resolves the public link, segments the media
// into short-lived HLS pieces with ffmpeg (stream copy when the
// codecs allow, transcode otherwise) and serves only the playlist
// and segments. Segments are still capturable by dedicated tools;
// the protection is that no single ready file is handed to the
// player. Save buttons keep the normal download flow.
var previewSem = make(chan struct{}, 2)
var previewMu sync.Mutex
var previewIDRe = regexp.MustCompile(`^[a-f0-9]{24}$`)
var previewFileRe = regexp.MustCompile(`^(playlist\.m3u8|seg[0-9]{3}\.ts)$`)

func previewDir() string {
	dir := os.Getenv("PREVIEW_DIR")
	if dir == "" {
		dir = filepath.Join(os.TempDir(), "tools-preview")
	}
	os.MkdirAll(dir, 0o700)
	return dir
}

func cleanPreviews() {
	previewMu.Lock()
	defer previewMu.Unlock()
	entries, _ := os.ReadDir(previewDir())
	for _, e := range entries {
		if info, err := e.Info(); err == nil && time.Since(info.ModTime()) > 30*time.Minute {
			os.RemoveAll(filepath.Join(previewDir(), e.Name()))
		}
	}
}

func previewStart(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		return
	}
	if origin := r.Header.Get("Origin"); origin != "" &&
		origin != "https://tools.palv.org" &&
		!strings.HasPrefix(origin, "http://127.0.0.1") &&
		!strings.HasPrefix(origin, "http://localhost") {
		w.WriteHeader(403)
		return
	}
	if !validJWT(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")) {
		w.WriteHeader(401)
		return
	}
	var payload struct {
		URL string `json:"url"`
	}
	if json.NewDecoder(io.LimitReader(r.Body, 8192)).Decode(&payload) != nil || payload.URL == "" {
		w.WriteHeader(400)
		return
	}
	select {
	case previewSem <- struct{}{}:
		defer func() { <-previewSem }()
	default:
		w.WriteHeader(429)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.rate_limit"}}`)
		return
	}
	cleanPreviews()
	body, _ := json.Marshal(map[string]any{
		"url": payload.URL, "filenameStyle": "pretty",
		"downloadMode": "auto", "videoQuality": "720",
	})
	_, out := callResolver(body)
	var data struct {
		Status string `json:"status"`
		URL    string `json:"url"`
	}
	if json.Unmarshal(out, &data) != nil ||
		(data.Status != "tunnel" && data.Status != "redirect") || data.URL == "" {
		w.WriteHeader(502)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.fetch.empty"}}`)
		return
	}
	raw := make([]byte, 12)
	rand.Read(raw)
	id := hex.EncodeToString(raw)
	dir := filepath.Join(previewDir(), id)
	if os.MkdirAll(dir, 0o700) != nil {
		w.WriteHeader(500)
		return
	}
	fail := func() {
		os.RemoveAll(dir)
		w.WriteHeader(502)
		fmt.Fprint(w, `{"status":"error","error":{"code":"error.api.fetch.fail"}}`)
	}
	// Download the resolved file server-side only; its URL is
	// never returned to the client.
	req, _ := http.NewRequest(http.MethodGet, data.URL, nil)
	if u, err := url.Parse(payload.URL); err == nil {
		req.Header.Set("Referer", u.Scheme+"://"+u.Host+"/")
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")
	res, err := (&http.Client{Timeout: 90 * time.Second}).Do(req)
	if err != nil || res.StatusCode != 200 {
		status := 0
		if res != nil {
			status = res.StatusCode
		}
		log.Printf("preview fetch failed err=%v status=%d", err, status)
		if res != nil {
			res.Body.Close()
		}
		fail()
		return
	}
	src := filepath.Join(dir, "src")
	f, err := os.Create(src)
	if err != nil {
		res.Body.Close()
		fail()
		return
	}
	_, copyErr := io.Copy(f, io.LimitReader(res.Body, 96<<20))
	res.Body.Close()
	f.Close()
	if copyErr != nil {
		fail()
		return
	}
	ffmpeg := os.Getenv("FFMPEG_PATH")
	if ffmpeg == "" {
		if _, err := os.Stat("/app/ffmpeg"); err == nil {
			ffmpeg = "/app/ffmpeg"
		} else {
			ffmpeg = "ffmpeg"
		}
	}
	segment := func(args ...string) error {
		ctx, cancel := context.WithTimeout(r.Context(), 120*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, ffmpeg, args...)
		cmd.Dir = dir
		return cmd.Run()
	}
	common := []string{"-y", "-v", "error", "-i", src, "-t", "900",
		"-f", "hls", "-hls_time", "4", "-hls_list_size", "0",
		"-hls_segment_filename", filepath.Join(dir, "seg%03d.ts"),
		filepath.Join(dir, "playlist.m3u8")}
	copyArgs := append([]string{"-y", "-v", "error", "-i", src, "-t", "900",
		"-c", "copy"}, common[7:]...)
	if segment(copyArgs...) != nil {
		os.Remove(filepath.Join(dir, "playlist.m3u8"))
		transArgs := append([]string{"-y", "-v", "error", "-i", src, "-t", "900",
			"-c:v", "libx264", "-preset", "veryfast", "-crf", "28",
			"-vf", "scale='min(720,iw)':-2", "-c:a", "aac", "-b:a", "96k"}, common[7:]...)
		if segment(transArgs...) != nil {
			fail()
			return
		}
	}
	os.Remove(src)
	if _, err := os.Stat(filepath.Join(dir, "playlist.m3u8")); err != nil {
		fail()
		return
	}
	json.NewEncoder(w).Encode(map[string]string{
		"status": "ok", "playlist": "/api/preview/" + id + "/playlist.m3u8",
	})
}

func previewServe(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/preview/"), "/")
	if len(parts) != 2 || !previewIDRe.MatchString(parts[0]) ||
		!previewFileRe.MatchString(parts[1]) {
		w.WriteHeader(404)
		return
	}
	path := filepath.Join(previewDir(), parts[0], parts[1])
	info, err := os.Stat(path)
	if err != nil || time.Since(info.ModTime()) > 30*time.Minute {
		w.WriteHeader(404)
		return
	}
	if strings.HasSuffix(parts[1], ".m3u8") {
		w.Header().Set("Content-Type", "application/vnd.apple.mpegurl")
	} else {
		w.Header().Set("Content-Type", "video/mp2t")
	}
	w.Header().Set("Cache-Control", "private, max-age=300")
	w.Header().Set("Content-Disposition", "inline")
	http.ServeFile(w, r, path)
}

// Complete robots rules, in the spirit of large travel sites:
// public pages and every asset needed to render them stay crawlable
// (CSS, JS, consent and ad loaders included), while APIs, health
// checks, internal search and tracking-parameter junk stay out.
const toolsRobots = `# tools.palv.org
User-agent: Googlebot
Allow: /
Allow: /static/
Allow: /sitemap.xml
Allow: /sitemaps/
Allow: /ads.txt
Disallow: /api/
Disallow: /healthz
Disallow: /index.json
Disallow: /admin
Disallow: /login
Disallow: /private/
Disallow: /*?q=
Disallow: /*?s=
Disallow: /*?search=
Disallow: /*?saved=
Disallow: /*?utm_
Disallow: /*?fbclid=
Disallow: /*?gclid=

User-agent: Mediapartners-Google
Allow: /
Allow: /static/
Allow: /ads.txt
Disallow: /api/
Disallow: /healthz
Disallow: /index.json
Disallow: /admin
Disallow: /login
Disallow: /private/

User-agent: *
Allow: /
Allow: /static/
Allow: /sitemap.xml
Allow: /sitemaps/
Allow: /ads.txt
Allow: /llms.txt
Allow: /llms-full.txt
Disallow: /api/
Disallow: /healthz
Disallow: /index.json
Disallow: /admin
Disallow: /login
Disallow: /private/
Disallow: /*?q=
Disallow: /*?s=
Disallow: /*?search=
Disallow: /*?saved=
Disallow: /*?utm_
Disallow: /*?fbclid=
Disallow: /*?gclid=

Sitemap: https://tools.palv.org/sitemap.xml
`

func sitemapNames() []string {
	names := []string{"pages", "guides"}
	for _, c := range categories {
		if c == "Downloaders" {
			continue
		}
		names = append(names, catSlug[c])
	}
	return names
}

// writeXML serves a sitemap plain or as a real gzip body for
// .xml.gz URLs, so large catalogs stay one small fetch per file.
func writeXML(w http.ResponseWriter, body string, gz bool) {
	w.Header().Set("Content-Type", "application/xml; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if !gz {
		fmt.Fprint(w, body)
		return
	}
	var buf bytes.Buffer
	zw, _ := gzip.NewWriterLevel(&buf, gzip.BestCompression)
	_, _ = zw.Write([]byte(body))
	_ = zw.Close()
	w.Header().Set("Content-Type", "application/gzip")
	w.Header().Set("Content-Length", fmt.Sprint(buf.Len()))
	_, _ = w.Write(buf.Bytes())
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
	if rawGuides, err := assets.ReadFile("data/guides.json"); err == nil {
		if err := json.Unmarshal(rawGuides, &guides); err != nil {
			log.Fatalf("guides: %v", err)
		}
		for i := range guides {
			guideBySlug[guides[i].Slug] = &guides[i]
		}
	}
	log.Printf("tools-palv: %d guides loaded", len(guides))
	log.Printf("tools-palv: %d descriptions loaded", len(descriptions))

	staticFS, _ := fs.Sub(assets, "static")
	mux := http.NewServeMux()
	mux.HandleFunc("/static/downloaders.js", serveDownloaderBundle)
	mux.Handle("/static/", http.StripPrefix("/static/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Versioned asset URLs (?v=) never change content, so they
		// cache immutably; unversioned requests stay short-lived.
		if r.URL.Query().Get("v") != "" {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "public, max-age=86400")
		}
		http.FileServer(http.FS(staticFS)).ServeHTTP(w, r)
	})))
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "ok") })
	mux.HandleFunc("/robots.txt", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Cache-Control", "public, max-age=3600")
		fmt.Fprint(w, toolsRobots)
	})
	mux.HandleFunc("/sitemap.xml", func(w http.ResponseWriter, r *http.Request) {
		var b strings.Builder
		b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n" + `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` + "\n")
		for _, name := range sitemapNames() {
			b.WriteString(`<sitemap><loc>https://tools.palv.org/sitemaps/` + name + `.xml.gz</loc><lastmod>` + lastmod + `</lastmod></sitemap>` + "\n")
		}
		b.WriteString(`</sitemapindex>` + "\n")
		writeXML(w, b.String(), false)
	})
	mux.HandleFunc("/sitemaps/", func(w http.ResponseWriter, r *http.Request) {
		raw := strings.TrimPrefix(r.URL.Path, "/sitemaps/")
		gz := strings.HasSuffix(raw, ".xml.gz")
		name := strings.TrimSuffix(strings.TrimSuffix(raw, ".xml.gz"), ".xml")
		type entry struct{ url, mod string }
		var urls []entry
		if name == "guides" {
			urls = append(urls, entry{"/guides", lastmod})
			for _, g := range guides {
				mod := g.Updated
				if mod == "" {
					mod = g.Date
				}
				if mod == "" {
					mod = lastmod
				}
				urls = append(urls, entry{"/guides/" + g.Slug, mod})
			}
		} else if name == "pages" {
			urls = []entry{{"/", lastmod}, {"/categories", lastmod}, {"/guides", lastmod}}
			for _, c := range categories {
				if c == "Downloaders" {
					continue
				}
				urls = append(urls, entry{"/category/" + catSlug[c], lastmod})
			}
		} else if cat, ok := slugCat[name]; ok && cat != "Downloaders" {
			for _, t := range tools {
				if t.Category == cat {
					urls = append(urls, entry{"/" + t.Slug, lastmod})
				}
			}
		} else {
			http.NotFound(w, r)
			return
		}
		var b strings.Builder
		b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n" + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` + "\n")
		for _, u := range urls {
			b.WriteString(`<url><loc>https://tools.palv.org` + u.url + `</loc><lastmod>` + u.mod + `</lastmod></url>` + "\n")
		}
		b.WriteString(`</urlset>` + "\n")
		writeXML(w, b.String(), gz)
	})

	// Institutional pages live on palv.org. The tools routes stay as
	// permanent redirects so old links and bookmarks land on the
	// canonical page there.
	for _, slug := range []string{"about", "contact", "privacy", "terms", "cookies", "credits", "ad-choices", "privacy-choices", "sustainability", "accessibility", "trademarks"} {
		slug := slug
		redirect := func(w http.ResponseWriter, r *http.Request) {
			dest := "https://palv.org/" + slug
			if slug == "credits" {
				dest += "#tools.palv.org"
			} else if r.URL.RawQuery != "" {
				dest += "?" + r.URL.RawQuery
			}
			http.Redirect(w, r, dest, http.StatusMovedPermanently)
		}
		mux.HandleFunc("/"+slug, redirect)
		mux.HandleFunc("/"+slug+"/", redirect)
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
		fmt.Fprint(w, `{"name":"tools.palv.org","short_name":"tools","start_url":"/","display":"standalone","background_color":"#f5f5f5","theme_color":"#1b1b1b","icons":[{"src":"https://static.palv.org/brand/p.svg","sizes":"any","type":"image/svg+xml"}]}`)
	})
	llms := func(full bool) string {
		var b strings.Builder
		b.WriteString("# tools.palv.org\n\n")
		b.WriteString(fmt.Sprintf("> %d free online tools. Most run entirely in the visitor's browser (text, image, code, color, PDF, calculators, games); No sign-up.\n\n", visibleCount()))
		b.WriteString("## Featured\n\n")
		for _, slug := range []string{"fancy-text-generator", "case-converter", "word-counter", "json-formatter", "qr-code-generator", "images-to-pdf"} {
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
			if c == "Downloaders" {
				continue
			}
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
				if c == "Downloaders" {
					continue
				}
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
		b.WriteString("\n## Guides\n\n")
		for _, g := range guides {
			b.WriteString(fmt.Sprintf("- [%s](https://tools.palv.org/guides/%s): %s\n", g.Title, g.Slug, g.Description))
		}
		b.WriteString("\n## Site\n\n")
		b.WriteString("- [About](https://palv.org/about)\n- [Contact](https://palv.org/contact)\n- [Privacy](https://palv.org/privacy)\n- [Terms](https://palv.org/terms)\n- [Cookies](https://palv.org/cookies)\n- [Ad Choices](https://palv.org/ad-choices)\n- [Your Privacy Choices](https://palv.org/privacy-choices)\n- [Credits](https://palv.org/credits#tools.palv.org)\n- [Sustainability](https://palv.org/sustainability)\n- [Accessibility](https://palv.org/accessibility)\n- [Trademarks](https://palv.org/trademarks)\n")
		b.WriteString("- [Sitemap](https://tools.palv.org/sitemap.xml)\n- [Full tool list for LLMs](https://tools.palv.org/llms-full.txt)\n")
		b.WriteString("- [Source code](https://github.com/P-A-1111/tools.palv.org): AGPL-3.0 licensed\n")
		return b.String()
	}
	mux.HandleFunc("/api/download", downloadProxy)
	mux.HandleFunc("/api/preview", previewStart)
	mux.HandleFunc("/api/preview/", previewServe)
	mux.HandleFunc("/embed/preview.mp4", embedPreview)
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
		items := []item{}
		for _, t := range tools {
			if t.Category == "Downloaders" {
				continue
			}
			items = append(items, item{t.Name, t.Slug, t.Category, toolKeywords[t.Slug]})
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
		if r.URL.Path == "/guides" {
			guidesPage(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/guides/") {
			if g, ok := guideBySlug[strings.TrimPrefix(r.URL.Path, "/guides/")]; ok {
				guidePage(w, r, g)
				return
			}
		}
		if strings.HasPrefix(r.URL.Path, "/category/") {
			if cat, ok := slugCat[strings.TrimPrefix(r.URL.Path, "/category/")]; ok {
				categoryPage(w, r, cat)
				return
			}
		}
		rawTarget := strings.TrimPrefix(r.URL.Path, "/")
		if r.URL.RawQuery != "" && (strings.HasPrefix(rawTarget, "http://") || strings.HasPrefix(rawTarget, "https://")) {
			rawTarget += "?" + r.URL.RawQuery
		}
		if dt, normalized, ok := supportedDownloader(rawTarget); ok {
			http.Redirect(w, r, "/"+dt.Slug+"?url="+url.QueryEscape(normalized), http.StatusFound)
			return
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

type dlConfig struct {
	Service string   `json:"service"`
	Hosts   []string `json:"hosts"`
	Variant string   `json:"variant"`
}

// supportedDownloader maps a pasted-in-path media URL to the base
// downloader for its platform. Host allowlist only: no open
// redirect and no arbitrary URL ever reaches the resolver here.
func supportedDownloader(raw string) (*Tool, string, bool) {
	target := raw
	// Go's mux cleans // in paths, so /https://host arrives as
	// https:/host after its redirect; restore the scheme slashes.
	target = strings.Replace(target, "https:/", "https://", 1)
	target = strings.Replace(target, "http:/", "http://", 1)
	target = strings.Replace(target, "https:////", "https://", 1)
	target = strings.Replace(target, "http:////", "http://", 1)
	if !strings.HasPrefix(target, "http://") && !strings.HasPrefix(target, "https://") {
		target = "https://" + target
	}
	u, err := url.Parse(target)
	if err != nil || u.Host == "" || u.User != nil {
		return nil, "", false
	}
	host := strings.ToLower(u.Hostname())
	var best *Tool
	for i := range tools {
		t := &tools[i]
		if t.Category != "Downloaders" {
			continue
		}
		var cfg dlConfig
		if json.Unmarshal(t.Config, &cfg) != nil {
			continue
		}
		match := false
		for _, h := range cfg.Hosts {
			if host == h || strings.HasSuffix(host, "."+h) {
				match = true
			}
		}
		if !match {
			continue
		}
		if cfg.Variant == "" {
			return t, target, true
		}
		if best == nil {
			best = t
		}
	}
	return best, target, best != nil
}

func captchaMAC(exp int64) string {
	mac := hmac.New(sha256.New, []byte(jwtSecret+"captcha"))
	mac.Write([]byte(fmt.Sprint(exp)))
	return b64(mac.Sum(nil))
}
func setCaptchaCookie(w http.ResponseWriter) {
	exp := time.Now().Add(15 * time.Minute).Unix()
	http.SetCookie(w, &http.Cookie{Name: "tools_captcha", Value: fmt.Sprint(exp) + "." + captchaMAC(exp),
		Path: "/api", MaxAge: 900, HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode})
}
func validCaptchaCookie(r *http.Request) bool {
	c, err := r.Cookie("tools_captcha")
	if err != nil {
		return false
	}
	parts := strings.Split(c.Value, ".")
	if len(parts) != 2 {
		return false
	}
	var exp int64
	if _, err := fmt.Sscan(parts[0], &exp); err != nil || exp < time.Now().Unix() {
		return false
	}
	return hmac.Equal([]byte(captchaMAC(exp)), []byte(parts[1]))
}

// embedPreview serves a short, downscaled MP4 preview for Discord
// and other link unfurlers. It is not the download file: capped at
// 60 seconds and 720px, cached briefly by source hash.
func embedPreview(w http.ResponseWriter, r *http.Request) {
	target := r.URL.Query().Get("u")
	if _, _, ok := supportedDownloader(target); !ok {
		w.WriteHeader(404)
		return
	}
	sum := sha256.Sum256([]byte(target))
	id := hex.EncodeToString(sum[:12])
	dir := filepath.Join(previewDir(), "embed-"+id)
	out := filepath.Join(dir, "preview.mp4")
	if info, err := os.Stat(out); err == nil && time.Since(info.ModTime()) < 30*time.Minute {
		w.Header().Set("Content-Type", "video/mp4")
		w.Header().Set("Cache-Control", "public, max-age=1800")
		http.ServeFile(w, r, out)
		return
	}
	select {
	case previewSem <- struct{}{}:
		defer func() { <-previewSem }()
	default:
		w.WriteHeader(429)
		return
	}
	cleanPreviews()
	body, _ := json.Marshal(map[string]any{"url": target, "filenameStyle": "pretty",
		"downloadMode": "auto", "videoQuality": "720"})
	_, raw := callResolver(body)
	var data struct {
		Status string `json:"status"`
		URL    string `json:"url"`
	}
	if json.Unmarshal(raw, &data) != nil || data.URL == "" ||
		(data.Status != "tunnel" && data.Status != "redirect") {
		w.WriteHeader(502)
		return
	}
	os.MkdirAll(dir, 0o700)
	req, _ := http.NewRequest(http.MethodGet, data.URL, nil)
	if u, err := url.Parse(target); err == nil {
		req.Header.Set("Referer", u.Scheme+"://"+u.Host+"/")
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36")
	res, err := (&http.Client{Timeout: 90 * time.Second}).Do(req)
	if err != nil || res.StatusCode != 200 {
		if res != nil {
			res.Body.Close()
		}
		w.WriteHeader(502)
		return
	}
	src := filepath.Join(dir, "src")
	f, err := os.Create(src)
	if err != nil {
		res.Body.Close()
		w.WriteHeader(500)
		return
	}
	io.Copy(f, io.LimitReader(res.Body, 96<<20))
	res.Body.Close()
	f.Close()
	defer os.Remove(src)
	ffmpeg := os.Getenv("FFMPEG_PATH")
	if ffmpeg == "" {
		if _, err := os.Stat("/app/ffmpeg"); err == nil {
			ffmpeg = "/app/ffmpeg"
		} else {
			ffmpeg = "ffmpeg"
		}
	}
	ctx, cancel := context.WithTimeout(r.Context(), 120*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, ffmpeg, "-y", "-v", "error", "-i", src,
		"-t", "60", "-vf", "scale='min(720,iw)':-2", "-c:v", "libx264",
		"-preset", "veryfast", "-crf", "28", "-c:a", "aac", "-b:a", "96k",
		"-movflags", "+faststart", out)
	if cmd.Run() != nil {
		w.WriteHeader(502)
		return
	}
	w.Header().Set("Content-Type", "video/mp4")
	w.Header().Set("Cache-Control", "public, max-age=1800")
	http.ServeFile(w, r, out)
}
