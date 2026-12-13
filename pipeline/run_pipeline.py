#!/usr/bin/env python3
"""Unified runner for the 3-stage Book of Tales extraction, OCR, and parsing pipeline."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from extract_pages import extract_pages, find_default_pdf
from ocr_pages import ocr_pages
from parse_tales import parse_directory


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run extract -> OCR -> parse pipeline for Book of Tales."
    )
    parser.add_argument("--pdf", type=Path, default=None)
    parser.add_argument("--pages-dir", type=Path, default=Path("data/pages"))
    parser.add_argument("--ocr-dir", type=Path, default=Path("data/ocr"))
    parser.add_argument("--out-tales", type=Path, default=Path("public/tales.json"))
    parser.add_argument("--out-report", type=Path, default=Path("data/parse_report.json"))
    parser.add_argument("--start", type=int, default=2, help="Start PDF page (default 2 = book p. 1).")
    parser.add_argument("--end", type=int, default=None, help="End PDF page.")
    parser.add_argument(
        "--backend",
        choices=["gemini", "tesseract", "rapidocr"],
        default="gemini",
    )
    parser.add_argument("--model", default="gemini-3.5-flash")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--skip-extract", action="store_true")
    parser.add_argument("--skip-ocr", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    summary: dict = {}

    if not args.skip_extract:
        pdf_path = args.pdf if args.pdf else find_default_pdf(Path("data"))
        summary["extract"] = extract_pages(
            pdf_path=pdf_path,
            out_dir=args.pages_dir,
            start=args.start,
            end=args.end,
            force=args.force,
        )

    if not args.skip_ocr:
        summary["ocr"] = ocr_pages(
            pages_dir=args.pages_dir,
            out_dir=args.ocr_dir,
            start=args.start,
            end=args.end,
            backend=args.backend,
            model_name=args.model,
            force=args.force,
            workers=args.workers,
        )

    summary["parse"] = parse_directory(
        ocr_dir=args.ocr_dir,
        out_tales=args.out_tales,
        out_report=args.out_report,
    )

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
