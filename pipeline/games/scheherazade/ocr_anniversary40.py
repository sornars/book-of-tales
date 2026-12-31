#!/usr/bin/env python3
"""Convert 40th Anniversary Edition booklet HEIC scans to JPEGs and run Gemini Vision OCR."""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.core.ocr_runner import (  # noqa: E402
    DailyQuotaExceededError,
    RecitationBlockedError,
    _create_gemini_client,
    load_dotenv,
    ocr_with_gemini,
    ocr_with_rapidocr,
)

DEFAULT_RAW_DIR = REPO_ROOT / "data" / "scheherazade" / "Extra Quests"
DEFAULT_PAGES_DIR = REPO_ROOT / "data" / "scheherazade" / "anniversary40_pages"
DEFAULT_OCR_DIR = REPO_ROOT / "data" / "scheherazade" / "anniversary40_ocr"
DEFAULT_MODEL = "gemini-3.5-flash"

# The 3 card photos in Extra Quests are intentionally excluded from booklet OCR.
EXCLUDED_STEMS = {"IMG_9815", "IMG_9822", "IMG_9823"}
SPECIAL_PAGE_KINDS: dict[str, tuple[int, str]] = {
    "IMG_9824": (1, "rules"),
    "IMG_9825": (2, "tables"),
    "IMG_9826": (3, "matrices"),
}

RULES_PROMPT = """Transcribe ONLY the single main printed page (page 1) from the "New and Changed for the 40th Anniversary Edition of Tales of the Arabian Nights" booklet verbatim.

1. Start with:
=== PAGE 1 ===
2. Ignore any clipped text from the facing page across the spine, borders, or table surface.
3. Preserve the main title, the framed intro callout, and the Golden Rule line.
4. Preserve the heading `Rules`, each rule subsection heading followed by a colon on its own paragraph (e.g., `Secret Goals: ...`, `Time of Day Changes: ...`, `Quest cards: ...`, `Terrain cards: ...`, `City cards: ...`, `Courting the same sex: ...`), the `Secret Goals` player-count table in clean pipe format:
Players | Points
2 | 20
...
and the `Status Cards` heading and paragraph verbatim.
5. Plain text only (no markdown bold/italic/`#` headers or code fences). Do not summarize or skip any text."""

TABLES_PROMPT = """Transcribe ONLY the single main printed page (page 2) from the "New and Changed for the 40th Anniversary Edition of Tales of the Arabian Nights" booklet verbatim.

1. Start with:
=== PAGE 2 ===
2. Ignore any clipped text from the facing page across the spine, fingers/thumbs, borders, or spot illustrations.
3. Preserve the heading `Encounter Cards`, intro text, `Merchant and Dervish:` paragraph, and `Place of Power cards:` paragraph.
4. Transcribe ALL 6 numbered Encounter Tables verbatim with exact row numbers 1 through 12. Format each table header as:
TABLE <ID> (Matrix <LETTER>)
followed by 12 lines formatted as:
<1-12> | <Adjective>
Double-check every single number and spelling (especially Tables 89, 96, 103 for Matrix P and Tables 104, 111, 112 for Matrix Q).
5. Plain text only (no markdown fences or bold/italic)."""

MATRICES_PROMPT = """Transcribe ONLY the single main printed page (page 3) from the "New and Changed for the 40th Anniversary Edition of Tales of the Arabian Nights" booklet verbatim.

1. Start with:
=== PAGE 3 ===
2. Ignore any clipped text from the facing page across the spine, fingers/thumbs, borders, or decorative illustrations.
3. Preserve the heading `New Paragraphs and Changes To Reaction Matrices` and its intro paragraph verbatim.
4. Record the two updated cells explicitly noted in the intro paragraph under:
=== OVERRIDES ===
Matrix B | Doomed | Attack | 1300
Matrix I | Malicious | Attack | 1303
(verify those exact numbers from the bold cells inside Matrices B and I on the page!).
5. Transcribe Matrix P and Matrix Q completely and accurately in pipe-separated tables with their exact column headers (actions) and row labels (adjectives), one row per line:
=== MATRIX P ===
Row | Rob | Accompany | Advise | Bargain | Attack | Trick | Converse
<Label> | <num> | <num> | ...

=== MATRIX Q ===
Row | Rob | Study | Aid | Attack
<Label> | <num> | <num> | <num> | <num>

6. Double-check EVERY single 4-digit paragraph number digit-by-digit against the printed table.
7. Plain text only (no markdown fences or bold/italic)."""

PARAGRAPHS_GEMINI_PROMPT = """Transcribe ONLY the single main centered page photographed from the "New and Changed for the 40th Anniversary Edition of Tales of the Arabian Nights" booklet verbatim in strict 3-column reading order: Column 1 (left, top-to-bottom), then Column 2 (middle, top-to-bottom), then Column 3 (right, top-to-bottom).

CRITICAL PAGE ISOLATION & METADATA:
1. Start your output with EXACTLY this metadata line:
=== PAGE <N> ===
Replace `<N>` with the printed page number centered near the bottom margin of the main page, or `UNKNOWN` if none is visible.
2. STRICT MAIN-PAGE ONLY: Completely ignore any clipped columns, margins, or headings peeking in from the facing page across the center spine/gutter, as well as fingers, thumbs, table surface, or decorative borders. Do NOT transcribe partial text from the adjacent page.
3. Ignore decorative spot illustrations.

CONTENT RULES:
4. ENTRY BANNERS: Output `=== ENTRY <N> ===` ONLY when a shaded gray horizontal banner bar containing a paragraph number (such as `1299`–`1304` or `2701`–`2999`) starts a new numbered paragraph on the main page. Never invent, guess, or increment an entry ID where no shaded banner bar appears.
5. CONTINUATIONS: If Column 1 starts mid-paragraph/mid-outcome from the previous page, or Column 2/3 continues from the previous column, continue transcribing directly without inserting any `=== ENTRY ... ===` line.
6. OUTCOME HEADERS: Preserve ALL-CAPS outcome headers verbatim at the start of their paragraph, including comma-separated skills, statuses, treasures, and `(mandatory)` / `(ALL mandatory)` tags, e.g.:
`NO SKILL:`, `WEAPON USE:`, `ENVIOUS (mandatory):`, `SEA SPACE, ISLAND SPACE (ALL mandatory):`, `WISDOM, QUICK THINKING:`.
7. ROLL/CHOICE LINES: Preserve `Roll one die:` and each bulleted die option on its own line verbatim, e.g.:
`• 1–2: [Go to paragraph 2862]`
Preserve italicized conditional paragraphs (e.g. `If you choose to buy the cure and your Wealth is ...:`) on their own paragraphs verbatim.
8. GRAPHIC REWARD ICONS INSIDE `[...]`: Keep each trailing reward summary intact on a single line with NO extra spaces inside brackets (`[D1/...]`, not `[ D1/... ]`), using standard parentheses `(...)` for inner parentheticals (e.g., `(Max: Rich)`, `(Min: Beggar)`). Translate the three graphic icons accurately by shape and context:
   - 8-pointed star / starburst / compass star (Destiny) -> `D` (e.g. `D1`, `D2`, `D-1`; a `-1` or `-2` WITHOUT `(Min: ...)` is ALWAYS `D-1`/`D-2`, NEVER `W-1`/`W-2`)
   - Tall curved S-shaped scroll (Story) -> `S` (e.g. `S1`, `S2`; NEVER followed by `(Max: ...)` or `(Min: ...)`)
   - Faceted diamond / gem (Wealth) -> `W` (e.g. `W+1 (Max: Rich)`, `W-1 (Min: Beggar)`, `W+2 (Max: Respectable)` — Wealth `W` ALWAYS has `(Max: ...)` or `(Min: ...)`)
   Examples: `[D1/S1/Respected]`, `[S1/W+1 (Max: Rich)]`, `[S1/W-1 (Min: Beggar)/Ensorcelled]`, `[D1/Opportunity to enter the City of Brass]`, `[S1/Lose Diseased]`.
9. PARAGRAPHS & PLAIN TEXT: Separate paragraphs with a blank line. Join hyphenated line-break words and mid-sentence wraps cleanly so each paragraph is a single line of text. Do NOT use markdown formatting (`**bold**`, `_italic_`, `# headings`, or code fences). Do not summarize, paraphrase, or skip any text on the main page."""

COLUMN_CROP_BANDS: tuple[tuple[str, float, float], ...] = (
    ("Column 1 (LEFT column of the main page)", 0.00, 0.42),
    ("Column 2 (MIDDLE column of the main page)", 0.31, 0.71),
    ("Column 3 (RIGHT column of the main page)", 0.60, 1.00),
)

VERTICAL_HALF_BANDS: tuple[tuple[str, float, float], ...] = (
    (
        "Transcribe ONLY complete paragraphs (and any entry banners or choices) that START in the TOP half of this cropped column. Do NOT transcribe partial text cut off at the bottom if it continues past the crop.",
        0.00,
        0.56,
    ),
    (
        "Transcribe ONLY complete paragraphs (and any entry banners or choices) that START in the BOTTOM half of this cropped column. Skip any paragraph whose first line was already visible near the top edge (do not duplicate it).",
        0.46,
        1.00,
    ),
)

COLUMN_PROMPT_TEMPLATE = """Transcribe ONLY {column_label} from this cropped photo of the "New and Changed for the 40th Anniversary Edition of Tales of the Arabian Nights" booklet verbatim, top-to-bottom.
{vertical_scope}

1. Start with:
=== PAGE <N> ===
Replace `<N>` with the printed page number if visible near the bottom margin, or `UNKNOWN`.
2. STRICT SINGLE-COLUMN ONLY: Ignore clipped text from neighboring columns, facing-page bleed, fingers/thumbs, borders, or spot art.
3. Output `=== ENTRY <N> ===` ONLY for shaded gray horizontal banner bars containing paragraph numbers (`1299`–`1304` or `2701`–`2999`).
4. Preserve ALL-CAPS outcome headers (including `(mandatory)` / `(ALL mandatory)`), `Roll one die:` bullets, and trailing reward brackets `[...]` with NO inner spaces.
5. Icons inside `[...]`: 8-pointed star -> `D`, curved S-scroll -> `S`, diamond/gem -> `W` (`W` ALWAYS has `(Max: ...)` or `(Min: ...)`).
6. Plain text only, blank line between paragraphs, join mid-sentence wraps and hyphenated line breaks."""

PAGE_META_RE = re.compile(r"^===\s*PAGE\s+([^\n=]+?)\s*===\s*$", re.MULTILINE | re.IGNORECASE)
BRACKET_SEGMENT_RE = re.compile(r"\[([^\[\]]+)\]")
WEALTH_MIN_MAX_RE = re.compile(r"\b[DSWQ]([+-]\d+\s*\((?:Max|Min)[:.]\s*[^)]+\))")
DESTINY_LOSS_RE = re.compile(r"\bW(-\d+)\b(?!\s*\((?:Max|Min))")
RAPIDOCR_ENTRY_RE = re.compile(r"^(1299|130[0-4]|2[7-9]\d{2})$")
RAPIDOCR_OUTCOME_RE = re.compile(r"^[A-Z][A-Z0-9 ,:()'-]{2,}:")


def normalize_anniversary_reward_brackets(text: str) -> str:
    """Apply book-verified reward icon invariants and trim inner bracket whitespace."""

    def _fix_bracket(match: re.Match[str]) -> str:
        inner = match.group(1).strip()
        inner = WEALTH_MIN_MAX_RE.sub(r"W\1", inner)
        inner = DESTINY_LOSS_RE.sub(r"D\1", inner)
        return f"[{inner}]"

    return BRACKET_SEGMENT_RE.sub(_fix_bracket, text)


def find_magick_exe() -> str:
    exe = shutil.which("magick")
    if not exe:
        raise RuntimeError(
            "ImageMagick (`magick`) not found on PATH. Install ImageMagick or add pillow-heif."
        )
    return exe


def load_overrides(patches_file: Path | None) -> tuple[dict[str, int], dict[str, int]]:
    if patches_file is None or not patches_file.is_file():
        return {}, {}
    data = json.loads(patches_file.read_text(encoding="utf-8"))
    rotations = {
        str(k): int(v) for k, v in (data.get("rotationOverrides") or {}).items()
    }
    page_overrides = {
        str(k): int(v) for k, v in (data.get("pageOverrides") or {}).items()
    }
    return rotations, page_overrides


def probe_oriented_dimensions(heic_path: Path, magick_exe: str) -> tuple[int, int]:
    """Return (width, height) of the HEIC after EXIF auto-orient."""
    res = subprocess.run(
        [magick_exe, "identify", "-auto-orient", "-format", "%w %h", str(heic_path)],
        check=True,
        capture_output=True,
        text=True,
    )
    parts = res.stdout.strip().split()
    if len(parts) != 2:
        raise RuntimeError(f"Could not parse dimensions for {heic_path}: {res.stdout!r}")
    return int(parts[0]), int(parts[1])


def convert_single_heic(
    heic_path: Path,
    out_jpg: Path,
    magick_exe: str,
    force: bool = False,
    rotation_override: int | None = None,
) -> tuple[str, str, int]:
    if not force and out_jpg.is_file() and out_jpg.stat().st_size > 10_000:
        return heic_path.stem, "cached", rotation_override or 0

    rotate_degrees = rotation_override
    if rotate_degrees is None:
        w, h = probe_oriented_dimensions(heic_path, magick_exe)
        rotate_degrees = 90 if w > h else 0

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    cmd = [magick_exe, str(heic_path), "-auto-orient"]
    if rotate_degrees:
        cmd.extend(["-rotate", str(rotate_degrees)])
    cmd.extend(["-resize", "2400x2400>", "-quality", "88", str(out_jpg)])
    subprocess.run(cmd, check=True, capture_output=True)
    return heic_path.stem, "converted", rotate_degrees


def list_booklet_heics(raw_dir: Path, only_stems: set[str] | None = None) -> list[Path]:
    files = sorted(
        p
        for p in raw_dir.iterdir()
        if p.is_file() and p.suffix.lower() == ".heic" and p.stem not in EXCLUDED_STEMS
    )
    if only_stems is not None:
        files = [p for p in files if p.stem in only_stems]
    return files


def convert_all_heic(
    raw_dir: Path,
    pages_dir: Path,
    workers: int,
    force: bool = False,
    only_stems: set[str] | None = None,
    rotation_overrides: dict[str, int] | None = None,
) -> list[Path]:
    heic_files = list_booklet_heics(raw_dir, only_stems=only_stems)
    if not heic_files:
        raise FileNotFoundError(f"No matching booklet .HEIC files found in {raw_dir}")

    magick_exe = find_magick_exe()
    pages_dir.mkdir(parents=True, exist_ok=True)
    rot_map = rotation_overrides or {}

    converted = 0
    cached = 0
    rotated: dict[str, int] = {}
    jpg_paths: list[Path] = []

    with ThreadPoolExecutor(max_workers=max(1, workers)) as executor:
        futures = {
            executor.submit(
                convert_single_heic,
                heic_path,
                pages_dir / f"{heic_path.stem}.jpg",
                magick_exe,
                force,
                rot_map.get(heic_path.stem),
            ): heic_path
            for heic_path in heic_files
        }
        for future in as_completed(futures):
            stem, status, deg = future.result()
            jpg_paths.append(pages_dir / f"{stem}.jpg")
            if status == "converted":
                converted += 1
                if deg:
                    rotated[stem] = deg
            else:
                cached += 1

    print(
        f"[convert] {len(heic_files)} booklet HEIC files ({converted} converted, {cached} cached, {len(rotated)} rotated) -> {pages_dir}",
        flush=True,
    )
    if rotated:
        rot_str = ", ".join(f"{k}:{v}°" for k, v in sorted(rotated.items()))
        print(f"  rotated: {rot_str}", flush=True)
    return sorted(jpg_paths)


def parse_ocr_metadata(raw_text: str, normalize_rewards: bool = True) -> tuple[int | None, str]:
    text = raw_text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if len(lines) >= 2 and lines[-1].strip().startswith("```"):
            text = "\n".join(lines[1:-1]).strip()

    book_page: int | None = None
    page_match = PAGE_META_RE.search(text)
    if page_match:
        val = page_match.group(1).strip()
        if val.isdigit():
            book_page = int(val)

    body_lines = [line for line in text.splitlines() if not PAGE_META_RE.match(line.strip())]
    cleaned_body = "\n".join(body_lines).strip()
    if normalize_rewards:
        cleaned_body = normalize_anniversary_reward_brackets(cleaned_body)
    return book_page, cleaned_body


def slice_tight_column_for_rapidocr(img: Image.Image, col_index: int) -> Image.Image:
    w, h = img.size
    gray = img.convert("L")
    px = gray.load()
    y0, y1 = int(h * 0.15), int(h * 0.85)
    col_dark = [sum(1 for y in range(y0, y1, 4) if px[x, y] < 160) for x in range(w)]
    g1 = min(range(int(w * 0.30), int(w * 0.42)), key=lambda x: col_dark[x])
    g2 = min(range(int(w * 0.60), int(w * 0.72)), key=lambda x: col_dark[x])

    top = int(h * 0.08)
    bottom = int(h * 0.95)
    if col_index == 1:
        x0, x1 = int(w * 0.07), g1
    elif col_index == 2:
        x0, x1 = g1, g2
    elif col_index == 3:
        x0, x1 = g2, int(w * 0.95)
    else:
        raise ValueError(f"Expected col_index in 1..3, got {col_index}")
    return img.crop((x0, top, x1, bottom))


def format_rapidocr_column_text(raw_text: str) -> tuple[int | None, str]:
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    book_page: int | None = None
    if lines and re.fullmatch(r"\d{1,2}", lines[-1]):
        book_page = int(lines.pop())

    blocks: list[str] = []
    cur: list[str] = []

    def _flush() -> None:
        if not cur:
            return
        joined = ""
        for piece in cur:
            if not joined:
                joined = piece
            elif joined.endswith("-") and piece and piece[0].islower():
                joined = joined[:-1] + piece
            else:
                joined = f"{joined} {piece}"
        blocks.append(joined.strip())
        cur.clear()

    for line in lines:
        entry_match = RAPIDOCR_ENTRY_RE.match(line)
        if entry_match:
            _flush()
            blocks.append(f"=== ENTRY {entry_match.group(1)} ===")
            continue
        if RAPIDOCR_OUTCOME_RE.match(line):
            _flush()
            cur.append(line)
            continue
        if cur and cur[-1].endswith("]"):
            _flush()
        cur.append(line)
        if line.endswith("]"):
            _flush()

    _flush()
    formatted = normalize_anniversary_reward_brackets("\n\n".join(blocks).strip())
    return book_page, formatted


def ocr_page_by_columns(
    jpg_path: Path,
    model_name: str,
    gemini_client: object,
) -> tuple[int | None, str, str]:
    book_page: int | None = None
    parts: list[str] = []
    used_rapidocr = False

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_path = Path(tmp_dir)
        with Image.open(jpg_path) as img:
            w, h = img.size
            for idx, (col_label, x0, x1) in enumerate(COLUMN_CROP_BANDS, start=1):
                col_img = img.crop((int(w * x0), 0, int(w * x1), h))
                col_path = tmp_path / f"{jpg_path.stem}_col{idx}.jpg"
                col_img.save(col_path, format="JPEG", quality=92)
                col_prompt = COLUMN_PROMPT_TEMPLATE.format(
                    column_label=col_label,
                    vertical_scope="Transcribe the full vertical height of this column.",
                )
                try:
                    raw_col = ocr_with_gemini(
                        col_path,
                        model_name=model_name,
                        client=gemini_client,
                        prompt=col_prompt,
                    )
                    col_page, col_body = parse_ocr_metadata(raw_col)
                    if book_page is None and col_page is not None:
                        book_page = col_page
                    if col_body:
                        parts.append(col_body)
                except RecitationBlockedError:
                    cw, ch = col_img.size
                    print(
                        f"    [fallback] {jpg_path.stem} col {idx}: RECITATION -> splitting into 2 vertical halves",
                        flush=True,
                    )
                    half_parts: list[str] = []
                    half_page: int | None = None
                    try:
                        for h_idx, (v_scope, y0, y1) in enumerate(VERTICAL_HALF_BANDS, start=1):
                            half_img = col_img.crop((0, int(ch * y0), cw, int(ch * y1)))
                            half_path = tmp_path / f"{jpg_path.stem}_col{idx}_h{h_idx}.jpg"
                            half_img.save(half_path, format="JPEG", quality=92)
                            half_prompt = COLUMN_PROMPT_TEMPLATE.format(
                                column_label=col_label,
                                vertical_scope=v_scope,
                            )
                            raw_half = ocr_with_gemini(
                                half_path,
                                model_name=model_name,
                                client=gemini_client,
                                prompt=half_prompt,
                            )
                            h_page, h_body = parse_ocr_metadata(raw_half)
                            if half_page is None and h_page is not None:
                                half_page = h_page
                            if h_body:
                                half_parts.append(h_body)
                    except RecitationBlockedError:
                        print(
                            f"    [fallback] {jpg_path.stem} col {idx}: RECITATION on half -> falling back to local RapidOCR",
                            flush=True,
                        )
                        used_rapidocr = True
                        tight_col = slice_tight_column_for_rapidocr(img, idx)
                        raw_rapid = ocr_with_rapidocr([tight_col])[0]
                        r_page, r_body = format_rapidocr_column_text(raw_rapid)
                        if book_page is None and r_page is not None:
                            book_page = r_page
                        if r_body:
                            parts.append(r_body)
                    else:
                        if book_page is None and half_page is not None:
                            book_page = half_page
                        parts.extend(half_parts)

    combined = normalize_anniversary_reward_brackets("\n\n".join(parts).strip())
    fallback_mode = "columns+rapidocr" if used_rapidocr else "columns"
    return book_page, combined, fallback_mode


def get_prompt_for_kind(kind: str) -> str:
    if kind == "rules":
        return RULES_PROMPT
    if kind == "tables":
        return TABLES_PROMPT
    if kind == "matrices":
        return MATRICES_PROMPT
    return PARAGRAPHS_GEMINI_PROMPT


def ocr_single_page(
    jpg_path: Path,
    ocr_dir: Path,
    model_name: str,
    gemini_client: object,
    force: bool = False,
    page_override: int | None = None,
) -> tuple[str, str, int | None, str]:
    stem = jpg_path.stem
    special = SPECIAL_PAGE_KINDS.get(stem)
    default_page, kind = special if special else (None, "paragraphs")

    out_file = ocr_dir / f"{stem}.json"
    if not force and out_file.is_file() and out_file.stat().st_size > 20:
        existing = json.loads(out_file.read_text(encoding="utf-8"))
        bp = page_override if page_override is not None else existing.get("bookPage", default_page)
        return stem, "cached", bp, existing.get("kind", kind)

    prompt = get_prompt_for_kind(kind)
    normalize_rewards = kind == "paragraphs"
    fallback_mode: str | None = None

    try:
        raw_text = ocr_with_gemini(
            jpg_path,
            model_name=model_name,
            client=gemini_client,
            prompt=prompt,
        )
        book_page, body_text = parse_ocr_metadata(raw_text, normalize_rewards=normalize_rewards)
    except RecitationBlockedError:
        if kind != "paragraphs":
            raise
        print(
            f"  [fallback] {stem}: RECITATION on full page -> retrying as 3 column crops",
            flush=True,
        )
        book_page, body_text, fallback_mode = ocr_page_by_columns(
            jpg_path,
            model_name=model_name,
            gemini_client=gemini_client,
        )

    if page_override is not None:
        book_page = page_override
    elif book_page is None and default_page is not None:
        book_page = default_page

    payload: dict[str, object] = {
        "sourceFile": jpg_path.name,
        "bookPage": book_page,
        "kind": kind,
        "model": model_name,
    }
    if fallback_mode:
        payload["fallback"] = fallback_mode
    payload["text"] = body_text

    ocr_dir.mkdir(parents=True, exist_ok=True)
    out_file.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return stem, "ocr", book_page, kind


def audit_page_coverage(
    ocr_dir: Path,
    page_overrides: dict[str, int] | None = None,
) -> dict:
    json_files = sorted(ocr_dir.glob("*.json"))
    by_page: dict[int, list[str]] = {}
    unknown_files: list[str] = []
    overrides = page_overrides or {}

    for jf in json_files:
        rec = json.loads(jf.read_text(encoding="utf-8"))
        bp = overrides.get(jf.stem, rec.get("bookPage"))
        if isinstance(bp, int):
            by_page.setdefault(bp, []).append(jf.stem)
        else:
            unknown_files.append(jf.stem)

    pages_sorted = sorted(by_page.keys())
    missing: list[int] = []
    if pages_sorted:
        lo, hi = pages_sorted[0], pages_sorted[-1]
        missing = [p for p in range(lo, hi + 1) if p not in by_page]
    else:
        lo, hi = 0, 0

    duplicates = {p: stems for p, stems in sorted(by_page.items()) if len(stems) > 1}
    report = {
        "totalOcrFiles": len(json_files),
        "uniquePagesFound": len(pages_sorted),
        "pageRange": [lo, hi] if pages_sorted else [],
        "missingPageCount": len(missing),
        "missingPages": missing,
        "duplicatePageCount": len(duplicates),
        "duplicatePages": duplicates,
        "unknownPageCount": len(unknown_files),
        "unknownPages": unknown_files,
    }
    print("\n=== 40th Anniversary Page Coverage Audit ===", flush=True)
    print(json.dumps(report, indent=2), flush=True)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Convert 40th Anniversary Edition booklet HEIC scans and run Gemini Vision OCR."
    )
    parser.add_argument("--raw-dir", type=Path, default=DEFAULT_RAW_DIR)
    parser.add_argument("--pages-dir", type=Path, default=DEFAULT_PAGES_DIR)
    parser.add_argument("--ocr-dir", type=Path, default=DEFAULT_OCR_DIR)
    parser.add_argument("--model", type=str, default=DEFAULT_MODEL)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--files", type=str, default=None)
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--skip-ocr", action="store_true")
    parser.add_argument("--audit-only", action="store_true")
    parser.add_argument("--patches-file", type=Path, default=None)
    args = parser.parse_args()

    load_dotenv(REPO_ROOT / ".env")
    effective_patches = (
        args.patches_file
        if args.patches_file is not None
        else (args.ocr_dir.parent / "anniversary40_ocr_patches.json")
    )
    rotation_overrides, page_overrides = load_overrides(effective_patches)

    if args.audit_only:
        audit_page_coverage(args.ocr_dir, page_overrides=page_overrides)
        return

    only_stems: set[str] | None = None
    if args.files:
        only_stems = {Path(part.strip()).stem for part in args.files.split(",") if part.strip()}

    jpg_paths = convert_all_heic(
        raw_dir=args.raw_dir,
        pages_dir=args.pages_dir,
        workers=args.workers,
        force=args.force,
        only_stems=only_stems,
        rotation_overrides=rotation_overrides,
    )

    if args.skip_ocr:
        return

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set in environment or .env.")

    gemini_client = _create_gemini_client()
    done = 0
    cached = 0
    errors: list[tuple[str, str]] = []
    quota_hit = False

    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as executor:
        futures = {
            executor.submit(
                ocr_single_page,
                jpg_path,
                args.ocr_dir,
                args.model,
                gemini_client,
                args.force,
                page_overrides.get(jpg_path.stem),
            ): jpg_path
            for jpg_path in jpg_paths
        }
        for future in as_completed(futures):
            jpg_path = futures[future]
            try:
                stem, status, bp, kind = future.result()
                if status == "ocr":
                    done += 1
                    print(
                        f"  [ocr {done + cached}/{len(jpg_paths)}] {stem} -> p.{bp} ({kind})",
                        flush=True,
                    )
                else:
                    cached += 1
            except DailyQuotaExceededError as exc:
                quota_hit = True
                errors.append((jpg_path.stem, f"QUOTA: {exc}"))
                print(f"  [quota] {jpg_path.stem}: {exc}", flush=True)
                for f in futures:
                    f.cancel()
                break
            except Exception as exc:  # noqa: BLE001
                errors.append((jpg_path.stem, str(exc)))
                print(f"  [error] {jpg_path.stem}: {exc}", flush=True)

    print(f"[ocr] completed={done} cached={cached} errors={len(errors)}", flush=True)
    if errors:
        for stem, msg in errors:
            print(f"  ERR {stem}: {msg}", flush=True)

    audit_page_coverage(args.ocr_dir, page_overrides=page_overrides)

    if quota_hit:
        sys.exit(2)
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
