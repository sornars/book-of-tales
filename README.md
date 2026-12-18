# Book of Tales

A monorepo of mobile-first Progressive Web App (PWA) companions for Book of Tales board games, built on a shared reader engine (`packages/codex-core`) paired with a modular local Python OCR and indexing pipeline (`pipeline/`).

## Apps

| Workspace | Game | Subdomain | Status |
| :--- | :--- | :--- | :--- |
| `apps/futureking` | *Tales of the Arthurian Knights* | `https://futureking.sornars.com` | Active |
| `apps/scheherazade` | *Tales of the Arabian Nights* (Z-Man 2009) | `https://scheherazade.sornars.com` | Active |

## Features

- **Instant Entry Lookup**: Jump directly to any numbered entry (`1000`–`3999` / `Epilogue` in Future King; paragraphs `174`–`2600` in Scheherazade), or search by keyword.
- **Clickable Cross-References**: Every choice card, Places of Power outcome, and inline reference navigates directly to the target entry with Back / Forward history.
- **Spoiler-Protected Outcomes**: Skill checks and inline decisions stay collapsed until you roll or tap to reveal them.
- **Table Context, Encounter Tables & Dice Rollers**:
  - *Future King*: Track `Current Age` and `Location #` to resolve dynamic targets (`N + Location #`, `N + Current Age #`) and roll `1d6` or input physical die rolls.
  - *Scheherazade*: Spoiler-free Start Folio, Encounter Tables (`1–121`) → Reaction Matrices (`A–O`) resolver, Destiny Die (`- / 0 / +`) paragraph shifter, and inline `1d6`/`2d6`/Destiny Die rollers.
  - Both apps group table assist helpers under **Table & Reader Settings → Dice & Table Rollers** so individual rollers can be toggled off when rolling physical dice.
- **Table-Friendly Codex UI**: Light/dark themes (`Parchment` / `Candlelight` or `Starlit`), adjustable reading font size (`A-` / `A` / `A+`), keep-screen-awake lock, and colored ribbon bookmarks with notes.
- **Offline PWA, In-App Updates & Private R2 Codex Sync**:
  - Installs on mobile or desktop and keeps your personal `tales.json` strictly on-device in browser **IndexedDB**.
  - Checks `version.json` and the Service Worker (`updateViaCache: 'none'`) on foreground resume and via **Settings → App Updates** (including a cache-safe **Reload** recovery option).
  - Supports passphrase-protected sync from your own private Cloudflare R2 bucket via `/api/codex` and `/api/codex/meta`, surfacing a one-tap **Codex Update Available** banner when a newer bundle is uploaded.

## Quick Start (Web App)

The app ships with original sample entries (`apps/futureking/src/data/sampleTales.ts`) so you can run and test every mechanic immediately. If `apps/futureking/public/tales.json` exists locally, `vite dev` automatically loads it instead.

```bash
npm install
npm run dev
```

### Workspace Commands

- `npm run dev` / `npm run dev:futureking` — Start the Future King dev server (`apps/futureking`)
- `npm run dev:scheherazade` — Start the Scheherazade dev server (`apps/scheherazade`)
- `npm run typecheck` — Typecheck all workspaces (`packages/codex-core`, `apps/*`)
- `npm test` — Run all Vitest unit tests across workspaces
- `npm run build` — Typecheck and build all production PWAs (`apps/*/dist`)
- `npm run preview:futureking` — Preview the Future King production build locally
- `npm run preview:scheherazade` — Preview the Scheherazade production build locally
- `npm run upload:codex` — Validate and upload local `tales.json` bundles (and `meta.json`) to Private R2 (`--if-changed`, `--dry-run`, or app filter supported)
- `npm run setup:hooks` — Configure Git `core.hooksPath` to `.githooks` for non-fatal post-commit R2 uploads when local `tales.json` changes

## Generating `tales.json` Locally

Place your scanned Book of Tales PDF inside `data/futureking/` or `data/scheherazade/` (gitignored). Python dependencies are managed with [`uv`](https://docs.astral.sh/uv/) via [pyproject.toml](pyproject.toml). See [pipeline/README.md](pipeline/README.md) for full details:

```bash
# Sync base Python dependencies (plus optional OCR backend: gemini, tesseract, or rapidocr)
uv sync --extra gemini

# Run extract -> OCR -> parse for Future King (Arthurian)
uv run python pipeline/core/run_pipeline.py --game arthurian --start 2 --end 5 --backend gemini

# Or for Scheherazade (Arabian Nights)
uv run python pipeline/core/run_pipeline.py --game scheherazade --start 2 --end 6 --backend gemini
```

## Deploying to Cloudflare Pages

Production builds automatically exclude any local `apps/*/public/tales.json` and `matrices.json` from `dist/` and from the PWA service worker precache so copyrighted prose is never published.

1. **GitHub Actions → Cloudflare Pages**:
   - Pushing to `master` triggers [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which typechecks, tests, builds all apps, verifies `tales.json` / `matrices.json` are absent from `apps/*/dist`, auto-creates the `futureking` and `scheherazade` Cloudflare Pages projects if needed, and deploys `apps/futureking/dist` and `apps/scheherazade/dist` via `wrangler pages deploy`.
   - Required GitHub repository secrets: `CLOUDFLARE_API_TOKEN` (with **Cloudflare Pages: Edit**) and `CLOUDFLARE_ACCOUNT_ID`.
2. **DNS Setup (one-time per subdomain, works with external DNS like Fastmail)**:
   - In Cloudflare (**Workers & Pages** → project → **Custom domains**), add `futureking.sornars.com` on `futureking` and `scheherazade.sornars.com` on `scheherazade`.
   - At your DNS provider (e.g., Fastmail DNS), keep your existing nameservers and add `CNAME` records (`futureking.sornars.com` → `futureking.pages.dev`, `scheherazade.sornars.com` → `scheherazade.pages.dev`).
3. **Importing or Syncing Your Codex on Any Device**:
   - **Local File Import**: Open `https://futureking.sornars.com` or `https://scheherazade.sornars.com`, tap the codex pill in the header, and select your local `tales.json`.
   - **Private R2 Domain Sync (Optional)**:
     1. Create a private Cloudflare R2 bucket named `book-of-tales-codex` (public access off).
     2. In both Cloudflare Pages projects (`futureking` and `scheherazade`), bind R2 `CODEX_BUCKET` → `book-of-tales-codex` and add Secret `CODEX_SYNC_KEY` → your chosen passphrase. Pages Functions at `apps/*/functions/api/codex.ts` and `apps/*/functions/api/codex/meta.ts` authenticate requests via Bearer token against `CODEX_SYNC_KEY` with `Cache-Control: private, no-store`.
     3. *(Optional, for Read-Aloud Cloud Narration)* Also add Secret `GEMINI_API_KEY` on both Pages projects so `apps/*/functions/api/audio.ts` can lazily generate and cache Gemini TTS narration (`Charon` / `Vindemiatrix`) into R2 on first listen, with automatic offline Web Speech fallback.
     4. Run `npx wrangler login` locally once, then run `npm run upload:codex` (and optionally `npm run setup:hooks` so [.githooks/post-commit](.githooks/post-commit) auto-uploads changed local `tales.json` files after commits).
     5. Enter your passphrase once in **Book of Tales Codex → Domain Sync (Private R2)** on each device to unlock automatic update checks, one-tap syncing, and Cloud Narration.

## Repository Structure

- `packages/codex-core/` — Shared React + TypeScript reader shell, lookup/history/bookmarks, IndexedDB storage, R2 sync handler/banner, PWA updater, and Vite PWA helper
- `apps/futureking/` — *Tales of the Arthurian Knights* companion PWA (`futureking.sornars.com`) and Pages Functions
- `apps/scheherazade/` — *Tales of the Arabian Nights (Z-Man 2009)* companion PWA (`scheherazade.sornars.com`) and Pages Functions
- `pipeline/` — Modular local Python extraction (`pipeline/core/`) and game-specific parsers (`pipeline/games/<game>/`)
- `scripts/` — Local developer tooling (`scripts/upload-codex.mjs` for private R2 codex uploads)
- `.githooks/` — Opt-in Git hooks (`.githooks/post-commit` for `--if-changed` codex uploads)
- `data/` — Gitignored local workspace (`data/futureking/`, `data/scheherazade/`, etc.) for source PDFs, extracted pages, OCR JSONs, `ocr_patches.json`, and parse reports

See [ROADMAP.md](ROADMAP.md) for the multi-game roadmap (including Reaction Matrices / Encounter Tables in Phase 3).
