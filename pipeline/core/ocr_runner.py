#!/usr/bin/env python3
"""Run OCR on extracted Book of Tales page images into data/ocr/page_NNN.json."""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import io
import json
import os
import random
import re
import shutil
import subprocess
import time
from pathlib import Path

from PIL import Image, ImageOps

DEFAULT_GEMINI_PROMPT = """Transcribe this scanned page from the Book of Tales (Tales of the Arthurian Knights) verbatim in strict reading order: Column 1 (left, top-to-bottom), then Column 2 (middle, top-to-bottom), then Column 3 (right, top-to-bottom).

Rules:
1. Ignore the page number in the bottom margin and decorative corner flourishes.
2. STRICT ENTRY BANNER RULE: Output `=== ENTRY <ID> ===` (or `=== ENTRY Epilogue ===` for Epilogue) ONLY when a solid black ornamental banner box containing a white number (or `Epilogue`) is visibly printed at that exact position on the page. NEVER invent, guess, or increment an entry number where no black banner box exists.
3. COLUMN & PAGE CONTINUATIONS: If Column 1 starts mid-entry from the previous page, or Column 2/3 continues an entry from the previous column, continue transcribing directly without inserting any `=== ENTRY ... ===` line.
4. STRICT WAVY DIVIDER RULE: A thin horizontal wavy line separating a prompt from outcome paragraphs (without a black number box) MUST ALWAYS be output on its own line as `~~~` — NEVER as `=== ENTRY <ID> ===`.
5. Preserve paragraphs separated by a blank line. Join hyphenated line-break words and mid-sentence line wraps cleanly so each paragraph is a single line of text.
6. PLAIN TEXT ONLY: Do not use markdown formatting (`**bold**`, `_italic_`, `# headings`, or code fences). Keep italicized cross-reference choices as single plain-text paragraphs ending with `(NNNN)`. Preserve a literal leading `* ` ONLY when a printed asterisk precedes a special choice.
7. For skill checks where the difficulty is inside a black circle—including compound or composite skills (e.g. `Sword & Shield (5):`, `Wisdom or Endure Hardship (4):`, `Honor (3 + Location #):`, `Total Martial Skill (6 + Location #):`, `Total Courtly Skill (5 + Current Age #):`)—or rank checks (e.g. `Romance (3 Ranks or higher):`, `Romance (0 - 1 Ranks):`), normalize the header at the start of its paragraph as:
Skill Name (Difficulty):
and for failure paragraphs:
Skill Name (Failure):
8. Preserve `<Skill> Victory:` headers verbatim at the start of their outcome paragraphs (e.g. `Mounted Victory:`, `Sword & Shield Victory:`).
9. Keep each bracketed reward summary intact on a single line at the end of its paragraph without splitting brackets across lines, e.g. `[Gain 3 Destiny | 1 Martial Skill of your choice]` or `[Gain Wisdom | Turn immediately to 1673]`.
10. Do not summarize, paraphrase, or skip any text. Output plain text only."""

DEFAULT_ENTRY_BANNER_ID_RE = re.compile(r"\b([1-3]\d{3})\b")
GEMINI_PROMPT = DEFAULT_GEMINI_PROMPT
ENTRY_BANNER_ID_RE = DEFAULT_ENTRY_BANNER_ID_RE


def load_dotenv(env_path: Path = Path(".env")) -> None:
    """Load KEY=VALUE pairs from a local .env file without overriding existing env vars."""
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in {"'", '"'}:
            val = val[1:-1]
        if key:
            os.environ.setdefault(key, val)


def find_tesseract_exe() -> str:
    """Locate the Tesseract OCR executable across env, PATH, and standard Windows install paths."""
    candidates = [
        os.environ.get("TESSERACT_CMD"),
        shutil.which("tesseract"),
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ]
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            return str(candidate)
    raise RuntimeError(
        "Tesseract executable not found. Install Tesseract OCR or set TESSERACT_CMD."
    )


def run_tesseract_on_image(
    img: Image.Image,
    tesseract_exe: str,
    psm: int = 6,
    extra_args: list[str] | None = None,
) -> str:
    """Run Tesseract CLI on a PIL Image via stdin PNG bytes."""
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    cmd = [
        tesseract_exe,
        "stdin",
        "stdout",
        "--psm",
        str(psm),
        *(extra_args or []),
    ]
    proc = subprocess.run(
        cmd,
        input=buf.getvalue(),
        capture_output=True,
        check=True,
    )
    return proc.stdout.decode("utf-8", errors="replace").strip()


def slice_columns(img: Image.Image, num_columns: int = 3) -> list[Image.Image]:
    """Crop decorative margins and split a page image into ordered vertical columns."""
    width, height = img.size
    top = int(height * 0.035)
    bottom = int(height * 0.935)
    left = int(width * 0.045)
    right = int(width * 0.955)

    if num_columns == 3:
        gray = img.convert("L")
        px = gray.load()
        y0, y1 = int(height * 0.15), int(height * 0.85)
        col_dark = [
            sum(1 for y in range(y0, y1, 4) if px[x, y] < 160)
            for x in range(width)
        ]
        g1 = min(range(int(width * 0.28), int(width * 0.40)), key=lambda x: col_dark[x])
        g2 = min(range(int(width * 0.58), int(width * 0.72)), key=lambda x: col_dark[x])
        bounds = [(left, g1), (g1, g2), (g2, right)]
        return [img.crop((x0, top, x1, bottom)) for x0, x1 in bounds]

    usable_width = max(1, right - left)
    col_width = usable_width / num_columns
    crops: list[Image.Image] = []
    for idx in range(num_columns):
        c_left = max(0, int(left + idx * col_width - width * 0.005))
        c_right = min(width, int(left + (idx + 1) * col_width + width * 0.005))
        crops.append(img.crop((c_left, top, c_right, bottom)))
    return crops


def detect_entry_banners(col_gray: Image.Image, page_h: int) -> list[tuple[int, int]]:
    """Detect solid-black horizontal entry header banners inside a grayscale column image."""
    cw, ch = col_gray.size
    px = col_gray.load()
    mx0 = int(cw * 0.22)
    mx1 = int(cw * 0.78)
    samples = max(1, len(range(mx0, mx1, 2)))

    banner_rows: list[int] = []
    for y in range(ch):
        dark = sum(1 for x in range(mx0, mx1, 2) if px[x, y] < 100)
        if dark / samples > 0.55:
            banner_rows.append(y)

    bands: list[list[int]] = []
    for y in banner_rows:
        if not bands or y > bands[-1][1] + 5:
            bands.append([y, y])
        else:
            bands[-1][1] = y

    min_h = max(22, int(page_h * 0.012))
    max_h = int(page_h * 0.045)
    return [(a, b) for a, b in bands if min_h <= (b - a) <= max_h]


def _normalize_banner_ocr_text(
    raw: str,
    entry_banner_re: re.Pattern[str] = DEFAULT_ENTRY_BANNER_ID_RE,
) -> str | None:
    cleaned = raw.strip()
    if not cleaned:
        return None
    if "epilogue" in cleaned.lower():
        return "Epilogue"
    digits = re.sub(r"[^0-9]", "", cleaned)
    if len(digits) == 4 and digits[0] in {"1", "2", "3"}:
        return digits
    match = entry_banner_re.search(cleaned)
    return match.group(1) if match else None


def ocr_entry_banner(
    col_gray: Image.Image,
    y0: int,
    y1: int,
    tesseract_exe: str,
) -> str | None:
    """Invert and OCR a white-on-black entry banner header."""
    cw, ch = col_gray.size
    attempts = [
        (0.26, 0.74, 7),
        (0.20, 0.80, 8),
        (0.24, 0.76, 6),
    ]
    top = max(0, y0 - 4)
    bottom = min(ch, y1 + 4)

    for left_frac, right_frac, psm in attempts:
        crop = col_gray.crop((int(cw * left_frac), top, int(cw * right_frac), bottom))
        inverted = ImageOps.invert(crop)
        binary = inverted.point(lambda v: 0 if v < 140 else 255)
        upscaled = binary.resize((binary.width * 2, binary.height * 2), Image.BICUBIC)
        padded = ImageOps.expand(upscaled, border=20, fill=255)
        raw = run_tesseract_on_image(
            padded,
            tesseract_exe,
            psm=psm,
            extra_args=["-c", "tessedit_char_whitelist=0123456789Epilogueepilogue"],
        )
        parsed = _normalize_banner_ocr_text(raw)
        if parsed:
            return parsed
    return None


def invert_difficulty_circles_inplace(
    col_gray: Image.Image,
    page_w: int,
    page_h: int,
) -> Image.Image:
    """Invert white-on-black difficulty badges inside a column crop so Tesseract reads them."""
    cw, ch = col_gray.size
    dw, dh = max(1, cw // 2), max(1, ch // 2)
    small = col_gray.resize((dw, dh), Image.BILINEAR)
    spx = small.load()

    visited = bytearray(dw * dh)
    candidates: list[tuple[int, int, int, int]] = []

    min_w = 0.016 * page_w
    max_w = 0.048 * page_w
    min_h = 0.011 * page_h
    max_h = 0.030 * page_h

    for y in range(dh):
        row_off = y * dw
        for x in range(dw):
            idx = row_off + x
            if visited[idx] or spx[x, y] >= 95:
                continue
            stack = [(x, y)]
            visited[idx] = 1
            minx = maxx = x
            miny = maxy = y
            cnt = 0
            while stack:
                cx, cy = stack.pop()
                cnt += 1
                if cx < minx:
                    minx = cx
                if cx > maxx:
                    maxx = cx
                if cy < miny:
                    miny = cy
                if cy > maxy:
                    maxy = cy
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < dw and 0 <= ny < dh:
                        nidx = ny * dw + nx
                        if not visited[nidx] and spx[nx, ny] < 95:
                            visited[nidx] = 1
                            stack.append((nx, ny))

            full_w = (maxx - minx + 1) * 2
            full_h = (maxy - miny + 1) * 2
            if min_w <= full_w <= max_w and min_h <= full_h <= max_h:
                ratio = full_w / max(1, full_h)
                fill = cnt / max(1, (maxx - minx + 1) * (maxy - miny + 1))
                if 0.78 <= ratio <= 1.55 and 0.42 <= fill <= 0.90:
                    candidates.append(
                        (
                            max(0, minx * 2 - 2),
                            max(0, miny * 2 - 2),
                            min(cw - 1, maxx * 2 + 3),
                            min(ch - 1, maxy * 2 + 3),
                        )
                    )

    if not candidates:
        return col_gray

    out = col_gray.copy()
    opx = out.load()

    for bx0, by0, bx1, by1 in candidates:
        bw = bx1 - bx0 + 1
        bh = by1 - by0 + 1
        box_dark = bytearray(bw * bh)

        # Seed flood-fill from dark pixels (< 115) near the center of the box
        cx_mid, cy_mid = bw // 2, bh // 2
        seed: tuple[int, int] | None = None
        for dy in range(-bh // 3, bh // 3 + 1):
            for dx in range(-bw // 3, bw // 3 + 1):
                sx, sy = cx_mid + dx, cy_mid + dy
                if 0 <= sx < bw and 0 <= sy < bh and opx[bx0 + sx, by0 + sy] < 115:
                    seed = (sx, sy)
                    break
            if seed:
                break
        if not seed:
            continue

        stack = [seed]
        box_dark[seed[1] * bw + seed[0]] = 1
        while stack:
            lx, ly = stack.pop()
            for nx, ny in ((lx - 1, ly), (lx + 1, ly), (lx, ly - 1), (lx, ly + 1)):
                if 0 <= nx < bw and 0 <= ny < bh:
                    nidx = ny * bw + nx
                    if not box_dark[nidx] and opx[bx0 + nx, by0 + ny] < 115:
                        box_dark[nidx] = 1
                        stack.append((nx, ny))

        # Find light pixels reachable from box perimeter (outside the oval)
        outside = bytearray(bw * bh)
        border_stack: list[tuple[int, int]] = []
        for lx in range(bw):
            for ly in (0, bh - 1):
                idx = ly * bw + lx
                if not box_dark[idx] and not outside[idx]:
                    outside[idx] = 1
                    border_stack.append((lx, ly))
        for ly in range(bh):
            for lx in (0, bw - 1):
                idx = ly * bw + lx
                if not box_dark[idx] and not outside[idx]:
                    outside[idx] = 1
                    border_stack.append((lx, ly))

        while border_stack:
            lx, ly = border_stack.pop()
            for nx, ny in ((lx - 1, ly), (lx + 1, ly), (lx, ly - 1), (lx, ly + 1)):
                if 0 <= nx < bw and 0 <= ny < bh:
                    nidx = ny * bw + nx
                    if not box_dark[nidx] and not outside[nidx]:
                        outside[nidx] = 1
                        border_stack.append((nx, ny))

        interior_light = [
            (lx, ly)
            for ly in range(bh)
            for lx in range(bw)
            if not box_dark[ly * bw + lx]
            and not outside[ly * bw + lx]
            and opx[bx0 + lx, by0 + ly] >= 125
        ]
        if len(interior_light) < 12:
            continue

        # Replace oval background with white and enclosed digit pixels with crisp black
        for ly in range(bh):
            for lx in range(bw):
                if box_dark[ly * bw + lx]:
                    opx[bx0 + lx, by0 + ly] = 255
        for lx, ly in interior_light:
            opx[bx0 + lx, by0 + ly] = 0

    return out


def detect_wavy_dividers(chunk_gray: Image.Image) -> list[int]:
    """Detect y-coordinates of horizontal wavy dividers inside a column segment."""
    cw, ch = chunk_gray.size
    if ch < 50 or cw < 60:
        return []

    px = chunk_gray.load()
    x0, x1 = int(cw * 0.15), int(cw * 0.85)
    span = max(1, x1 - x0)
    samples = max(1, len(range(x0, x1, 2)))
    row_density = [
        sum(1 for x in range(x0, x1, 2) if px[x, y] < 135) / samples
        for y in range(ch)
    ]

    dividers: list[int] = []
    y = 18
    while y < ch - 18:
        if row_density[y] >= 0.08:
            y_end = y
            while y_end + 1 < ch - 18 and row_density[y_end + 1] >= 0.04:
                y_end += 1
            band_h = y_end - y + 1
            if 3 <= band_h <= 14:
                above_clear = all(row_density[k] < 0.015 for k in range(y - 16, y - 1))
                below_clear = all(
                    row_density[k] < 0.015 for k in range(y_end + 2, min(ch, y_end + 18))
                )
                if above_clear and below_clear:
                    # Verify continuous horizontal ink coverage across the column width
                    covered = sum(
                        1
                        for x in range(x0, x1, 2)
                        if any(px[x, ry] < 145 for ry in range(max(0, y - 1), min(ch, y_end + 2)))
                    )
                    if covered / samples >= 0.80:
                        dividers.append((y + y_end) // 2)
                        y = y_end + 18
                        continue
        y += 1
    return dividers


def _clean_column_text(raw: str) -> str:
    lines = raw.splitlines()
    # Drop isolated 1-3 digit page numbers or 1-3 char ornamental banner scraps at column edges
    noise_re = re.compile(r"^\s*(?:\d{1,3}|[A-Za-z]{1,3}|[=~_\-]{2,})\s*$")
    while lines and (not lines[0].strip() or noise_re.match(lines[0])):
        lines.pop(0)
    while lines and (not lines[-1].strip() or noise_re.match(lines[-1])):
        lines.pop()
    return "\n".join(lines).strip()


def _stitch_column_texts(columns_text: list[str]) -> str:
    """Stitch ordered column texts, merging mid-sentence wraps across columns cleanly."""
    stitched_lines: list[str] = []
    for col in columns_text:
        col_lines = [ln.rstrip() for ln in col.splitlines()]
        if not col_lines:
            continue
        if not stitched_lines:
            stitched_lines.extend(col_lines)
            continue

        last_non_empty = next(
            (ln.strip() for ln in reversed(stitched_lines) if ln.strip()), ""
        )
        first_non_empty = next((ln.strip() for ln in col_lines if ln.strip()), "")

        starts_header = first_non_empty.startswith("===") or first_non_empty == "~~~"
        ends_sentence = bool(last_non_empty) and last_non_empty[-1] in '.!?"\u201d]'
        starts_upper = bool(first_non_empty) and (
            first_non_empty[0].isupper() or first_non_empty[0] in '"\u201c*'
        )

        if starts_header or (ends_sentence and starts_upper):
            stitched_lines.append("")
        stitched_lines.extend(col_lines)

    return "\n".join(stitched_lines).strip()


def ocr_with_tesseract(
    crops: list[Image.Image],
    page_size: tuple[int, int] | None = None,
    tesseract_exe: str | None = None,
) -> list[str]:
    """Run local Tesseract OCR on each cropped column image with banner & badge handling."""
    exe = tesseract_exe or find_tesseract_exe()
    page_w, page_h = page_size if page_size else (crops[0].width * 3, crops[0].height)

    columns: list[str] = []
    for crop in crops:
        col_gray = crop.convert("L")
        banners = detect_entry_banners(col_gray, page_h=page_h)

        segments: list[tuple[str, str | tuple[int, int]]] = []
        cursor = 0
        for b_start, b_end in banners:
            seg_end = max(cursor, b_start - 8)
            if seg_end - cursor >= 20:
                segments.append(("text", (cursor, seg_end)))
            entry_id = ocr_entry_banner(col_gray, b_start, b_end, exe)
            if entry_id:
                segments.append(("entry", entry_id))
            cursor = min(col_gray.height, b_end + 10)
        if col_gray.height - cursor >= 20:
            segments.append(("text", (cursor, col_gray.height)))

        col_parts: list[str] = []
        for kind, payload in segments:
            if kind == "entry":
                col_parts.append(f"=== ENTRY {payload} ===")
                continue

            seg_y0, seg_y1 = payload  # type: ignore[misc]
            seg_img = col_gray.crop((0, seg_y0, col_gray.width, seg_y1))
            seg_img = invert_difficulty_circles_inplace(seg_img, page_w=page_w, page_h=page_h)

            dividers = detect_wavy_dividers(seg_img)
            sub_bounds: list[tuple[int, int]] = []
            sub_cursor = 0
            for div_y in dividers:
                if div_y - sub_cursor >= 16:
                    sub_bounds.append((sub_cursor, max(sub_cursor + 1, div_y - 4)))
                sub_cursor = min(seg_img.height, div_y + 4)
            if seg_img.height - sub_cursor >= 16:
                sub_bounds.append((sub_cursor, seg_img.height))

            for idx, (sy0, sy1) in enumerate(sub_bounds):
                if idx > 0:
                    col_parts.append("~~~")
                sub_img = seg_img.crop((0, sy0, seg_img.width, sy1))
                text = _clean_column_text(run_tesseract_on_image(sub_img, exe, psm=6))
                if text:
                    col_parts.append(text)

        columns.append("\n\n".join(col_parts).strip())

    return columns


def _create_gemini_client() -> object:
    try:
        from google import genai
    except ImportError as exc:
        raise RuntimeError(
            "google-genai is not installed. Run `uv sync --extra gemini` to use --backend gemini."
        ) from exc

    load_dotenv()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Add it to .env or your environment before running --backend gemini."
        )
    return genai.Client(api_key=api_key)


class DailyQuotaExceededError(RuntimeError):
    """Raised when the Gemini API daily request quota is exhausted."""


class RecitationBlockedError(RuntimeError):
    """Raised when Gemini blocks OCR output with finish_reason=RECITATION."""


def ocr_with_gemini(
    image_path: Path,
    model_name: str,
    client: object | None = None,
    prompt: str = DEFAULT_GEMINI_PROMPT,
) -> str:
    """Run Vision OCR on the full page image using google-genai."""
    from google.genai import types

    genai_client = client if client is not None else _create_gemini_client()
    configs = [
        types.GenerateContentConfig(
            temperature=0.0,
            thinking_config=types.ThinkingConfig(thinking_budget=0),
        ),
        types.GenerateContentConfig(
            temperature=0.0,
            thinking_config=types.ThinkingConfig(thinking_level="minimal"),
        ),
        types.GenerateContentConfig(temperature=0.0),
    ]
    config_idx = 0

    with Image.open(image_path) as img:
        for attempt in range(5):
            try:
                response = genai_client.models.generate_content(
                    model=model_name,
                    contents=[prompt, img],
                    config=configs[config_idx],
                )
                text = (response.text or "").strip()
                if not text:
                    cand = response.candidates[0] if getattr(response, "candidates", None) else None
                    finish_reason = getattr(cand, "finish_reason", None)
                    prompt_feedback = getattr(response, "prompt_feedback", None)
                    if "recitation" in str(finish_reason).lower():
                        raise RecitationBlockedError(
                            f"Gemini blocked OCR due to recitation (finish_reason={finish_reason}, prompt_feedback={prompt_feedback})"
                        )
                    raise RuntimeError(
                        f"Gemini returned empty OCR text (finish_reason={finish_reason}, prompt_feedback={prompt_feedback})"
                    )
                return text
            except RecitationBlockedError:
                raise
            except Exception as exc:
                msg = str(exc).lower()
                if (
                    "perday" in msg
                    or "requestsperday" in msg
                    or "requests per day" in msg
                    or "credits are depleted" in msg
                    or "prepayment" in msg
                    or "402" in msg
                ):
                    raise DailyQuotaExceededError(str(exc)) from exc
                if (
                    ("400" in msg or "invalid_argument" in msg)
                    and config_idx + 1 < len(configs)
                ):
                    config_idx += 1
                    continue
                if (
                    "api_key" in msg
                    or "api key not valid" in msg
                    or "permission_denied" in msg
                    or "not_found" in msg
                    or "404" in msg
                ):
                    raise
                if attempt == 4:
                    raise
                time.sleep(2 ** (attempt + 1) + random.uniform(0.0, 1.5))
    return ""


def ocr_with_rapidocr(crops: list[Image.Image], engine: object | None = None) -> list[str]:
    """Run local RapidOCR on each cropped column image."""
    try:
        import numpy as np
        from rapidocr_onnxruntime import RapidOCR
    except ImportError as exc:
        raise RuntimeError(
            "rapidocr-onnxruntime is not installed. Run `uv sync --extra rapidocr`."
        ) from exc

    ocr_engine = engine if engine is not None else RapidOCR()
    columns: list[str] = []
    for crop in crops:
        result, _ = ocr_engine(np.array(crop))
        lines = [item[1] for item in (result or []) if len(item) >= 2]
        columns.append("\n".join(lines).strip())
    return columns


def parse_page_number(path: Path) -> int | None:
    match = re.search(r"page_(\d+)", path.stem)
    return int(match.group(1)) if match else None


def _process_single_page(
    img_path: Path,
    pdf_page: int,
    out_file: Path,
    backend: str,
    model_name: str,
    num_columns: int,
    save_debug_crops: bool,
    out_dir: Path,
    tesseract_exe: str | None,
    rapid_engine: object | None,
    gemini_client: object | None = None,
    prompt: str = DEFAULT_GEMINI_PROMPT,
    book_page_offset: int = -1,
) -> int:
    computed = pdf_page + book_page_offset
    book_page = computed if computed > 0 else None

    if backend == "gemini":
        text = ocr_with_gemini(
            img_path,
            model_name=model_name,
            client=gemini_client,
            prompt=prompt,
        )
        columns_text = [text]
    else:
        with Image.open(img_path) as img:
            page_size = img.size
            crops = slice_columns(img, num_columns=num_columns)
            if save_debug_crops:
                debug_dir = out_dir / "debug_crops"
                debug_dir.mkdir(parents=True, exist_ok=True)
                for idx, crop in enumerate(crops, start=1):
                    crop.save(debug_dir / f"page_{pdf_page:03d}_col{idx}.jpg")
            if backend == "tesseract":
                columns_text = ocr_with_tesseract(
                    crops,
                    page_size=page_size,
                    tesseract_exe=tesseract_exe,
                )
            elif backend == "rapidocr":
                columns_text = ocr_with_rapidocr(crops, engine=rapid_engine)
            else:
                raise ValueError(f"Unsupported OCR backend: {backend}")
        text = _stitch_column_texts(columns_text)

    payload = {
        "pdfPage": pdf_page,
        "bookPage": book_page,
        "imageFile": img_path.name,
        "backend": backend,
        "columns": columns_text,
        "text": text,
    }
    out_file.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return pdf_page


def ocr_pages(
    pages_dir: Path,
    out_dir: Path,
    start: int = 2,
    end: int | None = None,
    backend: str = "gemini",
    model_name: str = "gemini-3.5-flash",
    num_columns: int = 3,
    force: bool = False,
    save_debug_crops: bool = False,
    workers: int = 4,
    prompt: str = DEFAULT_GEMINI_PROMPT,
    book_page_offset: int = -1,
) -> dict:
    """Process extracted page images into per-page OCR JSON files."""
    out_dir.mkdir(parents=True, exist_ok=True)
    image_files = sorted(
        list(pages_dir.glob("page_*.jpg"))
        + list(pages_dir.glob("page_*.jpeg"))
        + list(pages_dir.glob("page_*.png"))
    )
    if not image_files:
        raise FileNotFoundError(
            f"No page_*.jpg images found in {pages_dir}. Run pipeline/extract_pages.py first."
        )

    load_dotenv()
    tesseract_exe = find_tesseract_exe() if backend == "tesseract" else None
    gemini_client = _create_gemini_client() if backend == "gemini" else None
    rapid_engine = None
    if backend == "rapidocr":
        try:
            from rapidocr_onnxruntime import RapidOCR

            rapid_engine = RapidOCR()
        except ImportError as exc:
            raise RuntimeError(
                "rapidocr-onnxruntime is not installed. Run `uv sync --extra rapidocr`."
            ) from exc

    jobs: list[tuple[Path, int, Path]] = []
    skipped = 0

    for img_path in image_files:
        pdf_page = parse_page_number(img_path)
        if pdf_page is None:
            continue
        if pdf_page < start:
            continue
        if end is not None and pdf_page > end:
            continue

        out_file = out_dir / f"page_{pdf_page:03d}.json"
        if out_file.exists() and not force:
            skipped += 1
            continue
        jobs.append((img_path, pdf_page, out_file))

    processed = 0
    failed_pages: list[dict] = []
    if backend == "gemini":
        effective_workers = min(max(1, workers), 12)
    elif backend == "tesseract":
        effective_workers = max(1, workers)
    else:
        effective_workers = 1

    if effective_workers == 1:
        for img_path, pdf_page, out_file in jobs:
            try:
                done_page = _process_single_page(
                    img_path,
                    pdf_page,
                    out_file,
                    backend,
                    model_name,
                    num_columns,
                    save_debug_crops,
                    out_dir,
                    tesseract_exe,
                    rapid_engine,
                    gemini_client,
                    prompt,
                    book_page_offset,
                )
                processed += 1
                print(
                    f"[ocr] page {done_page:03d} ({processed + len(failed_pages)}/{len(jobs)})",
                    flush=True,
                )
            except DailyQuotaExceededError as exc:
                print(
                    f"[ocr] ABORTING: daily quota exceeded on page {pdf_page:03d} "
                    f"(completed {processed} pages): {exc}",
                    flush=True,
                )
                raise
            except Exception as exc:
                failed_pages.append({"pdfPage": pdf_page, "error": str(exc)})
                print(f"[ocr] FAILED page {pdf_page:03d}: {exc}", flush=True)
    else:
        pool = ThreadPoolExecutor(max_workers=effective_workers)
        aborted = False
        try:
            future_map = {
                pool.submit(
                    _process_single_page,
                    img_path,
                    pdf_page,
                    out_file,
                    backend,
                    model_name,
                    num_columns,
                    save_debug_crops,
                    out_dir,
                    tesseract_exe,
                    rapid_engine,
                    gemini_client,
                    prompt,
                    book_page_offset,
                ): pdf_page
                for img_path, pdf_page, out_file in jobs
            }
            for fut in as_completed(future_map):
                pdf_page = future_map[fut]
                try:
                    done_page = fut.result()
                    processed += 1
                    print(
                        f"[ocr] page {done_page:03d} ({processed + len(failed_pages)}/{len(jobs)})",
                        flush=True,
                    )
                except DailyQuotaExceededError as exc:
                    aborted = True
                    print(
                        f"[ocr] ABORTING: daily quota exceeded on page {pdf_page:03d} "
                        f"(completed {processed} pages): {exc}",
                        flush=True,
                    )
                    pool.shutdown(wait=False, cancel_futures=True)
                    raise
                except Exception as exc:
                    failed_pages.append({"pdfPage": pdf_page, "error": str(exc)})
                    print(f"[ocr] FAILED page {pdf_page:03d}: {exc}", flush=True)
        finally:
            if not aborted:
                pool.shutdown(wait=True, cancel_futures=False)

    return {
        "backend": backend,
        "processed": processed,
        "skipped": skipped,
        "failedCount": len(failed_pages),
        "failedPages": sorted(failed_pages, key=lambda item: item["pdfPage"]),
        "outDir": str(out_dir),
    }


def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(
        description="Run OCR on extracted Book of Tales page images."
    )
    parser.add_argument("--pages-dir", type=Path, default=Path("data/pages"))
    parser.add_argument("--out-dir", type=Path, default=Path("data/ocr"))
    parser.add_argument("--start", type=int, default=2, help="Start PDF page (2 = book p. 1).")
    parser.add_argument("--end", type=int, default=None, help="End PDF page.")
    parser.add_argument(
        "--backend",
        choices=["gemini", "tesseract", "rapidocr"],
        default="gemini",
        help="OCR backend to use.",
    )
    parser.add_argument(
        "--model",
        default="gemini-3.5-flash",
        help="Gemini model name when --backend gemini is used.",
    )
    parser.add_argument("--columns", type=int, default=3, help="Column count for local OCR crops.")
    parser.add_argument("--workers", type=int, default=4, help="Concurrent page workers.")
    parser.add_argument("--force", action="store_true", help="Re-OCR already completed pages.")
    parser.add_argument(
        "--book-page-offset",
        type=int,
        default=-1,
        help="Offset added to 1-indexed PDF page number to compute printed bookPage (default: -1).",
    )
    parser.add_argument(
        "--save-debug-crops",
        action="store_true",
        help="Save column crop images under data/ocr/debug_crops/.",
    )
    args = parser.parse_args()

    summary = ocr_pages(
        pages_dir=args.pages_dir,
        out_dir=args.out_dir,
        start=args.start,
        end=args.end,
        backend=args.backend,
        model_name=args.model,
        num_columns=args.columns,
        force=args.force,
        save_debug_crops=args.save_debug_crops,
        workers=args.workers,
        book_page_offset=args.book_page_offset,
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
