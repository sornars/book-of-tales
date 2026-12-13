# Book of Tales OCR & Indexing Pipeline

This directory contains a 3-stage local Python pipeline that extracts page images from your scanned *Tales of the Arthurian Knights* Book of Tales PDF in `data/`, transcribes the 3-column text, and compiles it into `public/tales.json` for the web app.

> **Privacy & Hygiene:** `data/` and `public/tales.json` are gitignored so the raw PDF, extracted JPEG pages, OCR outputs, and full book text stay strictly local.

## Book Layout Notes

- **PDF Page 1**: Book cover (*Book of Tales*).
- **PDF Pages 2–385**: Book pages 1–384 (`1000` through `Epilogue`).
- **3-Column Layout**: Every content page is laid out in 3 vertical columns; entries frequently wrap across column boundaries and page breaks.
- **Special Typography**:
  - Entry headers appear as white numbers inside dark ornamental banners (`1000`, `1001`, ..., `Epilogue`).
  - Skill checks display target numbers inside small dark circles (e.g. `Sword & Shield (5):` or `Honor (3 + Location #):`).
  - Wavy horizontal dividers (`~~~~`) separate prompts from spoiler-sensitive outcomes.
  - Rewards appear at the end of outcomes in square brackets separated by pipes (`[Gain 3 Destiny | 1 Martial Skill of your choice]`).

## Setup

This pipeline uses [`uv`](https://docs.astral.sh/uv/) and [pyproject.toml](../pyproject.toml) for Python dependency management:

```bash
# Base dependencies (pypdf, pillow)
uv sync

# Plus your chosen OCR backend:
uv sync --extra gemini
# or: uv sync --extra tesseract
# or: uv sync --extra rapidocr
```

## Stages

### 1. Extract Page Images (`extract_pages.py`)

Extracts the embedded page JPEGs directly from the PDF without re-rasterizing:

```bash
uv run python pipeline/extract_pages.py --start 1 --end 5
```

Outputs `data/pages/page_NNN.jpg` and `data/pages/manifest.json`.

### 2. OCR Pages (`ocr_pages.py`)

Runs OCR on extracted pages into `data/ocr/page_NNN.json`. Supports three backends:

- `gemini` *(recommended)* — Uses a vision model (`gemini-3.5-flash` by default; `gemini-3.5-flash-lite` is also available via `--model`, requires `GEMINI_API_KEY` in env or `.env`). Handles the 3-column flow, inverted black banners, and dark circular difficulty badges cleanly.
- `tesseract` — Crops each page into 3 column strips and runs local `pytesseract` (`tesseract` binary required).
- `rapidocr` — Crops each page into 3 column strips and runs local `rapidocr_onnxruntime`.

Always test on a small range first before running all 385 pages:

```bash
uv run python pipeline/ocr_pages.py --start 2 --end 5 --backend gemini
```

The script is resumable: already-processed pages in `data/ocr/` are skipped unless `--force` is passed.

### 3. Parse & Index (`parse_tales.py`)

Stitches multi-column / multi-page OCR output into structured entries and writes:

- `public/tales.json` — Dataset loaded automatically by the Future King PWA.
- `data/parse_report.json` — Diagnostics showing entry count, missing IDs in the sequence, unresolved `(NNNN)` cross-references, and parser warnings.

```bash
uv run python pipeline/parse_tales.py
```

### Unified Runner (`run_pipeline.py`)

Run all 3 stages in one command:

```bash
uv run python pipeline/run_pipeline.py --start 2 --end 5 --backend gemini
```
