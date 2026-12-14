#!/usr/bin/env python3
"""Extract embedded page images from the scanned Book of Tales PDF into data/pages/."""

from __future__ import annotations

import argparse
import glob
import io
import json
from pathlib import Path

from PIL import Image
from pypdf import PdfReader


def find_default_pdf(data_dir: Path) -> Path:
    """Locate the first PDF file inside data_dir."""
    candidates = sorted(
        list(data_dir.glob("*.pdf")) + list(data_dir.glob("*.PDF"))
    )
    if not candidates:
        # Fallback with glob for case-insensitive matching
        matches = sorted(glob.glob(str(data_dir / "*.[pP][dD][fF]")))
        candidates = [Path(m) for m in matches]
    if not candidates:
        raise FileNotFoundError(
            f"No PDF file found in {data_dir}. Place your Book of Tales PDF in data/ or pass --pdf."
        )
    return candidates[0]


def extract_pages(
    pdf_path: Path,
    out_dir: Path,
    start: int = 1,
    end: int | None = None,
    force: bool = False,
    book_page_offset: int = -1,
) -> dict:
    """Extract embedded page images (1-indexed PDF pages) and write manifest.json."""
    out_dir.mkdir(parents=True, exist_ok=True)
    reader = PdfReader(str(pdf_path))
    total_pages = len(reader.pages)

    start_page = max(1, start)
    end_page = min(total_pages, end) if end is not None else total_pages
    if start_page > end_page:
        raise ValueError(f"Invalid page range {start_page}..{end_page} (total {total_pages}).")

    manifest_path = out_dir / "manifest.json"
    existing_pages: dict[int, dict] = {}
    if manifest_path.exists():
        try:
            old_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            for item in old_manifest.get("pages", []):
                existing_pages[int(item["pdfPage"])] = item
        except (OSError, ValueError, KeyError):
            existing_pages = {}

    extracted_count = 0
    skipped_count = 0

    for pdf_page_num in range(start_page, end_page + 1):
        page_obj = reader.pages[pdf_page_num - 1]
        images = list(page_obj.images)
        if not images:
            raise RuntimeError(f"PDF page {pdf_page_num} has no embedded images.")

        image_bytes = images[0].data
        ext = Path(images[0].name).suffix.lower() or ".jpg"
        if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
            ext = ".jpg"

        out_file = out_dir / f"page_{pdf_page_num:03d}{ext}"

        if out_file.exists() and not force and pdf_page_num in existing_pages:
            skipped_count += 1
            continue

        with Image.open(io.BytesIO(image_bytes)) as img:
            width, height = img.size

        if force or not out_file.exists():
            out_file.write_bytes(image_bytes)
            extracted_count += 1
        else:
            skipped_count += 1

        computed = pdf_page_num + book_page_offset
        book_page = computed if computed > 0 else None
        existing_pages[pdf_page_num] = {
            "pdfPage": pdf_page_num,
            "bookPage": book_page,
            "file": out_file.name,
            "width": width,
            "height": height,
            "bytes": len(image_bytes),
        }

    ordered_pages = [existing_pages[k] for k in sorted(existing_pages.keys())]
    manifest = {
        "pdfFile": pdf_path.name,
        "totalPdfPages": total_pages,
        "extractedPages": len(ordered_pages),
        "pages": ordered_pages,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    return {
        "totalPdfPages": total_pages,
        "range": [start_page, end_page],
        "extracted": extracted_count,
        "skipped": skipped_count,
        "manifestPath": str(manifest_path),
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Extract embedded page images from the Book of Tales PDF."
    )
    parser.add_argument(
        "--pdf",
        type=Path,
        default=None,
        help="Path to the PDF file (defaults to first PDF in data/).",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("data/pages"),
        help="Output directory for page images and manifest.json.",
    )
    parser.add_argument("--start", type=int, default=1, help="1-indexed start PDF page.")
    parser.add_argument("--end", type=int, default=None, help="1-indexed end PDF page.")
    parser.add_argument(
        "--book-page-offset",
        type=int,
        default=-1,
        help="Offset added to 1-indexed PDF page number to compute printed bookPage (default: -1).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing extracted page files.",
    )
    args = parser.parse_args()

    pdf_path = args.pdf if args.pdf else find_default_pdf(Path("data"))
    summary = extract_pages(
        pdf_path=pdf_path,
        out_dir=args.out_dir,
        start=args.start,
        end=args.end,
        force=args.force,
        book_page_offset=args.book_page_offset,
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
