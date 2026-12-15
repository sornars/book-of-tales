# Book of Tales OCR & Indexing Pipeline

This directory contains a modular 3-stage local Python pipeline that extracts page images from scanned Book of Tales PDFs under `data/<game>/`, transcribes the column text, and compiles it into `apps/<game>/public/tales.json` for local development and IndexedDB import.

> **Privacy & Hygiene:** `data/` and `apps/*/public/tales.json` are gitignored so raw PDFs, extracted JPEG pages, OCR outputs, and full book text stay strictly local.

## Structure

- `pipeline/core/`
  - `extract_pages.py` — Shared PDF embedded image extractor (`pdf -> data/<game>/pages/`)
  - `ocr_patches.py` — Idempotent local OCR correction loader & applier (`data/<game>/ocr_patches.json`)
  - `ocr_runner.py` — Shared Gemini / Tesseract / RapidOCR batch runner & column slicer
  - `profile.py` — Shared `GamePipelineProfile` dataclass
  - `run_pipeline.py` — Unified CLI (`--game arthurian` | `--game scheherazade`)
  - `test_ocr_patches.py` — Unit tests for idempotent substring-safe OCR patching
- `pipeline/games/arthurian/`
  - `profile.py` — 3-column *Tales of the Arthurian Knights* OCR prompt & paths
  - `parse_tales.py` — Arthurian Book of Tales parser emitting `meta.gameId = "arthurian"`
  - `test_parse_tales.py` — Parser unit tests
- `pipeline/games/scheherazade/`
  - `fetch_tts.py` — TTS mod `pglist` tile downloader (`data/scheherazade/entries/`)
  - `ocr_tts.py` — Batched Gemini Vision sheet builder & per-entry OCR runner (`data/scheherazade/ocr/entry_*.json`)
  - `profile.py` — 2-column *Tales of the Arabian Nights (Z-Man 2009)* OCR prompt, `book_page_offset=0`, and paths
  - `parse_tales.py` — Arabian Nights parser (`174`–`2600`) emitting `meta.gameId = "arabian"` from `page_*.json` or `entry_*.json` (auto-attaches adjacent `matrices.json` into `dataset.extras` when present)
  - `parse_encounters.py` — Zero-OCR vector PDF extractor for Encounter & Adjective Tables (`1–121`)
  - `parse_matrices.py` — Zero-OCR vector PDF extractor for Reaction Matrices (`A–O`, ignoring Italian text)
  - `test_parse_tales.py` — Parser, Places of Power, TTS `pglist`, and batch-split unit tests
  - `test_parse_encounters.py` — Encounter Tables parser unit tests
  - `test_parse_matrices.py` — Reaction Matrices parser unit tests

## Setup

Python dependencies are managed with [`uv`](https://docs.astral.sh/uv/) via [pyproject.toml](../pyproject.toml):

```bash
# Base dependencies (pypdf, pillow)
uv sync

# Plus your chosen OCR backend:
uv sync --extra gemini
# or: uv sync --extra tesseract
# or: uv sync --extra rapidocr
```

## Running the Pipeline (`arthurian`)

Place your scanned *Tales of the Arthurian Knights* PDF in `data/futureking/`. Always test on a small range first before running all pages:

```bash
uv run python pipeline/core/run_pipeline.py --game arthurian --start 2 --end 5 --backend gemini
```

Individual stages can also be run directly:

```bash
# 1. Extract page images
uv run python pipeline/core/extract_pages.py --pdf data/futureking/book.pdf --out-dir data/futureking/pages --start 1 --end 5

# 2. OCR pages
uv run python pipeline/core/ocr_runner.py --pages-dir data/futureking/pages --out-dir data/futureking/ocr --start 2 --end 5 --backend gemini

# 3. Parse & index into apps/futureking/public/tales.json
uv run python pipeline/games/arthurian/parse_tales.py
```

## Running the Pipeline (`scheherazade`)

### Option A — From a Tabletop Simulator (TTS) Save JSON

Place your local TTS save JSON in `data/scheherazade/` (gitignored), then test on a small paragraph range (`174`–`179`) before running all entries (`174`–`2600`):

```bash
# 1. Fetch paragraph tile images from pglist URLs
uv run python pipeline/games/scheherazade/fetch_tts.py --start 174 --end 179

# 2. Batch-OCR tiles via Gemini Vision (8 tiles per composite sheet by default)
uv run python pipeline/games/scheherazade/ocr_tts.py --start 174 --end 179 --batch-size 6 --save-debug-sheets

# 3. Parse into apps/scheherazade/public/tales.json and data/scheherazade/parse_report.json
uv run python pipeline/games/scheherazade/parse_tales.py
```

### Option B — From a Scanned PDF

Place your scanned *Tales of the Arabian Nights (Z-Man 2009)* PDF in `data/scheherazade/`. Test on a small sample (`pages 16–20`) first before running full extraction (`16–300`):

```bash
uv run python pipeline/core/run_pipeline.py --game scheherazade --start 16 --end 20 --backend gemini
```

### Encounter Tables & Reaction Matrices (Zero-OCR PDF Extractors)

```bash
# 1. Extract Encounter & Adjective Tables (1-121) into apps/scheherazade/public/matrices.json
uv run python pipeline/games/scheherazade/parse_encounters.py --pdf data/scheherazade/TalesEncounterCharts.pdf

# 2. Extract Reaction Matrices (A-O) and merge into apps/scheherazade/public/matrices.json
uv run python pipeline/games/scheherazade/parse_matrices.py --pdf data/scheherazade/ReactionMatrices.pdf

# 3. Compile tales.json (automatically embeds apps/scheherazade/public/matrices.json if present)
uv run python pipeline/games/scheherazade/parse_tales.py
```

## Repeatable OCR Patches (`ocr_patches.json`) & R2 Sync

Instead of hand-editing `data/<game>/ocr/page_*.json` or generated `tales.json`, encode text corrections in local `data/<game>/ocr_patches.json` (gitignored, keyed by page number with `{ "old", "new", "note" }` rules).

- Both `arthurian/parse_tales.py` and `scheherazade/parse_tales.py` automatically load `<ocr-dir>/../ocr_patches.json` (or `--patches-file <path>`) and log `ocrPatches` counts (`applied`, `alreadyApplied`, `unmatched`) in `parse_report.json`.
- Pass `--upload` to either `parse_tales.py` — or run `npm run upload:codex` (plus `npm run setup:hooks` for automatic `--if-changed` post-commit uploads) — to sync updated local `tales.json` bundles to Private R2.

## Running Tests

```bash
uv run python -m unittest discover -s pipeline -p "test_*.py"
```
