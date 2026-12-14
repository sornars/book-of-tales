# Book of Tales

A monorepo of mobile-first Progressive Web App (PWA) companions for Book of Tales board games, built on a shared reader engine (`packages/codex-core`) paired with a modular local Python OCR and indexing pipeline (`pipeline/`).

## Apps

| Workspace | Game | Subdomain | Status |
| :--- | :--- | :--- | :--- |
| `apps/futureking` | *Tales of the Arthurian Knights* | `https://futureking.sornars.com` | Active |
| `apps/scheherazade` | *Tales of the Arabian Nights* (Z-Man 2009) | `https://scheherazade.sornars.com` | Active |

## Features (`@book-of-tales/core` + `apps/futureking`)

- **Instant Entry Lookup**: Jump directly to any numbered tale (`1000`–`3999`) or `Epilogue`, or search by keyword.
- **Clickable Cross-References**: Every choice card and inline `(NNNN)` reference navigates directly to the target entry with Back / Forward history.
- **Spoiler-Protected Outcomes**: Skill checks and inline decisions below the wavy divider stay collapsed until you tap to reveal them after rolling.
- **Table Context & Skill Check Roller**: Track `Current Age` and `Location #` to resolve dynamic targets (`N + Location #`, `N + Current Age #`) and roll `1d6` or input physical die rolls without spoiling the opposite outcome.
- **Table-Friendly Codex UI**: Choose between **Parchment** (light) and **Candlelight** (dark) themes, adjust reading font size (`A-` / `A` / `A+`), and bookmark key passages with colored ribbons and notes.
- **Offline PWA & Local IndexedDB Storage**: Installs on mobile or desktop and imports your personal `tales.json` strictly on-device in browser **IndexedDB**.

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
3. **Importing Your Codex on Any Device**:
   - Open `https://futureking.sornars.com` or `https://scheherazade.sornars.com`, tap the codex pill (`Sample Codex`) in the header, and select your local `tales.json`.

## Repository Structure

- `packages/codex-core/` — Shared React + TypeScript reader shell, lookup/history/bookmarks, IndexedDB storage, and Vite PWA helper
- `apps/futureking/` — *Tales of the Arthurian Knights* companion PWA (`futureking.sornars.com`)
- `apps/scheherazade/` — *Tales of the Arabian Nights (Z-Man 2009)* companion PWA (`scheherazade.sornars.com`)
- `pipeline/` — Modular local Python extraction (`pipeline/core/`) and game-specific parsers (`pipeline/games/<game>/`)
- `data/` — Gitignored local workspace (`data/futureking/`, `data/scheherazade/`, etc.) for source PDFs, extracted pages, OCR JSONs, and parse reports

See [ROADMAP.md](ROADMAP.md) for the multi-game roadmap (including Reaction Matrices / Encounter Tables in Phase 3).
