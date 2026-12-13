# Future King

A mobile-first Progressive Web App (PWA) companion for **Tales of the Arthurian Knights**, featuring a Book of Tales lookup and paragraph reader with clickable cross-reference links, spoiler-protected skill check outcomes, bookmarks, and navigation history — paired with a local Python OCR and indexing pipeline for your scanned Book of Tales PDF.

## Features

- **Instant Entry Lookup**: Jump directly to any numbered tale (`1000`–`3999`) or `Epilogue`, or search by keyword.
- **Clickable Cross-References**: Every choice card and inline `(NNNN)` reference navigates directly to the target entry with Back / Forward history.
- **Spoiler-Protected Outcomes**: Skill checks and inline decisions below the wavy divider stay collapsed until you tap to reveal them after rolling.
- **Table-Friendly Codex UI**: Choose between **Parchment** (light) and **Candlelight** (dark) themes, adjust reading font size (`A-` / `A` / `A+`), and bookmark key passages.
- **Offline PWA**: Installs on mobile or desktop and works offline once loaded.
- **Local OCR Pipeline**: Extract and parse your own scanned PDF into `public/tales.json` locally while keeping the raw PDF and generated text gitignored.

## Quick Start (Web App)

The app ships with a built-in set of original Arthurian demo entries (`src/data/sampleTales.ts`) so you can run and test every mechanic immediately. If `public/tales.json` exists locally, the app automatically loads it instead.

```bash
npm install
npm run dev
```

### Other Commands

- `npm run typecheck` — Run TypeScript typechecking (`tsc --noEmit`)
- `npm test` — Run unit tests with Vitest
- `npm run build` — Typecheck and build the production PWA into `dist/`
- `npm run preview` — Preview the production build locally

## Generating the Full Book of Tales (`public/tales.json`)

Place your scanned Book of Tales PDF inside `data/` (already gitignored). Python dependencies are managed with [`uv`](https://docs.astral.sh/uv/) via [pyproject.toml](pyproject.toml). See [pipeline/README.md](pipeline/README.md) for full details on the 3-stage pipeline:

```bash
# Sync base Python dependencies (plus optional OCR backend: gemini, tesseract, or rapidocr)
uv sync --extra gemini

# 1. Extract page images from the PDF
uv run python pipeline/extract_pages.py --start 1 --end 5

# 2. Run OCR on extracted pages (choose gemini, tesseract, or rapidocr)
uv run python pipeline/ocr_pages.py --start 2 --end 5 --backend gemini

# 3. Parse OCR output into public/tales.json and data/parse_report.json
uv run python pipeline/parse_tales.py
```

Or run all three stages together:

```bash
uv run python pipeline/run_pipeline.py --start 2 --end 5 --backend gemini
```

## Deploying to `futureking.sornars.com`

The production build (`npm run build`) automatically excludes any local `public/tales.json` from `dist/` and from the PWA service worker precache so copyrighted Book of Tales prose is never published.

1. **GitHub Pages (Push-to-Deploy)**:
   - In your GitHub repository settings, go to **Pages → Build and deployment** and set **Source** to **GitHub Actions**.
   - Pushing to `master` triggers [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which typechecks, tests, builds `dist/` (with `public/CNAME` = `futureking.sornars.com`), verifies `dist/tales.json` is absent, and deploys.
   - *(Alternative static hosts like Cloudflare Pages or Netlify work out of the box with build command `npm run build` and output directory `dist`.)*
2. **DNS Setup (one-time)**:
   - Add a `CNAME` record for `futureking` pointing to `<your-github-username>.github.io` (or your static host target) and enable HTTPS.
3. **Importing Your Codex on Any Device**:
   - Open `https://futureking.sornars.com`, tap the codex pill (`Sample Codex`) in the header, and choose your local `tales.json`.
   - The file is stored strictly on-device in browser **IndexedDB** and works offline when installed as a PWA.

## Project Structure

- `src/` — React + TypeScript + Tailwind CSS v4 Book of Tales reader PWA
- `public/` — Static assets (`icon.svg`, `CNAME`) and optional gitignored local `tales.json`
- `pipeline/` — Local Python extraction, OCR, parsing, and verification scripts
- `data/` — Gitignored local workspace for the source PDF, extracted page JPEGs, OCR JSONs, and parse reports

See [ROADMAP.md](ROADMAP.md) for upcoming table features (mobile keypad & deployment to `futureking.sornars.com`, Location `#` / Age `#` auto-calculator, and interactive skill check roller).
