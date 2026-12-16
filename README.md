# tools.palv.org

326 free browser tools in one place: text, image, code, color, calculators, PDF and more. Live at https://tools.palv.org

Every tool runs 100% in the visitor's browser. The server only delivers
HTML, CSS and JavaScript — no uploads, no accounts, no tracking. Text and
files never leave the device.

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
  `media`, `play`), copied to `static/families/`. A tool page loads only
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
```

## Add a tool

1. Add an entry to the right `mappings/<family>.json` pointing at an
   existing engine with its config, or implement a new engine in
   `families/<family>.js` and copy it to `static/families/`.
2. Run `python3 build_catalog.py` to regenerate the catalog.
3. Add a description for the slug in `data/descriptions-<family>.json`.
4. Add or extend tests, then rebuild the Go binary.

Tools that cannot run honestly in the browser (server APIs, heavy models,
third-party brand assets) stay out of the published catalog; see
`PENDING.md`.

## Credits

Tool selection and UX were informed by IT-Tools (GPL-3.0, reference only, no
code copied), OmniTools (MIT), CyberChef (Apache-2.0), Stirling-PDF
(open-core; no proprietary code used) and delphitools (0BSD). Implementations
here are original. See https://tools.palv.org/credits

## License

MIT — see [LICENSE](LICENSE).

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
