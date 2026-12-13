# Book of Tales OCR & Indexing Pipeline

This directory contains a modular 3-stage local Python pipeline that extracts page images from scanned Book of Tales PDFs under `data/<game>/`, transcribes the column text, and compiles it into `apps/<game>/public/tales.json` for local development and IndexedDB import.

> **Privacy & Hygiene:** `data/` and `apps/*/public/tales.json` are gitignored so raw PDFs, extracted JPEG pages, OCR outputs, and full book text stay strictly local.

## Structure

- `pipeline/core/`
  - `extract_pages.py` — Shared PDF embedded image extractor (`pdf -> data/<game>/pages/`)
  - `ocr_runner.py` — Shared Gemini / Tesseract / RapidOCR batch runner & column slicer
  - `run_pipeline.py` — Unified CLI (`--game arthurian`)
- `pipeline/games/arthurian/`
  - `profile.py` — 3-column *Tales of the Arthurian Knights* OCR prompt & paths
  - `parse_tales.py` — Arthurian Book of Tales parser emitting `meta.gameId = "arthurian"`
  - `test_parse_tales.py` — Parser unit tests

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

## Running Tests

```bash
uv run python -m unittest discover -s pipeline -p "test_*.py"
```
