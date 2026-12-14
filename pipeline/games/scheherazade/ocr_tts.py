#!/usr/bin/env python3
"""Batch-OCR fetched Arabian Nights TTS paragraph tiles using Gemini Vision."""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import re
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.core.ocr_runner import (
    DailyQuotaExceededError,
    _create_gemini_client,
    load_dotenv,
    ocr_with_gemini,
)

ENTRY_FILE_RE = re.compile(r"^entry_(\d{1,4})$", re.IGNORECASE)
BATCH_HEADER_RE = re.compile(r"^===\s*ENTRY\s+(\d{1,4})\s*===$", re.IGNORECASE)

TTS_BATCH_GEMINI_PROMPT = """Transcribe every labeled paragraph tile in this vertical composite sheet from the Book of Tales (Tales of the Arabian Nights, Z-Man Games 2009 edition) verbatim in strict top-to-bottom order.

Rules:
1. Each tile has a black banner bar directly above it reading `=== ENTRY <ID> ===`. Preserve every `=== ENTRY <ID> ===` line verbatim at the start of its tile's text.
2. Preserve paragraphs separated by a blank line. Join hyphenated line-break words and mid-sentence line wraps cleanly so each paragraph is a single line of text.
3. DIVIDER & OUTCOME BRACKETS: When a paragraph splits into rolled or skill-checked outcome sections, output `~~~` on its own line before the first outcome if a visual rule/break or indentation separates them, and preserve outcome headers verbatim at the start of their paragraph:
   - d6 brackets: `1-2:`, `3-4:`, `5-6:`, `1 or 2:`, `5+:`, etc.
   - Destiny Die brackets: `Minus (-):`, `Blank (0):`, `Plus (+):` (or `-:`, `0:`, `+:`, `-/0:`, `0/+:`).
   - Skill / fallback headers: `Magic (Master):`, `Master Magic:`, `Storytelling (Skill):`, `Otherwise:`, `If not:`, etc.
4. PLAIN TEXT ONLY: Do not use markdown formatting (`**bold**`, `_italic_`, `# headings`, or code fences). Keep cross-references like `See 42`, `Go to 118`, `Turn to 1205`, or `paragraph 1205` verbatim.
5. Keep each bracketed reward summary intact on a single line at the end of its paragraph without splitting brackets across lines, e.g. `[D1 / S2 / W+1 / Blessed]` or `[S1 / W=Poor]`.
6. Do not summarize, paraphrase, skip any tile, or invent IDs. Output plain text only."""

TTS_SINGLE_GEMINI_PROMPT = """Transcribe this paragraph tile from the Book of Tales (Tales of the Arabian Nights, Z-Man Games 2009 edition) verbatim.

Rules:
1. Do not output markdown formatting (`**bold**`, `_italic_`, `# headings`, or code fences).
2. Preserve paragraphs separated by a blank line. Join hyphenated line-break words and mid-sentence line wraps cleanly so each paragraph is a single line of text.
3. Preserve outcome headers verbatim at the start of their paragraph (e.g., `1-2:`, `Minus (-):`, `Blank (0):`, `Plus (+):`, `Magic (Master):`, `Otherwise:`) and separate outcomes with a leading `~~~` line if divided from the prompt.
4. Keep cross-references (`See 42`, `Go to 118`, `paragraph 1205`) and bracketed reward summaries (`[D1 / S2 / W+1 / Blessed]`) intact on single lines.
5. Output plain text only."""


def _load_banner_font(size: int = 24) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def build_batch_sheet(batch: list[tuple[int, Path]]) -> Image.Image:
    """Stitch a batch of paragraph tiles vertically with crisp `=== ENTRY <ID> ===` headers."""
    padding = 24
    header_h = 44
    gap = 18

    opened: list[tuple[int, Image.Image]] = []
    try:
        max_w = 0
        total_h = padding
        for entry_id, path in batch:
            img = Image.open(path).convert("RGB")
            opened.append((entry_id, img))
            if img.width > max_w:
                max_w = img.width
            total_h += header_h + img.height + gap
        total_h = max(padding * 2, total_h - gap + padding)
        canvas_w = max(480, max_w + padding * 2)

        sheet = Image.new("RGB", (canvas_w, total_h), (255, 255, 255))
        draw = ImageDraw.Draw(sheet)
        font = _load_banner_font(24)

        y = padding
        for entry_id, img in opened:
            draw.rectangle(
                [padding, y, canvas_w - padding, y + header_h],
                fill=(18, 22, 32),
            )
            label = f"=== ENTRY {entry_id} ==="
            bbox = draw.textbbox((0, 0), label, font=font)
            tw = bbox[2] - bbox[0]
            th = bbox[3] - bbox[1]
            tx = max(padding + 8, (canvas_w - tw) // 2)
            ty = y + max(4, (header_h - th) // 2 - bbox[1])
            draw.text((tx, ty), label, fill=(255, 255, 255), font=font)
            y += header_h

            x = (canvas_w - img.width) // 2
            sheet.paste(img, (x, y))
            y += img.height + gap

        return sheet
    finally:
        for _, img in opened:
            img.close()


def split_batch_transcript(raw_text: str, expected_ids: list[int]) -> dict[int, str]:
    """Split a batch Gemini transcript into `{entry_id: text}` strictly for expected_ids."""
    expected_set = set(expected_ids)
    results: dict[int, list[str]] = {}
    current_id: int | None = None

    for raw_line in raw_text.splitlines():
        stripped = raw_line.strip()
        if stripped.startswith("```"):
            continue
        match = BATCH_HEADER_RE.match(stripped)
        if match:
            candidate_id = int(match.group(1))
            if candidate_id in expected_set:
                current_id = candidate_id
                results.setdefault(current_id, [])
            else:
                current_id = None
            continue
        if current_id is not None:
            results[current_id].append(raw_line.rstrip())

    return {
        eid: "\n".join(lines).strip()
        for eid, lines in results.items()
        if "\n".join(lines).strip()
    }


def _collect_entry_files(
    entries_dir: Path,
    start: int | None = None,
    end: int | None = None,
    ids: list[int] | None = None,
) -> list[tuple[int, Path]]:
    by_id: dict[int, Path] = {}
    for ext in ("*.png", "*.jpg", "*.jpeg", "*.webp"):
        for path in sorted(entries_dir.glob(ext)):
            match = ENTRY_FILE_RE.match(path.stem)
            if not match:
                continue
            eid = int(match.group(1))
            by_id.setdefault(eid, path)

    if ids is not None:
        id_set = set(ids)
        return [(eid, by_id[eid]) for eid in sorted(by_id) if eid in id_set]

    return [
        (eid, by_id[eid])
        for eid in sorted(by_id)
        if (start is None or eid >= start) and (end is None or eid <= end)
    ]


def _write_entry_ocr_json(
    out_dir: Path,
    entry_id: int,
    img_path: Path,
    model_name: str,
    text: str,
) -> None:
    payload = {
        "entryId": str(entry_id),
        "bookPage": 0,
        "imageFile": img_path.name,
        "backend": "gemini",
        "model": model_name,
        "text": text,
    }
    out_file = out_dir / f"entry_{entry_id:04d}.json"
    out_file.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")


def _process_batch(
    batch: list[tuple[int, Path]],
    out_dir: Path,
    model_name: str,
    gemini_client: object,
    save_debug_sheets: bool,
) -> tuple[list[int], list[dict]]:
    expected_ids = [eid for eid, _ in batch]
    sheet = build_batch_sheet(batch)

    if save_debug_sheets:
        debug_dir = out_dir / "debug_sheets"
        debug_dir.mkdir(parents=True, exist_ok=True)
        sheet_path = debug_dir / f"batch_{expected_ids[0]:04d}_{expected_ids[-1]:04d}.png"
        sheet.save(sheet_path, format="PNG")
        raw_text = ocr_with_gemini(
            sheet_path,
            model_name=model_name,
            client=gemini_client,
            prompt=TTS_BATCH_GEMINI_PROMPT,
        )
    else:
        with tempfile.TemporaryDirectory() as tmp_dir:
            sheet_path = Path(tmp_dir) / f"batch_{expected_ids[0]:04d}_{expected_ids[-1]:04d}.png"
            sheet.save(sheet_path, format="PNG")
            raw_text = ocr_with_gemini(
                sheet_path,
                model_name=model_name,
                client=gemini_client,
                prompt=TTS_BATCH_GEMINI_PROMPT,
            )

    split_map = split_batch_transcript(raw_text, expected_ids)
    succeeded: list[int] = []
    failed: list[dict] = []

    for eid, img_path in batch:
        text = split_map.get(eid, "").strip()
        if not text:
            # Fallback to single-tile OCR if a batch missed or mislabeled an entry
            try:
                single_text = ocr_with_gemini(
                    img_path,
                    model_name=model_name,
                    client=gemini_client,
                    prompt=TTS_SINGLE_GEMINI_PROMPT,
                )
                lines = [
                    ln
                    for ln in single_text.splitlines()
                    if not ln.strip().startswith("```")
                    and not BATCH_HEADER_RE.match(ln.strip())
                ]
                text = "\n".join(lines).strip()
            except DailyQuotaExceededError:
                raise
            except Exception as exc:
                failed.append({"entryId": eid, "error": str(exc)})
                continue

        if not text:
            failed.append({"entryId": eid, "error": "Empty OCR output"})
            continue

        _write_entry_ocr_json(out_dir, eid, img_path, model_name, text)
        succeeded.append(eid)

    return succeeded, failed


def ocr_tts_entries(
    entries_dir: Path,
    out_dir: Path,
    start: int | None = None,
    end: int | None = None,
    ids: list[int] | None = None,
    batch_size: int = 8,
    model_name: str = "gemini-3.5-flash",
    workers: int = 4,
    force: bool = False,
    save_debug_sheets: bool = False,
) -> dict:
    """Batch-OCR fetched TTS tile images into per-entry JSON files under out_dir."""
    out_dir.mkdir(parents=True, exist_ok=True)
    selected = _collect_entry_files(entries_dir, start=start, end=end, ids=ids)
    if not selected:
        raise FileNotFoundError(
            f"No entry_*.png/jpg images found in {entries_dir}. Run fetch_tts.py first."
        )

    load_dotenv()
    gemini_client = _create_gemini_client()

    pending: list[tuple[int, Path]] = []
    skipped = 0
    for eid, path in selected:
        out_file = out_dir / f"entry_{eid:04d}.json"
        if out_file.is_file() and not force:
            skipped += 1
            continue
        pending.append((eid, path))

    eff_batch_size = max(1, batch_size)
    batches = [
        pending[i : i + eff_batch_size] for i in range(0, len(pending), eff_batch_size)
    ]

    processed = 0
    failed: list[dict] = []
    eff_workers = max(1, min(workers, 12))

    if batches:
        if eff_workers == 1 or len(batches) == 1:
            for batch in batches:
                ok_ids, batch_failed = _process_batch(
                    batch,
                    out_dir=out_dir,
                    model_name=model_name,
                    gemini_client=gemini_client,
                    save_debug_sheets=save_debug_sheets,
                )
                processed += len(ok_ids)
                failed.extend(batch_failed)
                print(
                    f"[ocr-tts] batch {batch[0][0]:04d}-{batch[-1][0]:04d}: "
                    f"{len(ok_ids)} ok, {len(batch_failed)} failed",
                    flush=True,
                )
        else:
            pool = ThreadPoolExecutor(max_workers=eff_workers)
            aborted = False
            try:
                future_map = {
                    pool.submit(
                        _process_batch,
                        batch,
                        out_dir,
                        model_name,
                        gemini_client,
                        save_debug_sheets,
                    ): batch
                    for batch in batches
                }
                for fut in as_completed(future_map):
                    batch = future_map[fut]
                    try:
                        ok_ids, batch_failed = fut.result()
                        processed += len(ok_ids)
                        failed.extend(batch_failed)
                        print(
                            f"[ocr-tts] batch {batch[0][0]:04d}-{batch[-1][0]:04d}: "
                            f"{len(ok_ids)} ok, {len(batch_failed)} failed",
                            flush=True,
                        )
                    except DailyQuotaExceededError:
                        aborted = True
                        pool.shutdown(wait=False, cancel_futures=True)
                        raise
                    except Exception as exc:
                        for eid, _ in batch:
                            failed.append({"entryId": eid, "error": str(exc)})
            finally:
                if not aborted:
                    pool.shutdown(wait=True, cancel_futures=False)

    return {
        "selected": len(selected),
        "batches": len(batches),
        "processed": processed,
        "skipped": skipped,
        "failedCount": len(failed),
        "failed": sorted(failed, key=lambda item: item["entryId"]),
        "outDir": str(out_dir),
    }


def _parse_ids_arg(raw: str | None) -> list[int] | None:
    if not raw:
        return None
    return [int(part.strip()) for part in raw.split(",") if part.strip()]


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Batch-OCR Arabian Nights TTS entry tiles using Gemini Vision."
    )
    parser.add_argument("--entries-dir", type=Path, default=Path("data/scheherazade/entries"))
    parser.add_argument("--out-dir", type=Path, default=Path("data/scheherazade/ocr"))
    parser.add_argument("--start", type=int, default=None)
    parser.add_argument("--end", type=int, default=None)
    parser.add_argument("--ids", type=str, default=None)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--model", default="gemini-3.5-flash")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--save-debug-sheets", action="store_true")
    args = parser.parse_args()

    summary = ocr_tts_entries(
        entries_dir=args.entries_dir,
        out_dir=args.out_dir,
        start=args.start,
        end=args.end,
        ids=_parse_ids_arg(args.ids),
        batch_size=args.batch_size,
        model_name=args.model,
        workers=args.workers,
        force=args.force,
        save_debug_sheets=args.save_debug_sheets,
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
