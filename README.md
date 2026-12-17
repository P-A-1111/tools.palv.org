# tools.palv.org

340 free tools in one place: downloaders, text, image, code, color, calculators, PDF and more. Live at https://tools.palv.org

Almost every tool runs 100% in the visitor's browser — no uploads, no
accounts, no tracking. The exception is the downloader pages, which send
the public link you paste to a self-hosted media backend
through this site's own endpoint, authorized by a short-lived JWT
issued server-side. The backend address and keys live only in
server environment variables, never in this repo or the client. Public links only; only
download content that is yours or that you have the right to save.

## Brand assets

The palv logo and p symbol always load from static.palv.org, cached
there, never from the site domain:
`https://static.palv.org/brand/palv.svg` and
`https://static.palv.org/brand/p.svg`. Same rule on palv.org.

## Architecture

- `main.go` — Go standard library server. Server-renders the hub, one page
  per tool (`/<slug>`), category pages (`/category/<slug>`), `sitemap.xml`,
  `robots.txt` and a compact search index. Gzip built in, no dependencies.
- `data/tools.json` — published catalog: name, slug, category, family,
  engine and per-tool config.
- `data/descriptions-<family>.json` — detailed per-tool descriptions
  (about, how to use, example, notes, FAQ) rendered below each tool and
  used for meta descriptions and structured data.
- `families/<family>.js` — tool engines grouped by family (`text`, `dev`,
  `media`, `play`, `download`), copied to `static/families/`. A tool page loads only
  its own family's script.
- `mappings/<family>.json` — which engine/config implements each catalog
  entry. `python3 build_catalog.py` regenerates `data/tools.json` and
  `data/pending.json` from the mappings.
- `tests/<family>.test.js` — Node tests for the engines.

## Run locally

```sh
go run .            # listens on 127.0.0.1:9460, override with PORT
node tests/text.test.js
node tests/dev.test.js
node tests/media.test.js
node tests/play.test.js
node tests/download.test.js
```

## Add a tool

1. Add an entry to the right `mappings/<family>.json` pointing at an
   existing engine with its config, or implement a new engine in
   `families/<family>.js` and copy it to `static/families/`.
2. Run `python3 build_catalog.py` to regenerate the catalog.
3. Add a description for the slug in `data/descriptions-<family>.json`.
4. Add or extend tests, then rebuild the Go binary.

Descriptions are impersonal: describe the tool, never in first person
(no "I built", "my favorite", "our resolver"). Keep them detailed
and natural, with a concrete example, honest limits and FAQ.

Tools that cannot run honestly stay out of the published catalog. The
design recreates the Bootstrap 2.0 classic look in one small stylesheet;
`/llms.txt` and `/llms-full.txt` describe the catalog for AI crawlers.

## Search, prefetch and assets

- Search is Pagefind (MIT): `scripts/build-pagefind.py` snapshots the
  published pages and builds a static index into `static/pagefind/`.
  Queries run locally in the browser; instant name matching is the
  fast path and fallback.
- Navigation uses the Speculation Rules API (prerender on hover,
  downloaders excluded) with quicklink (Apache-2.0) prefetch as the
  fallback for browsers without it, respecting data saver.
- In production, CSS/JS/libs and the Pagefind index are served from
  R2 (`static.palv.org/tools/<assetV>/...`, 30-day immutable cache)
  by setting `ASSET_BASE`; without it everything is same-origin.
  HTML stays on the Go server. Pinned lib versions live in
  `libs.json`; a weekly workflow reports upstream updates and an
  update only ships after tests pass and a manual deploy.

## Credits

Tool selection and UX were informed by IT-Tools (GPL-3.0, reference only, no
code copied), OmniTools (MIT), CyberChef (Apache-2.0), Stirling-PDF
(open-core; no proprietary code used) and delphitools (0BSD). Implementations
here are original. See https://palv.org/credits

## License

AGPL-3.0 — see [LICENSE](LICENSE). Vendored libraries keep their own
licenses (see the credits page). A separate commercial license is
available by arrangement: contact@palv.org.

## Advertising (AdSense)

Advertising is built in but fully off by default: no Google script, no ad
slots and no consent banner are served until a real publisher ID is set.

To enable after AdSense approval, set two environment variables on the
server process and restart:

- `ADSENSE_PUBLISHER_ID` — your publisher ID, e.g. `ca-pub-0000000000000000`
- `ADS_TXT_LINE` — the exact line Google gives you for `/ads.txt`,
  e.g. `google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`

With the ID set, responsive ad slots appear on the hub and tool pages, a
consent banner asks before any advertising cookie loads, and `/ads.txt`
serves your line. Without it, `/ads.txt` serves only a comment.
