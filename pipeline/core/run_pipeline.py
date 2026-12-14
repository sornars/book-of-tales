#!/usr/bin/env python3
"""Unified runner for the 3-stage Book of Tales extraction, OCR, and parsing pipeline."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.core.extract_pages import extract_pages, find_default_pdf
from pipeline.core.ocr_runner import ocr_pages
from pipeline.games.arthurian.profile import PROFILE as ARTHURIAN_PROFILE
from pipeline.games.scheherazade.profile import PROFILE as SCHEHERAZADE_PROFILE

GAME_PROFILES = {
    "arthurian": ARTHURIAN_PROFILE,
    "scheherazade": SCHEHERAZADE_PROFILE,
}


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run extract -> OCR -> parse pipeline for Book of Tales."
    )
    parser.add_argument(
        "--game",
        choices=sorted(GAME_PROFILES.keys()),
        default="arthurian",
        help="Target game profile (default: arthurian).",
    )
    parser.add_argument("--pdf", type=Path, default=None)
    parser.add_argument("--pages-dir", type=Path, default=None)
    parser.add_argument("--ocr-dir", type=Path, default=None)
    parser.add_argument("--out-tales", type=Path, default=None)
    parser.add_argument("--out-report", type=Path, default=None)
    parser.add_argument("--start", type=int, default=None, help="Start PDF page (defaults to game profile's default_start_page).")
    parser.add_argument("--end", type=int, default=None, help="End PDF page.")
    parser.add_argument(
        "--backend",
        choices=["gemini", "tesseract", "rapidocr"],
        default="gemini",
    )
    parser.add_argument("--model", default="gemini-3.5-flash")
    parser.add_argument("--columns", type=int, default=None)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--skip-extract", action="store_true")
    parser.add_argument("--skip-ocr", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    profile = GAME_PROFILES[args.game]
    data_dir = profile.default_data_dir
    pages_dir = args.pages_dir or (data_dir / "pages")
    ocr_dir = args.ocr_dir or (data_dir / "ocr")
    out_tales = args.out_tales or profile.default_out_tales
    out_report = args.out_report or (data_dir / "parse_report.json")
    num_columns = args.columns or profile.num_columns
    start_page = args.start if args.start is not None else profile.default_start_page

    summary: dict = {"game": profile.game_id}

    if not args.skip_extract:
        pdf_path = args.pdf if args.pdf else find_default_pdf(data_dir)
        summary["extract"] = extract_pages(
            pdf_path=pdf_path,
            out_dir=pages_dir,
            start=start_page,
            end=args.end,
            force=args.force,
            book_page_offset=profile.book_page_offset,
        )

    if not args.skip_ocr:
        summary["ocr"] = ocr_pages(
            pages_dir=pages_dir,
            out_dir=ocr_dir,
            start=start_page,
            end=args.end,
            backend=args.backend,
            model_name=args.model,
            num_columns=num_columns,
            force=args.force,
            workers=args.workers,
            prompt=profile.gemini_prompt,
            book_page_offset=profile.book_page_offset,
        )

    summary["parse"] = profile.parse_directory(
        ocr_dir=ocr_dir,
        out_tales=out_tales,
        out_report=out_report,
    )

    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
