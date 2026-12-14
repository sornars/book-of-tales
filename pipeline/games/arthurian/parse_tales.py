#!/usr/bin/env python3
"""Parse per-page OCR JSON files into structured public/tales.json and data/parse_report.json."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.core.ocr_patches import apply_ocr_patches, load_ocr_patches

ENTRY_MARKER_RE = re.compile(r"^===\s*ENTRY\s+([0-9]{4}|epilogue)\s*===$", re.IGNORECASE)
STANDALONE_HEADER_RE = re.compile(r"^\s*([1-3][0-9]{3}|epilogue)\s*$", re.IGNORECASE)
WAVY_DIVIDER_RE = re.compile(r"^\s*[~—–\-_=*]{3,}\s*$")
CHOICE_LINE_RE = re.compile(r"^([*•·«»]\s*)?(.+?)\((\d{4})\)\s*[.,]?\s*$")
CHOICE_START_RE = re.compile(r"^\s*(?:[*•·«»]\s*)?(?:You may|Instead, you may)\b")
CHOICE_END_RE = re.compile(r"\(\d{4}\)\s*[.,]?\s*$")
SKILL_OUTCOME_RE = re.compile(
    r"^([A-Za-z][A-Za-z &'\-]+?)\s*\(([^)]+)\)\s*[:;]\s*(.*)$"
)
VICTORY_OUTCOME_RE = re.compile(
    r"^([A-Za-z][A-Za-z &'\-]+?)\s+Victory\s*[:;]\s*(.*)$"
)
INLINE_DECISION_RE = re.compile(
    r"^([A-Z\"'\u201c\u2018][^:]{2,70})\s*[:;]\s+(.+)$"
)
STRAY_PAGE_NUM_RE = re.compile(r"^\s*\d{1,3}\s*$")
PROMPT_HINT_RE = re.compile(r"\b(you may use|afterwards, read|select the)\b", re.IGNORECASE)
REWARD_BRACKET_RE = re.compile(r"\[([^\[\]]+)\]\s*$")
CROSS_REF_RE = re.compile(r"\((\d{4})\)")
DIRECT_REF_RE = re.compile(
    r"\b(?:turn(?:\s+immediately)?\s+to|go\s+to|see)\s+(\d{4})\b",
    re.IGNORECASE,
)


def extract_cross_refs(texts: list[str]) -> list[str]:
    joined = " ".join(texts)
    refs = set(CROSS_REF_RE.findall(joined))
    refs.update(DIRECT_REF_RE.findall(joined))
    return sorted(refs)


def slugify_id(text: str, index: int) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or f"outcome-{index}"


def split_paragraphs(lines: list[str]) -> list[str]:
    """Join wrapped lines inside blank-line-separated paragraphs and fix soft hyphens."""
    paragraphs: list[str] = []
    buf: list[str] = []

    def flush() -> None:
        if not buf:
            return
        joined = ""
        for line in buf:
            stripped = line.strip()
            if not stripped:
                continue
            if joined.endswith("-") and stripped[:1].islower():
                joined = joined[:-1] + stripped
            elif joined:
                joined = f"{joined} {stripped}"
            else:
                joined = stripped
        if joined:
            paragraphs.append(joined)
        buf.clear()

    for line in lines:
        stripped = line.strip()
        if not stripped:
            flush()
            continue

        # Start a fresh paragraph when a choice or skill-outcome header begins without a blank line
        if buf and (
            SKILL_OUTCOME_RE.match(stripped)
            or VICTORY_OUTCOME_RE.match(stripped)
            or (CHOICE_START_RE.match(stripped) and not PROMPT_HINT_RE.search(stripped))
        ):
            flush()

        buf.append(line)

        if CHOICE_END_RE.search(stripped) and len(" ".join(buf)) < 260:
            flush()
    flush()
    return paragraphs


def extract_rewards(paragraphs: list[str]) -> tuple[list[str], list[str]]:
    """Extract trailing bracketed reward pills [Gain ... | ...] from outcome or entry paragraphs."""
    if not paragraphs:
        return paragraphs, []
    cleaned = list(paragraphs)
    rewards: list[str] = []

    if len(cleaned) >= 2 and "]" in cleaned[-1] and "[" not in cleaned[-1]:
        prev = cleaned[-2]
        last_open = prev.rfind("[")
        last_close = prev.rfind("]")
        if last_open > last_close:
            merged = f"{prev} {cleaned[-1]}".strip()
            cleaned = cleaned[:-2] + [merged]

    last = cleaned[-1]
    match = REWARD_BRACKET_RE.search(last)
    if match:
        raw_rewards = match.group(1)
        rewards = [part.strip() for part in raw_rewards.split("|") if part.strip()]
        prefix = last[: match.start()].strip()
        if prefix:
            cleaned[-1] = prefix
        else:
            cleaned.pop()

    return cleaned, rewards


def parse_outcome_block(paragraphs: list[str], index: int) -> dict | None:
    """Parse a single outcome section starting after the wavy divider."""
    if not paragraphs:
        return None

    first = paragraphs[0]
    rest = paragraphs[1:]

    skill_match = SKILL_OUTCOME_RE.match(first)
    if skill_match:
        skill = re.sub(r"\s+", " ", skill_match.group(1)).strip()
        raw_paren = re.sub(r"\s+", " ", skill_match.group(2)).strip()
        # Strip stray circle-edge OCR tokens like '_' or '|' or '.' adjacent to digits
        raw_paren = re.sub(r"(?:^|\s)[_|.,]+(?=\s|\d|\+|$)", " ", raw_paren)
        raw_paren = re.sub(r"(\d)[_|.,]+(?=\s|$)", r"\1", raw_paren)
        paren_content = re.sub(r"\s+", " ", raw_paren).strip()
        first_body = skill_match.group(3).strip()
        is_failure = paren_content.lower() == "failure"
        difficulty = None if is_failure else paren_content
        label = f"{skill} ({paren_content})"
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards)
        return {
            "id": slugify_id(label, index),
            "label": label,
            "skill": skill,
            "difficulty": difficulty,
            "isFailure": is_failure,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    victory_match = VICTORY_OUTCOME_RE.match(first)
    if victory_match:
        skill = re.sub(r"\s+", " ", victory_match.group(1)).strip()
        first_body = victory_match.group(2).strip()
        label = f"{skill} Victory"
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards)
        return {
            "id": slugify_id(label, index),
            "label": label,
            "skill": skill,
            "isFailure": False,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    decision_match = INLINE_DECISION_RE.match(first)
    if decision_match:
        label = decision_match.group(1).strip().strip("\"'“”‘’")
        first_body = decision_match.group(2).strip()
        body = [first_body] + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards)
        return {
            "id": slugify_id(label, index),
            "label": label,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    return None


def parse_entry_lines(entry_id: str, start_page: int, raw_lines: list[str]) -> dict:
    """Parse raw lines belonging to a single entry into a structured TaleEntry."""
    # Split on wavy divider if present
    pre_divider: list[str] = []
    post_divider: list[str] = []
    seen_divider = False

    for line in raw_lines:
        if WAVY_DIVIDER_RE.match(line):
            if not seen_divider:
                seen_divider = True
            else:
                post_divider.append("")
            continue
        if seen_divider:
            post_divider.append(line)
        else:
            pre_divider.append(line)

    pre_paragraphs = split_paragraphs(pre_divider)
    post_paragraphs = split_paragraphs(post_divider) if post_divider else []

    # Always split at the first explicit Skill (X):, <Skill> Victory:, or un-divided decision block
    for idx, para in enumerate(pre_paragraphs):
        is_explicit_skill = bool(SKILL_OUTCOME_RE.match(para) or VICTORY_OUTCOME_RE.match(para))
        is_inline_branch = bool(INLINE_DECISION_RE.match(para)) and (
            entry_id == "epilogue"
            or para.startswith("If this is the Age")
            or para.startswith("If Divinity")
            or para.startswith("If Romance")
            or para.startswith("If Villainy")
            or para.startswith("If your highest")
            or (
                idx > 0
                and bool(
                    re.search(
                        r"(?:read the appropriate section|see below|select the highest)",
                        pre_paragraphs[idx - 1],
                        re.IGNORECASE,
                    )
                )
            )
        )
        if is_explicit_skill or is_inline_branch:
            post_paragraphs = pre_paragraphs[idx:] + post_paragraphs
            pre_paragraphs = pre_paragraphs[:idx]
            seen_divider = True
            break

    condition: str | None = None
    narrative: list[str] = []
    choices: list[dict] = []
    skill_prompt: str | None = None

    for idx, para in enumerate(pre_paragraphs):
        if (
            idx <= 1
            and condition is None
            and re.match(r"^(If you have Story Token|If you possess|If you are )", para, re.IGNORECASE)
        ):
            condition = para
            continue

        choice_match = CHOICE_LINE_RE.match(para)
        if choice_match and len(para) < 260:
            has_star = bool(choice_match.group(1))
            choice_text = choice_match.group(2).strip().rstrip(".")
            if not choice_text.endswith("."):
                choice_text = f"{choice_text}."
            choices.append(
                {
                    "text": choice_text,
                    "targetId": choice_match.group(3),
                    "requiresCondition": has_star,
                }
            )
            continue

        narrative.append(para)

    if seen_divider and narrative:
        last_para = narrative[-1]
        if PROMPT_HINT_RE.search(last_para):
            skill_prompt = narrative.pop()

    outcomes: list[dict] = []
    if post_paragraphs:
        # Extract any trailing standalone cross-reference choices that followed a second divider
        remaining_post: list[str] = []
        for para in post_paragraphs:
            choice_match = CHOICE_LINE_RE.match(para)
            if choice_match and len(para) < 260 and not SKILL_OUTCOME_RE.match(para):
                has_star = bool(choice_match.group(1))
                choice_text = choice_match.group(2).strip().rstrip(".")
                if not choice_text.endswith("."):
                    choice_text = f"{choice_text}."
                choices.append(
                    {
                        "text": choice_text,
                        "targetId": choice_match.group(3),
                        "requiresCondition": has_star,
                    }
                )
            else:
                remaining_post.append(para)

        current_group: list[str] = []

        for para in remaining_post:
            starts_new = bool(
                SKILL_OUTCOME_RE.match(para)
                or VICTORY_OUTCOME_RE.match(para)
                or INLINE_DECISION_RE.match(para)
            )
            if starts_new and current_group:
                parsed = parse_outcome_block(current_group, len(outcomes) + 1)
                if parsed:
                    outcomes.append(parsed)
                current_group = [para]
            else:
                current_group.append(para)

        if current_group:
            parsed = parse_outcome_block(current_group, len(outcomes) + 1)
            if parsed:
                outcomes.append(parsed)
            elif current_group:
                # If leftover text is just a follow-up prompt (no outcomes yet), keep as narrative
                if not outcomes and len(current_group) <= 2 and all(
                    "[" not in p for p in current_group
                ):
                    narrative.extend(current_group)
                else:
                    body, rewards = extract_rewards(current_group)
                    outcomes.append(
                        {
                            "id": f"outcome-{len(outcomes) + 1}",
                            "label": "Outcome",
                            "body": body,
                            "rewards": rewards,
                            "crossReferences": extract_cross_refs(body + rewards),
                        }
                    )

    entry_rewards: list[str] = []
    if not outcomes and narrative:
        narrative, entry_rewards = extract_rewards(narrative)

    entry: dict = {
        "id": entry_id,
        "page": start_page,
        "paragraphs": narrative,
        "choices": choices,
        "outcomes": outcomes,
        "rawText": "\n".join(raw_lines).strip(),
    }
    if entry_rewards:
        entry["rewards"] = entry_rewards
    if entry_id == "epilogue":
        entry["title"] = "Epilogue"
    if condition:
        entry["condition"] = condition
    if skill_prompt:
        entry["skillPrompt"] = skill_prompt
    return entry


def parse_pages_to_dataset(pages: list[dict]) -> tuple[dict, dict]:
    """Stitch ordered page OCR records into a TalesDataset and parse report."""
    entries: dict[str, dict] = {}
    warnings: list[str] = []

    current_id: str | None = None
    current_page: int = 1
    current_lines: list[str] = []

    def flush_current() -> None:
        nonlocal current_id, current_lines
        if current_id is None:
            return
        if current_id in entries:
            warnings.append(f"Duplicate entry ID '{current_id}' encountered on page {current_page}.")
        entries[current_id] = parse_entry_lines(current_id, current_page, current_lines)
        current_id = None
        current_lines = []

    for page_record in sorted(pages, key=lambda p: int(p.get("pdfPage", 0))):
        book_page = page_record.get("bookPage")
        pdf_page = int(page_record.get("pdfPage", 0))
        page_num = int(book_page) if book_page is not None else pdf_page
        text = page_record.get("text") or "\n\n".join(page_record.get("columns", []))

        page_lines = text.splitlines()
        # Separate paragraphs across a page boundary when the previous page ended a sentence.
        if current_id is not None and current_lines:
            last_non_empty = next(
                (ln.strip() for ln in reversed(current_lines) if ln.strip()), ""
            )
            first_non_empty = next(
                (ln.strip() for ln in page_lines if ln.strip()), ""
            )
            if (
                last_non_empty
                and first_non_empty
                and not ENTRY_MARKER_RE.match(first_non_empty)
                and not STANDALONE_HEADER_RE.match(first_non_empty)
                and last_non_empty[-1] in '.!?"\u201d'
                and (first_non_empty[0].isupper() or first_non_empty[0] in '"\u201c')
            ):
                current_lines.append("")

        for raw_line in page_lines:
            line = raw_line.rstrip()
            if line.strip().startswith("```"):
                continue
            if STRAY_PAGE_NUM_RE.match(line):
                continue
            marker = ENTRY_MARKER_RE.match(line.strip())
            standalone = STANDALONE_HEADER_RE.match(line.strip()) if not marker else None

            if marker or standalone:
                raw_id = (marker.group(1) if marker else standalone.group(1)).lower()
                flush_current()
                current_id = "epilogue" if raw_id == "epilogue" else raw_id
                current_page = page_num
                continue

            if current_id is None:
                if line.strip():
                    warnings.append(
                        f"Orphan text before first entry header on page {page_num}: {line.strip()[:80]}"
                    )
                continue

            current_lines.append(line)

    flush_current()

    # Validate sequence & cross-references
    numeric_ids = sorted(int(k) for k in entries.keys() if k.isdigit())
    missing_in_sequence: list[int] = []
    if len(numeric_ids) >= 2:
        expected = set(range(numeric_ids[0], numeric_ids[-1] + 1))
        missing_in_sequence = sorted(expected - set(numeric_ids))

    available_ids = set(entries.keys())
    unresolved_refs: dict[str, list[str]] = {}
    for entry_id, entry in entries.items():
        refs = [c["targetId"] for c in entry.get("choices", [])]
        for outcome in entry.get("outcomes", []):
            refs.extend(outcome.get("crossReferences", []))
        refs.extend(extract_cross_refs(entry.get("paragraphs", []) + entry.get("rewards", [])))
        missing = sorted({r for r in refs if r not in available_ids})
        if missing:
            unresolved_refs[entry_id] = missing

    dataset = {
        "meta": {
            "gameId": "arthurian",
            "title": "Tales of the Arthurian Knights — Book of Tales",
            "source": "extracted",
            "entryCount": len(entries),
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        },
        "entries": entries,
    }

    report = {
        "entryCount": len(entries),
        "numericRange": [numeric_ids[0], numeric_ids[-1]] if numeric_ids else [],
        "hasEpilogue": "epilogue" in entries,
        "missingInSequenceCount": len(missing_in_sequence),
        "missingInSequenceSample": missing_in_sequence[:50],
        "unresolvedReferenceCount": sum(len(v) for v in unresolved_refs.values()),
        "unresolvedReferences": unresolved_refs,
        "warningCount": len(warnings),
        "warnings": warnings[:100],
    }
    return dataset, report


def parse_directory(
    ocr_dir: Path,
    out_tales: Path,
    out_report: Path,
    patches_file: Path | None = None,
) -> dict:
    ocr_files = sorted(ocr_dir.glob("page_*.json"))
    if not ocr_files:
        raise FileNotFoundError(
            f"No OCR JSON files found in {ocr_dir}. Run pipeline/core/ocr_runner.py first."
        )

    pages = [json.loads(p.read_text(encoding="utf-8")) for p in ocr_files]
    effective_patches = patches_file if patches_file is not None else (ocr_dir.parent / "ocr_patches.json")
    patch_summary: dict | None = None
    if effective_patches.is_file():
        pages, patch_summary = apply_ocr_patches(pages, load_ocr_patches(effective_patches))

    dataset, report = parse_pages_to_dataset(pages)

    if patch_summary is not None:
        patch_warnings = patch_summary.get("warnings", [])
        if patch_warnings:
            report["warnings"] = list(report.get("warnings", [])) + patch_warnings
            report["warningCount"] = int(report.get("warningCount", 0)) + len(patch_warnings)
        report["ocrPatches"] = {
            "applied": patch_summary["applied"],
            "alreadyApplied": patch_summary["alreadyApplied"],
            "unmatched": patch_summary["unmatched"],
        }

    out_tales.parent.mkdir(parents=True, exist_ok=True)
    out_report.parent.mkdir(parents=True, exist_ok=True)
    out_tales.write_text(json.dumps(dataset, indent=2, ensure_ascii=False), encoding="utf-8")
    out_report.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Parse Arthurian OCR JSON pages into apps/futureking/public/tales.json and data/futureking/parse_report.json."
    )
    parser.add_argument("--ocr-dir", type=Path, default=Path("data/futureking/ocr"))
    parser.add_argument("--out-tales", type=Path, default=Path("apps/futureking/public/tales.json"))
    parser.add_argument("--out-report", type=Path, default=Path("data/futureking/parse_report.json"))
    parser.add_argument(
        "--patches-file",
        type=Path,
        default=None,
        help="Optional ocr_patches.json (defaults to <ocr-dir>/../ocr_patches.json if present).",
    )
    parser.add_argument(
        "--upload",
        action="store_true",
        help="Upload futureking/tales.json to private R2 if changed.",
    )
    args = parser.parse_args()

    report = parse_directory(
        ocr_dir=args.ocr_dir,
        out_tales=args.out_tales,
        out_report=args.out_report,
        patches_file=args.patches_file,
    )
    print(json.dumps(report, indent=2))

    if args.upload:
        subprocess.run(
            ["node", str(REPO_ROOT / "scripts" / "upload-codex.mjs"), "futureking", "--if-changed"],
            cwd=REPO_ROOT,
            check=True,
        )


if __name__ == "__main__":
    main()
