# Book of Tales Project Conventions

## Monorepo Architecture
- npm workspaces live at the repository root (`packages/*`, `apps/*`):
  - `packages/codex-core` (`@book-of-tales/core`): Shared React + TypeScript reader shell, lookup bar, spoiler-protected outcomes, IndexedDB storage, bookmarks, theme support, and Vite PWA/copyright-guard helper.
  - `apps/futureking` (`@book-of-tales/futureking`): *Tales of the Arthurian Knights* companion PWA deployed to `https://futureking.sornars.com/`.
  - `apps/scheherazade` *(planned Phase 2)*: *Tales of the Arabian Nights (Z-Man 2009)* companion PWA for `https://scheherazade.sornars.com/`.
- Run root checks via `npm run typecheck`, `npm test`, and `npm run build` (or target a workspace with `-w @book-of-tales/<app>`).

## Python Dependency Management & Execution
- Always use `uv` (`uv add`, `uv remove`, `uv sync`, `uv run`) for all Python dependency management, virtual environment setup, script execution, and unit tests.
- Never use `pip`, `pip install`, or `requirements.txt`. Dependencies live in `pyproject.toml` and `uv.lock`.
- Local OCR/parsing scripts live under `pipeline/core/` (shared extraction/OCR runner) and `pipeline/games/<game>/` (game-specific prompts & parsers).

## Data & Copyright Hygiene
- Keep `data/` (`data/futureking/`, `data/scheherazade/`, source PDFs, extracted page JPEGs, OCR outputs, parse reports) and `apps/*/public/tales.json` (plus `apps/*/public/matrices.json`) strictly local and gitignored.
- Never commit copyrighted Book of Tales prose, Encounter Tables, or Reaction Matrices into source files or tests.
- Production Vite builds (`createCodexViteConfig` in `packages/codex-core/vite-helper.ts`) must always strip local `tales.json` / `matrices.json` from `dist/` and exclude them from Workbox precaching.

## Git Workflow
- Always develop new features on a dedicated branch created from `master` (e.g., `feat/<short-name>`) rather than committing directly to `master`.
- Keep `master` clean for reviewed merges and deployments via GitHub Actions → Cloudflare Workers Static Assets.
