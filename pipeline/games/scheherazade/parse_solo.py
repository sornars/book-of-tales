#!/usr/bin/env python3
"""Parse Book of Solo Tales OCR JSON pages into a structured TalesDataset JSON."""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.core.ocr_patches import apply_ocr_patches, load_ocr_patches  # noqa: E402
from pipeline.games.scheherazade.ocr_solo import normalize_solo_reward_brackets  # noqa: E402
from pipeline.games.scheherazade.parse_tales import (  # noqa: E402
    D6_BRACKET_RE,
    DESTINY_BRACKET_RE,
    MINOR_HEADER_WORDS,
    _find_trailing_reward_span,
    extract_rewards,
    normalize_d6_badge,
    normalize_destiny_badge,
    slugify_id,
)

DEFAULT_OCR_DIR = REPO_ROOT / "data" / "scheherazade" / "solo_ocr"
DEFAULT_OUT_TALES = REPO_ROOT / "data" / "scheherazade" / "solo_tales.json"
DEFAULT_OUT_REPORT = REPO_ROOT / "data" / "scheherazade" / "solo_parse_report.json"
DEFAULT_PATCHES_FILE = REPO_ROOT / "data" / "scheherazade" / "solo_ocr_patches.json"

SOLO_ENTRY_MARKER_RE = re.compile(r"^===\s*ENTRY\s+(SQ\d{3,4})\s*===$", re.IGNORECASE)
SOLO_REF_RE = re.compile(r"\b(SQ\d{3,4})\b", re.IGNORECASE)
MILESTONE_QUEST_HEADER_RE = re.compile(r"^(.+?)\s+(?:[—–-]\s*p\.\s*)?(\d{1,3})\s*$")
MILESTONE_ITEM_RE = re.compile(r"^Milestone\s+(\d+)\s*(?:\.+\s*|\s*\.\s*){1,}\s*(SQ\d{3,4})\s*$", re.IGNORECASE)
MILESTONE_ITEM_ALT_RE = re.compile(r"^Milestone\s+(\d+)\s*:\s*(SQ\d{3,4})\s*$", re.IGNORECASE)

ENDING_PREFIX_RE = re.compile(
    r"^((?:BARELY|MILDLY|MODESTLY|FAIRLY|GREATLY|SPECTACULARLY)?\s*SUCCESSFUL|UNSUCCESSFUL)\s*:\s*(.*)$"
)
NUMBERED_CHOICE_RE = re.compile(r"^(\d+)\.\s+(.+)$")
ENDING_CHOICE_RE = re.compile(r"^(If\s+your\s+Quest\s+score\b.+)$", re.IGNORECASE)
YOU_CAN_RE = re.compile(r"^You\s+can\s*:\s*$", re.IGNORECASE)
TRAILING_CHOICE_DEST_RE = re.compile(r"go\s+to\s+paragraph\s+SQ\d{3,4}", re.IGNORECASE)

_HEADER_TOKEN = (
    r"(?:[A-Z0-9'’&/\-,:]+|\((?:(?:[Aa]ll\s+)?[Mm]andatory|[Mm]aster|[Ss]kill|[Tt]alent)\),?)"
)
SOLO_UPPERCASE_OUTCOME_RE = re.compile(
    rf"^([A-Z][A-Z0-9'’&/\-,:]*(?:[ \t]+{_HEADER_TOKEN})*)\s*:\s*(.*)$"
)


def normalize_apostrophes(text: str) -> str:
    return text.replace("\u2019", "'").replace("\u2018", "'")


def load_solo_page_overrides(patches_file: Path | None) -> dict[str, int]:
    if patches_file is None or not patches_file.is_file():
        return {}
    data = json.loads(patches_file.read_text(encoding="utf-8"))
    return {
        str(k): int(v) for k, v in (data.get("pageOverrides") or {}).items()
    }


def extract_solo_refs(texts: list[str]) -> list[str]:
    joined = " ".join(texts)
    refs = {m.group(1).upper() for m in SOLO_REF_RE.finditer(joined)}
    return sorted(refs, key=lambda eid: int(eid[2:]))


def _match_solo_uppercase_outcome(para: str) -> tuple[str, str] | None:
    """Match Solo Quest ALL-CAPS outcome headers, including internal colons and (All mandatory)."""
    if ENDING_PREFIX_RE.match(para):
        return None
    if re.match(r"^Milestone\s+\d+", para, re.IGNORECASE):
        return None

    match = SOLO_UPPERCASE_OUTCOME_RE.match(para)
    if not match:
        return None
    header = re.sub(r"\s+", " ", match.group(1)).strip()
    body = match.group(2).strip()
    # Guard against short acronyms, lone numbers, or structural headers
    if len(header) < 3 or len(header) > 120:
        return None
    if header.endswith(":"):
        header = header[:-1].strip()
    if re.match(r"^(?:DIE\s+ROLL|CHOICE\s+\d+|YOU\s+CAN|NOTE|SPECIAL\s+RULE)$", header, re.IGNORECASE):
        return None
    # Require at least one all-caps letter word of length >= 2 (avoid matching "A: ...")
    if not re.search(r"[A-Z]{2,}", header):
        return None
    # Ensure a bare uppercase token inside a sentence isn't followed by lowercase continuation without a colon
    if not any(ch.isalpha() for ch in header):
        return None
    return header, body


def _format_header_word(word: str, capitalize_next: bool) -> str:
    lower = word.lower()
    if re.fullmatch(r"\((?:all\s+)?mandatory\),?", lower):
        if lower.startswith("(all "):
            return f"(all mandatory){',' if lower.endswith(',') else ''}"
        return lower
    if re.fullmatch(r"\((?:master|skill|talent)\),?", lower):
        core = lower.rstrip(",")
        suffix = "," if lower.endswith(",") else ""
        return f"({core[1:-1].title()}){suffix}"
    if not capitalize_next and lower in MINOR_HEADER_WORDS:
        return lower

    def cap_seg(seg: str) -> str:
        for i, ch in enumerate(seg):
            if ch.isalpha():
                return seg[:i] + ch.upper() + seg[i + 1 :].lower()
        return seg.lower()

    return "-".join(cap_seg(part) for part in word.split("-"))


def format_solo_outcome_header(raw_header: str) -> tuple[str, str | None]:
    """Format an ALL-CAPS Solo Quest outcome header and extract optional Mandatory badge."""
    cleaned = re.sub(r"\s+", " ", raw_header.strip())
    if cleaned.upper() == "NO SKILL":
        return "No Skill", None

    has_mandatory = bool(re.search(r"\(\s*(?:all\s+)?mandatory\s*\)", cleaned, re.IGNORECASE))
    # Preserve "(All mandatory)" as a single unit during word splitting
    tokenized = re.sub(
        r"\(\s*all\s+mandatory\s*\)",
        "(all\u00a0mandatory)",
        cleaned,
        flags=re.IGNORECASE,
    )
    words = [w for w in tokenized.split(" ") if w]
    formatted: list[str] = []
    cap_next = True
    for word in words:
        restored = word.replace("\u00a0", " ")
        formatted.append(_format_header_word(restored, cap_next))
        cap_next = restored.endswith(":")
    label = " ".join(formatted)
    return label, ("Mandatory" if has_mandatory else None)


def format_ending_title(raw_prefix: str) -> str:
    return " ".join(part.capitalize() for part in raw_prefix.strip().split())


def split_solo_paragraphs(lines: list[str]) -> list[str]:
    """Join wrapped lines while preserving outcome headers, choices, and 2-line choice targets."""
    paragraphs: list[str] = []
    buf: list[str] = []

    def flush() -> None:
        if not buf:
            return
        joined = ""
        for ln in buf:
            s = ln.strip()
            if not s:
                continue
            if joined.endswith("-") and s[:1].islower():
                joined = joined[:-1] + s
            elif joined:
                joined = f"{joined} {s}"
            else:
                joined = s
        if joined:
            paragraphs.append(joined)
        buf.clear()

    for line in lines:
        stripped = line.strip()
        if not stripped:
            flush()
            continue

        # Merge a standalone "go to paragraph SQ###" line directly into a preceding numbered choice
        if (
            not buf
            and paragraphs
            and NUMBERED_CHOICE_RE.match(paragraphs[-1])
            and not NUMBERED_CHOICE_RE.match(stripped)
            and not TRAILING_CHOICE_DEST_RE.search(paragraphs[-1])
            and TRAILING_CHOICE_DEST_RE.search(stripped)
        ):
            paragraphs[-1] = f"{paragraphs[-1]} {stripped}".strip()
            continue

        if buf and (
            _match_solo_uppercase_outcome(stripped) is not None
            or ENDING_PREFIX_RE.match(stripped) is not None
            or DESTINY_BRACKET_RE.match(stripped) is not None
            or D6_BRACKET_RE.match(stripped) is not None
            or YOU_CAN_RE.match(stripped) is not None
            or NUMBERED_CHOICE_RE.match(stripped) is not None
            or ENDING_CHOICE_RE.match(stripped) is not None
        ):
            flush()

        buf.append(line)

    flush()
    return paragraphs


def parse_milestones_index(text: str) -> list[dict]:
    """Parse Book of Solo Tales page 3 (Milestones index) into ordered quest metadata."""
    quests: list[dict] = []
    current: dict | None = None

    for raw_line in text.splitlines():
        line = normalize_apostrophes(raw_line).strip()
        if not line:
            continue
        if line.lower() == "milestones":
            continue
        if line.lower().startswith("symbols"):
            break

        item_match = MILESTONE_ITEM_RE.match(line) or MILESTONE_ITEM_ALT_RE.match(line)
        if item_match and current is not None:
            current["milestones"].append(
                {
                    "number": int(item_match.group(1)),
                    "entryId": item_match.group(2).upper(),
                }
            )
            continue

        header_match = MILESTONE_QUEST_HEADER_RE.match(line)
        if header_match:
            title = header_match.group(1).strip()
            start_page = int(header_match.group(2))
            if title and not title.lower().startswith("milestone "):
                current = {
                    "number": len(quests) + 1,
                    "title": title,
                    "startPage": start_page,
                    "milestones": [],
                }
                quests.append(current)

    return quests


def _is_solo_title_line(para: str) -> bool:
    """Detect a short standalone entry title (e.g. 'Milestone 1: ...', 'Endings', 'Death')."""
    if len(para) > 90:
        return False
    if "[" in para or "]" in para:
        return False
    if _match_solo_uppercase_outcome(para) is not None:
        return False
    if ENDING_PREFIX_RE.match(para):
        return False
    if YOU_CAN_RE.match(para) or NUMBERED_CHOICE_RE.match(para) or ENDING_CHOICE_RE.match(para):
        return False
    if re.match(r"^Milestone\s+\d+", para, re.IGNORECASE):
        return True
    if para in {"Endings", "Death", "Ending"}:
        return True
    if para.endswith((".", "!", "?", ";", ",")):
        return False
    if ":" in para and not re.match(r"^[^:]{1,40}:\s+\S+", para):
        return False
    return True


def _parse_solo_outcome_block(paragraphs: list[str], index: int) -> dict | None:
    if not paragraphs:
        return None
    first = paragraphs[0]
    rest = paragraphs[1:]

    upper_match = _match_solo_uppercase_outcome(first)
    if upper_match:
        raw_header, first_body = upper_match
        label, badge = format_solo_outcome_header(raw_header)
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_solo_refs(body + rewards)
        outcome: dict = {
            "id": slugify_id(label, index),
            "label": label,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }
        if raw_header.upper() != "NO SKILL":
            outcome["skill"] = label
        if badge:
            outcome["badge"] = badge
        return outcome

    destiny_match = DESTINY_BRACKET_RE.match(first)
    if destiny_match:
        label, badge = normalize_destiny_badge(destiny_match.group(1))
        first_body = destiny_match.group(2).strip()
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        return {
            "id": slugify_id(f"destiny-{label}", index),
            "label": label,
            "badge": badge,
            "body": body,
            "rewards": rewards,
            "crossReferences": extract_solo_refs(body + rewards),
        }

    d6_match = D6_BRACKET_RE.match(first)
    if d6_match:
        badge = normalize_d6_badge(d6_match.group(1))
        nums = [int(n) for n in re.findall(r"\d+", badge)]
        roll_label = "Roll 2d6" if any(n > 6 for n in nums) else "Die Roll"
        first_body = (d6_match.group(2) or "").strip()
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        return {
            "id": slugify_id(f"d6-{badge}", index),
            "label": roll_label,
            "badge": badge,
            "body": body,
            "rewards": rewards,
            "crossReferences": extract_solo_refs(body + rewards),
        }

    return None


def _is_solo_outcome_start(para: str) -> bool:
    return bool(
        _match_solo_uppercase_outcome(para) is not None
        or DESTINY_BRACKET_RE.match(para) is not None
        or D6_BRACKET_RE.match(para) is not None
    )


def _clean_choice_text(raw_text: str, target_id: str) -> str:
    """Strip redundant trailing 'go to paragraph <target>' since UI renders the target badge."""
    cleaned = re.sub(
        rf"[,;:\s—–-]*\bgo\s+to\s+paragraph\s+{re.escape(target_id)}\s*\.?$",
        "",
        raw_text.strip(),
        flags=re.IGNORECASE,
    ).strip()
    return cleaned or raw_text.strip()


def parse_solo_entry_lines(entry_id: str, start_page: int, raw_lines: list[str]) -> dict:
    """Parse raw lines for a single Book of Solo Tales SQ### entry."""
    paragraphs = split_solo_paragraphs(raw_lines)
    title: str | None = None

    if paragraphs and _is_solo_title_line(paragraphs[0]) and len(paragraphs) > 1:
        title = paragraphs.pop(0)

    if paragraphs:
        ending_match = ENDING_PREFIX_RE.match(paragraphs[0])
        if ending_match:
            if title is None:
                title = format_ending_title(ending_match.group(1))
            remainder = ending_match.group(2).strip()
            if remainder:
                paragraphs[0] = remainder
            else:
                paragraphs.pop(0)

    pre_paragraphs: list[str] = list(paragraphs)
    post_paragraphs: list[str] = []
    for idx, para in enumerate(pre_paragraphs):
        if _is_solo_outcome_start(para):
            post_paragraphs = pre_paragraphs[idx:]
            pre_paragraphs = pre_paragraphs[:idx]
            break

    narrative: list[str] = []
    choices: list[dict] = []

    for para in pre_paragraphs:
        if YOU_CAN_RE.match(para):
            continue

        num_match = NUMBERED_CHOICE_RE.match(para)
        if num_match:
            refs = extract_solo_refs([para])
            if refs:
                target_id = refs[-1]
                cleaned_text = _clean_choice_text(num_match.group(2), target_id)
                choices.append(
                    {
                        "text": cleaned_text,
                        "targetId": target_id,
                        "requiresCondition": bool(
                            re.match(r"^If\s+you\b", cleaned_text, re.IGNORECASE)
                        ),
                    }
                )
                continue

        end_match = ENDING_CHOICE_RE.match(para)
        if end_match:
            refs = extract_solo_refs([para])
            if refs:
                target_id = refs[-1]
                choices.append(
                    {
                        "text": _clean_choice_text(end_match.group(1), target_id),
                        "targetId": target_id,
                        "requiresCondition": True,
                    }
                )
                continue

        narrative.append(para)

    outcomes: list[dict] = []
    if post_paragraphs:
        current_group: list[str] = []
        for para in post_paragraphs:
            if _is_solo_outcome_start(para) and current_group:
                parsed = _parse_solo_outcome_block(current_group, len(outcomes) + 1)
                if parsed:
                    outcomes.append(parsed)
                current_group = [para]
            else:
                current_group.append(para)
        if current_group:
            parsed = _parse_solo_outcome_block(current_group, len(outcomes) + 1)
            if parsed:
                outcomes.append(parsed)

    entry_rewards: list[str] = []
    if not outcomes and narrative:
        narrative, entry_rewards = extract_rewards(narrative)

    entry: dict = {
        "id": entry_id.upper(),
        "page": start_page,
        "paragraphs": narrative,
        "choices": choices,
        "outcomes": outcomes,
        "rawText": "\n".join(raw_lines).strip(),
    }
    if title:
        entry["title"] = title
    if entry_rewards:
        entry["rewards"] = entry_rewards
    return entry


def parse_solo_pages_to_dataset(pages: list[dict]) -> tuple[dict, dict]:
    """Stitch ordered 3-column Solo Quest OCR pages into a TalesDataset + audit report."""
    entries: dict[str, dict] = {}
    warnings: list[str] = []
    solo_quests: list[dict] = []

    sorted_pages = sorted(pages, key=lambda p: int(p.get("bookPage") or 0))
    current_id: str | None = None
    current_page: int = 4
    current_lines: list[str] = []

    def flush_current() -> None:
        nonlocal current_id, current_lines
        if current_id is None:
            return
        if current_id in entries:
            warnings.append(f"Duplicate entry ID '{current_id}' encountered on page {current_page}.")
        entries[current_id] = parse_solo_entry_lines(current_id, current_page, current_lines)
        current_id = None
        current_lines = []

    for page_record in sorted_pages:
        book_page = int(page_record.get("bookPage") or 0)
        text = normalize_solo_reward_brackets(str(page_record.get("text") or ""))
        if book_page == 3:
            solo_quests = parse_milestones_index(text)
            continue
        if book_page < 4:
            continue

        page_lines = text.splitlines()

        # Cross-page split bracket or paragraph boundary stitching
        if current_id is not None and current_lines:
            last_idx = next(
                (i for i in range(len(current_lines) - 1, -1, -1) if current_lines[i].strip()),
                None,
            )
            first_idx = next(
                (i for i, ln in enumerate(page_lines) if ln.strip()),
                None,
            )
            if last_idx is not None and first_idx is not None:
                last_line = current_lines[last_idx].strip()
                first_line = page_lines[first_idx].strip()
                last_delta = last_line.count("[") - last_line.count("]")
                first_delta = first_line.count("[") - first_line.count("]")
                if last_delta > 0 and first_delta < 0:
                    sep = "" if last_line.endswith(("[", "/")) or first_line.startswith(("]", "/")) else " "
                    current_lines[last_idx] = f"{last_line}{sep}{first_line}".strip()
                    page_lines = page_lines[first_idx + 1 :]
                elif (
                    not SOLO_ENTRY_MARKER_RE.match(first_line)
                    and last_line[-1] in '.!?"\u201d]'
                    and (first_line[0].isupper() or first_line[0] in '"\u201c')
                ):
                    current_lines.append("")

        for raw_line in page_lines:
            line = raw_line.rstrip()
            stripped = line.strip()
            if stripped.startswith("```"):
                continue

            marker = SOLO_ENTRY_MARKER_RE.match(stripped)
            if marker:
                flush_current()
                current_id = marker.group(1).upper()
                current_page = book_page
                continue

            if current_id is None:
                if stripped:
                    warnings.append(
                        f"Orphan text before first entry header on page {book_page}: {stripped[:80]}"
                    )
                continue

            current_lines.append(line)

    flush_current()

    # Enrich soloQuests metadata with start/endings/death IDs and milestone titles
    for quest in solo_quests:
        q_num = quest["number"]
        prefix = f"SQ{q_num}"
        quest["startEntryId"] = f"{prefix}00"
        quest["deathEntryId"] = f"{prefix}99"
        endings_ids = sorted(
            (
                eid
                for eid, entry in entries.items()
                if int(eid[2:]) // 100 == q_num
                and re.fullmatch(r"Endings(?:\s+\d+)?", str(entry.get("title") or "").strip())
            ),
            key=lambda eid: int(eid[2:]),
        )
        if endings_ids:
            quest["endingsEntryIds"] = endings_ids
            quest["endingsEntryId"] = endings_ids[0]

        for ms in quest["milestones"]:
            ms_entry = entries.get(ms["entryId"])
            if ms_entry and ms_entry.get("title"):
                ms["title"] = ms_entry["title"]
            elif ms["entryId"] not in entries:
                warnings.append(
                    f"Quest '{quest['title']}' milestone {ms['number']} references missing entry {ms['entryId']}."
                )

    # Audit sequence completeness per quest
    by_quest: dict[int, list[int]] = {}
    for eid in entries:
        num = int(eid[2:])
        by_quest.setdefault(num // 100, []).append(num)

    sequence_gaps: dict[str, list[int]] = {}
    for q_num, nums in sorted(by_quest.items()):
        non_death = sorted(n for n in nums if n % 100 != 99)
        if non_death:
            lo, hi = non_death[0], non_death[-1]
            gaps = [n for n in range(lo, hi + 1) if n not in non_death]
            if gaps:
                sequence_gaps[f"SQ{q_num}xx"] = gaps
        if q_num * 100 + 99 not in nums:
            warnings.append(f"Quest SQ{q_num}xx is missing death entry SQ{q_num}99.")

    # Audit unresolved SQ references, unbalanced brackets, and empty entries
    available_ids = set(entries.keys())
    unresolved_refs: dict[str, list[str]] = {}
    unbalanced_entries: list[str] = []
    empty_entries: list[str] = []
    suspicious_brackets: list[dict] = []

    for eid, entry in entries.items():
        if not entry["paragraphs"] and not entry["choices"] and not entry["outcomes"]:
            empty_entries.append(eid)
            warnings.append(f"Entry {eid} has no paragraphs, choices, or outcomes.")

        texts_to_check = list(entry.get("paragraphs", [])) + list(entry.get("rewards", []))
        refs = [c["targetId"] for c in entry.get("choices", [])]
        for outcome in entry.get("outcomes", []):
            refs.extend(outcome.get("crossReferences", []))
            texts_to_check.extend(outcome.get("body", []))
            texts_to_check.extend(outcome.get("rewards", []))
        refs.extend(extract_solo_refs(entry.get("paragraphs", []) + entry.get("rewards", [])))

        missing = sorted({r for r in refs if r not in available_ids}, key=lambda x: int(x[2:]))
        if missing:
            unresolved_refs[eid] = missing

        for txt in texts_to_check:
            if txt.count("[") != txt.count("]"):
                unbalanced_entries.append(eid)
                warnings.append(f"Entry {eid} (p.{entry['page']}) has unbalanced brackets: {txt[:120]}")
                break
            if re.search(r"^(?:[+-]\d|\s*[DSWQ]\s+[+-]?\d)|\b[DSQ][+-]\d+\s*\((?:Max|Min)", txt):
                suspicious_brackets.append({"entryId": eid, "page": entry["page"], "text": txt[:120]})

    # Sort entries deterministically by numeric SQ suffix
    sorted_entries = dict(sorted(entries.items(), key=lambda kv: int(kv[0][2:])))

    dataset = {
        "meta": {
            "gameId": "arabian",
            "title": "Tales of the Arabian Nights — Book of Solo Tales",
            "source": "extracted",
            "entryCount": len(sorted_entries),
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        },
        "entries": sorted_entries,
        "extras": {
            "soloQuests": solo_quests,
        },
    }

    report = {
        "entryCount": len(sorted_entries),
        "questCount": len(solo_quests),
        "milestoneCount": sum(len(q["milestones"]) for q in solo_quests),
        "sequenceGapCount": sum(len(v) for v in sequence_gaps.values()),
        "sequenceGaps": sequence_gaps,
        "unresolvedReferenceCount": sum(len(v) for v in unresolved_refs.values()),
        "unresolvedReferences": unresolved_refs,
        "unbalancedBracketCount": len(unbalanced_entries),
        "emptyEntryCount": len(empty_entries),
        "suspiciousBracketCount": len(suspicious_brackets),
        "suspiciousBrackets": suspicious_brackets[:25],
        "warningCount": len(warnings),
        "warnings": warnings[:100],
    }
    return dataset, report


def parse_solo_directory(
    ocr_dir: Path = DEFAULT_OCR_DIR,
    out_tales: Path = DEFAULT_OUT_TALES,
    out_report: Path = DEFAULT_OUT_REPORT,
    patches_file: Path | None = DEFAULT_PATCHES_FILE,
) -> dict:
    json_files = sorted(ocr_dir.glob("*.json"))
    if not json_files:
        raise FileNotFoundError(f"No OCR JSON files found in {ocr_dir}.")

    page_overrides = load_solo_page_overrides(patches_file)
    pages: list[dict] = []
    for jf in json_files:
        rec = json.loads(jf.read_text(encoding="utf-8"))
        if jf.stem in page_overrides:
            rec["bookPage"] = page_overrides[jf.stem]
        pages.append(rec)

    patch_summary: dict | None = None
    if patches_file is not None and patches_file.is_file():
        patches = load_ocr_patches(patches_file)
        if patches:
            pages, patch_summary = apply_ocr_patches(pages, patches, page_key_field="bookPage")

    dataset, report = parse_solo_pages_to_dataset(pages)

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
        description="Parse Book of Solo Tales OCR JSON pages into data/scheherazade/solo_tales.json."
    )
    parser.add_argument("--ocr-dir", type=Path, default=DEFAULT_OCR_DIR)
    parser.add_argument("--out-tales", type=Path, default=DEFAULT_OUT_TALES)
    parser.add_argument("--out-report", type=Path, default=DEFAULT_OUT_REPORT)
    parser.add_argument("--patches-file", type=Path, default=DEFAULT_PATCHES_FILE)
    args = parser.parse_args()

    report = parse_solo_directory(
        ocr_dir=args.ocr_dir,
        out_tales=args.out_tales,
        out_report=args.out_report,
        patches_file=args.patches_file,
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
