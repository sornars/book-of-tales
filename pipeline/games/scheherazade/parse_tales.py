#!/usr/bin/env python3
"""Parse per-page OCR JSON files for Tales of the Arabian Nights (Z-Man 2009) into tales.json."""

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

MIN_ENTRY_ID = 1
MAX_ENTRY_ID = 2600

ENTRY_MARKER_RE = re.compile(r"^===\s*ENTRY\s+(\d{1,4})\s*===$", re.IGNORECASE)
STANDALONE_HEADER_RE = re.compile(r"^\s*([1-9]\d{0,3})\s*$")
WAVY_DIVIDER_RE = re.compile(r"^\s*[~—–\-_=*]{3,}\s*$")
STRAY_PAGE_NUM_RE = re.compile(r"^\s*(?:p\.?\s*)?\d{1,3}\s*$", re.IGNORECASE)

# Choice / branch line ending with a paragraph reference
CHOICE_LINE_RE = re.compile(
    r"^([*•·\-]\s*)?(.+?(?:see|go\s+to|turn\s+to|read\s+paragraph|paragraph|para\.?|\(\s*#?\d{1,4}\s*\)).+?)\s*[.,]?\s*$",
    re.IGNORECASE,
)
ARABIAN_REF_RE = re.compile(
    r"\b(?:see(?:\s+also)?|go\s+to|turn(?:\s+immediately)?\s+to|read\s+paragraph|paragraph|para\.?)\s+#?(\d{1,4})\b|\(\s*#?(\d{1,4})\s*\)",
    re.IGNORECASE,
)

# Outcome header patterns:
# 1) d6 brackets: "1-2:", "1–3:", "3 or 4:", "5+:", "1 or less:", "6:"
D6_BRACKET_RE = re.compile(
    r"^(?:[❖♦◆•·*\-]\s*)?(?:Die\s+Roll\s*)?\(?\s*(\d+\s*(?:[-–—]|or)\s*\d+|\d+\s*\+|\d+\s+or\s+(?:more|higher|less|lower)|1[0-2]|[1-9])\s*\)?\s*[:;](?:\s+(.*)|$)$",
    re.IGNORECASE,
)
# 2) Destiny Die brackets: "-:", "−:", "0:", "+:", "Minus (-):", "Blank (0):", "Plus (+):", "-/0:", "0/+:", "Minus or Blank:"
DESTINY_BRACKET_RE = re.compile(
    r"^(?:Destiny\s+Die\s*)?(\(?[-−–0+]\s*(?:/\s*[-−–0+])?\)?|(?:Minus|Blank|Plus)(?:\s*\([-−–0+]\))?(?:\s*(?:/|or)\s*(?:Minus|Blank|Plus)(?:\s*\([-−–0+]\))?)?)\s*[:;]\s*(.*)$",
    re.IGNORECASE,
)
# 3) Skill / Master / Fallback outcomes:
#    "Magic (Master):", "Master Magic:", "Magic (Skill):", "If you have Magic:", "No Magic:", "Otherwise:"
SKILL_TIER_PAREN_RE = re.compile(
    r"^([A-Za-z][A-Za-z &'\-]+?)\s*\(\s*(Master|Skill|No\s+Skill|Untrained)\s*\)\s*[:;]\s*(.*)$",
    re.IGNORECASE,
)
SKILL_TIER_PREFIX_RE = re.compile(
    r"^(Master|Skill)\s+([A-Za-z][A-Za-z &'\-]+?)\s*[:;]\s*(.*)$",
    re.IGNORECASE,
)
OTHERWISE_RE = re.compile(
    r"^(Otherwise|No\s+[A-Za-z][A-Za-z &'\-]+?|If\s+you\s+have\s+[^:]{2,50}|If\s+not)\s*[:;]\s*(.*)$",
    re.IGNORECASE,
)

UPPERCASE_OUTCOME_RE = re.compile(
    r"^([A-Z][A-Z0-9'’&/\-,+]*(?:[ \t]*(?:[ \t]+(?:[A-Z0-9'’&/\-,+]+|\((?:[Aa][Ll]{2}\s+)?(?:mandatory|Master|Skill|Talent)\),?)|\((?:[Aa][Ll]{2}\s+)?(?:mandatory|Master|Skill|Talent)\),?))*)\s*:\s*(.*)$",
    re.NOFLAG if hasattr(re, "NOFLAG") else 0,
)
SUBHEADER_BRANCH_RE = re.compile(
    r"^(?:If\s+(?:you|the\s+other)\s+[^:]{2,70}|Otherwise|choice\s+[123])\s*:\s*",
    re.IGNORECASE,
)

PROMPT_HINT_RE = re.compile(
    r"\b(roll\s+(?:one|1)\s*d?6|roll\s+(?:two|2)\s+dice|roll\s+2d6|roll\s+the\s+destiny\s+die|cast\s+the\s+destiny\s+die|reveal\s+the|appropriate\s+(?:result|outcome|section))\b",
    re.IGNORECASE,
)
PROMPT_LINE_START_RE = re.compile(
    r"^(?:Roll\s+(?:one|1|two|2)\s+(?:dice|d?6)|Roll\s+2d6|Roll\s+the\s+Destiny\s+Die|Cast\s+the\s+Destiny\s+Die)\b",
    re.IGNORECASE,
)
MINOR_HEADER_WORDS = {"and", "of", "the", "or", "in", "to"}


def is_valid_entry_id(raw: str, max_entry_id: int = MAX_ENTRY_ID) -> bool:
    return raw.isdigit() and MIN_ENTRY_ID <= int(raw) <= max_entry_id


def extract_cross_refs(texts: list[str], max_entry_id: int = MAX_ENTRY_ID) -> list[str]:
    joined = " ".join(texts)
    refs: set[str] = set()
    for match in ARABIAN_REF_RE.finditer(joined):
        candidate = match.group(1) or match.group(2)
        if candidate and candidate.isdigit():
            val = int(candidate)
            if MIN_ENTRY_ID <= val <= max_entry_id:
                refs.add(str(val))
    return sorted(refs, key=lambda x: int(x))


def slugify_id(text: str, index: int) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or f"outcome-{index}"


def normalize_d6_badge(raw: str) -> str:
    cleaned = re.sub(r"\s+", " ", raw.strip())
    cleaned = re.sub(r"\s*[-–—]\s*", "–", cleaned)
    return cleaned


def normalize_destiny_badge(raw: str) -> tuple[str, str]:
    """Return (label, badge) for Destiny Die headers."""
    cleaned = re.sub(r"\s+", " ", raw.strip()).strip("()")
    lower = cleaned.lower()

    if "/" in lower or " or " in lower:
        parts = re.split(r"\s*(?:/|\bor\b)\s*", lower)
        symbols: list[str] = []
        names: list[str] = []
        for p in parts:
            if "minus" in p or "-" in p or "−" in p or "–" in p:
                symbols.append("−")
                names.append("Minus")
            elif "blank" in p or "0" in p:
                symbols.append("0")
                names.append("Blank")
            elif "plus" in p or "+" in p:
                symbols.append("+")
                names.append("Plus")
        if symbols:
            return " / ".join(names), "/".join(symbols)

    if "minus" in lower or lower in {"-", "−", "–"}:
        return "Minus", "−"
    if "blank" in lower or lower == "0":
        return "Blank", "0"
    if "plus" in lower or lower == "+":
        return "Plus", "+"
    return cleaned, cleaned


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

        if buf and (
            _match_uppercase_outcome(stripped) is not None
            or DESTINY_BRACKET_RE.match(stripped)
            or D6_BRACKET_RE.match(stripped)
            or SKILL_TIER_PAREN_RE.match(stripped)
            or SKILL_TIER_PREFIX_RE.match(stripped)
            or OTHERWISE_RE.match(stripped)
            or SUBHEADER_BRANCH_RE.match(stripped)
            or PROMPT_LINE_START_RE.match(stripped)
        ):
            flush()

        buf.append(line)

    flush()
    return paragraphs


def _match_uppercase_outcome(para: str) -> tuple[str, str] | None:
    """Match Z-Man 2009 ALL-CAPS outcome headers (excluding DIE ROLL / CHOICE <N>)."""
    match = UPPERCASE_OUTCOME_RE.match(para)
    if not match:
        return None
    header = re.sub(r"\s+", " ", match.group(1)).strip()
    if len(header) < 3 or len(header) > 90:
        return None
    if re.match(r"^(?:DIE\s+ROLL|CHOICE\s+\d+)$", header, re.IGNORECASE):
        return None
    return header, match.group(2).strip()


def _format_uppercase_word(word: str, is_first: bool) -> str:
    lower = word.lower()
    if re.fullmatch(r"\((?:all\s+)?mandatory\),?", lower):
        return lower
    if re.fullmatch(r"\(all", lower):
        return "(all"
    if re.fullmatch(r"mandatory\),?", lower):
        return lower
    if re.fullmatch(r"\((?:master|skill|talent)\),?", lower):
        core = lower.rstrip(",")
        suffix = "," if lower.endswith(",") else ""
        return f"({core[1:-1].title()}){suffix}"
    if not is_first and lower in MINOR_HEADER_WORDS:
        return lower

    def cap_segment(seg: str) -> str:
        for i, ch in enumerate(seg):
            if ch.isalpha():
                return seg[:i] + ch.upper() + seg[i + 1 :].lower()
        return seg.lower()

    return "-".join(cap_segment(part) for part in word.split("-"))


def format_uppercase_outcome_header(raw_header: str) -> tuple[str, str | None]:
    """Normalize an ALL-CAPS Z-Man 2009 outcome header and extract optional Mandatory badge."""
    cleaned = re.sub(r"\s+", " ", raw_header.strip())
    if cleaned.upper() == "NO SKILL":
        return "No Skill", None

    has_mandatory = bool(re.search(r"\(\s*(?:all\s+)?mandatory\s*\)", cleaned, re.IGNORECASE))
    cleaned = re.sub(r"([A-Za-z0-9])\(", r"\1 (", cleaned)
    words = cleaned.split(" ")
    formatted_words = [
        _format_uppercase_word(w, idx == 0) for idx, w in enumerate(words) if w
    ]
    label = " ".join(formatted_words)
    return label, ("Mandatory" if has_mandatory else None)


def _find_trailing_reward_span(text: str) -> tuple[int, int] | None:
    """Locate a balanced trailing `[...]` reward block, allowing nested brackets."""
    s = text.rstrip()
    if not s.endswith("]"):
        return None
    depth = 0
    for idx in range(len(s) - 1, -1, -1):
        ch = s[idx]
        if ch == "]":
            depth += 1
        elif ch == "[":
            depth -= 1
            if depth == 0:
                return idx, len(s) - 1
    return None


def _normalize_and_split_rewards(raw_inner: str) -> list[str]:
    """Normalize inner `[...]` to `(...)` and split rewards only at paren depth 0."""
    normalized = raw_inner.replace("[", "(").replace("]", ")")

    has_top_pipe = False
    paren_depth = 0
    for ch in normalized:
        if ch == "(":
            paren_depth += 1
        elif ch == ")":
            paren_depth = max(0, paren_depth - 1)
        elif ch == "|" and paren_depth == 0:
            has_top_pipe = True
            break

    delimiter = "|" if has_top_pipe else "/"
    parts: list[str] = []
    buf: list[str] = []
    paren_depth = 0
    for ch in normalized:
        if ch == "(":
            paren_depth += 1
            buf.append(ch)
        elif ch == ")":
            paren_depth = max(0, paren_depth - 1)
            buf.append(ch)
        elif ch == delimiter and paren_depth == 0:
            item = "".join(buf).strip()
            if item:
                parts.append(item)
            buf.clear()
        else:
            buf.append(ch)
    tail = "".join(buf).strip()
    if tail:
        parts.append(tail)
    return parts


def extract_rewards(paragraphs: list[str]) -> tuple[list[str], list[str]]:
    """Extract trailing bracketed rewards `[D1/S2/W+1 (Max: Rich)/Blessed]` (supports `/` or `|`)."""
    if not paragraphs:
        return paragraphs, []
    cleaned = list(paragraphs)
    rewards: list[str] = []

    if len(cleaned) >= 2:
        last_line = cleaned[-1]
        prev_line = cleaned[-2]
        last_delta = last_line.count("[") - last_line.count("]")
        prev_delta = prev_line.count("[") - prev_line.count("]")
        if last_delta < 0 and prev_delta > 0:
            cleaned = cleaned[:-2] + [f"{prev_line} {last_line}".strip()]

    # Preserve per-branch trailing reward brackets inside multi-branch outcomes
    reward_bearing_count = sum(
        1 for p in cleaned if _find_trailing_reward_span(p) is not None
    )
    if reward_bearing_count > 1:
        return cleaned, []

    last = cleaned[-1]
    span = _find_trailing_reward_span(last)
    if span:
        start, end = span
        raw_rewards = last[start + 1 : end]
        rewards = _normalize_and_split_rewards(raw_rewards)
        prefix = last[:start].strip()
        if prefix:
            cleaned[-1] = prefix
        else:
            cleaned.pop()

    return cleaned, rewards


def parse_outcome_block(
    paragraphs: list[str],
    index: int,
    max_entry_id: int = MAX_ENTRY_ID,
) -> dict | None:
    """Parse a single Arabian Nights outcome block (ALL-CAPS, d6/2d6, Destiny Die, Skill, or Otherwise)."""
    if not paragraphs:
        return None

    first = paragraphs[0]
    rest = paragraphs[1:]

    upper_match = _match_uppercase_outcome(first)
    if upper_match:
        raw_header, first_body = upper_match
        label, badge = format_uppercase_outcome_header(raw_header)
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards, max_entry_id=max_entry_id)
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
        cross_refs = extract_cross_refs(body + rewards, max_entry_id=max_entry_id)
        return {
            "id": slugify_id(f"destiny-{label}", index),
            "label": label,
            "badge": badge,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    d6_match = D6_BRACKET_RE.match(first)
    if d6_match:
        badge = normalize_d6_badge(d6_match.group(1))
        nums = [int(n) for n in re.findall(r"\d+", badge)]
        roll_label = "Roll 2d6" if any(n > 6 for n in nums) else "Die Roll"
        first_body = (d6_match.group(2) or "").strip()
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards, max_entry_id=max_entry_id)
        return {
            "id": slugify_id(f"d6-{badge}", index),
            "label": roll_label,
            "badge": badge,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    skill_paren = SKILL_TIER_PAREN_RE.match(first)
    if skill_paren:
        skill = re.sub(r"\s+", " ", skill_paren.group(1)).strip()
        tier = skill_paren.group(2).strip().title()
        first_body = skill_paren.group(3).strip()
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards, max_entry_id=max_entry_id)
        return {
            "id": slugify_id(f"{skill}-{tier}", index),
            "label": skill,
            "skill": skill,
            "badge": tier,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    skill_prefix = SKILL_TIER_PREFIX_RE.match(first)
    if skill_prefix:
        tier = skill_prefix.group(1).strip().title()
        skill = re.sub(r"\s+", " ", skill_prefix.group(2)).strip()
        first_body = skill_prefix.group(3).strip()
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards, max_entry_id=max_entry_id)
        return {
            "id": slugify_id(f"{skill}-{tier}", index),
            "label": skill,
            "skill": skill,
            "badge": tier,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    other_match = OTHERWISE_RE.match(first)
    if other_match:
        label = re.sub(r"\s+", " ", other_match.group(1)).strip()
        first_body = other_match.group(2).strip()
        body = ([first_body] if first_body else []) + rest
        body, rewards = extract_rewards(body)
        cross_refs = extract_cross_refs(body + rewards, max_entry_id=max_entry_id)
        return {
            "id": slugify_id(label, index),
            "label": label,
            "body": body,
            "rewards": rewards,
            "crossReferences": cross_refs,
        }

    return None


def _is_primary_outcome_start(para: str) -> bool:
    return bool(
        _match_uppercase_outcome(para) is not None
        or DESTINY_BRACKET_RE.match(para)
        or SKILL_TIER_PAREN_RE.match(para)
        or SKILL_TIER_PREFIX_RE.match(para)
        or OTHERWISE_RE.match(para)
    )


def _is_outcome_start(para: str) -> bool:
    return bool(_is_primary_outcome_start(para) or D6_BRACKET_RE.match(para))


CHART_MINUS_ROW_RE = re.compile(
    r"^\s*(?:\|\s*)?(?:[-−–]|Minus(?:\s*\([-−–]\))?)\s*(?:\||\s)\s*(\d{1,4})\s*(?:\||\s)+\s*(\d{1,4})\s*(?:\||\s)+\s*(\d{1,4})\s*\|?\s*$",
    re.IGNORECASE,
)
CHART_BLANK_ROW_RE = re.compile(
    r"^\s*(?:\|\s*)?(?:Blank|0)(?:\s*\(0\))?\s*(?:\||\s)\s*(\d{1,4})\s*(?:\||\s)+\s*(\d{1,4})\s*(?:\||\s)+\s*(\d{1,4})\s*\|?\s*$",
    re.IGNORECASE,
)
CHART_PLUS_ROW_RE = re.compile(
    r"^\s*(?:\|\s*)?(?:\+|Plus(?:\s*\(\+\))?)\s*(?:\||\s)\s*(\d{1,4})\s*(?:\||\s)+\s*(\d{1,4})\s*(?:\||\s)+\s*(\d{1,4})\s*\|?\s*$",
    re.IGNORECASE,
)
CHART_HEADER_RE = re.compile(
    r"^\s*(?:\|?\s*DIE\s+ROLL\b.*|choice\s*|\|?\s*1\s+(?:\|\s*)?2\s+(?:\|\s*)?3\s*\|?|\|?[\s:\-|]{3,}\|?)\s*$",
    re.IGNORECASE,
)


def _extract_place_of_power_chart(
    raw_lines: list[str],
    max_entry_id: int = MAX_ENTRY_ID,
) -> tuple[list[str], list[dict]]:
    """Detect and parse a 3x3 Place of Power Destiny Die chart into 3 Choice outcomes."""
    rows: dict[str, tuple[int, list[str]]] = {}
    for idx, line in enumerate(raw_lines):
        stripped = line.strip()
        if not stripped:
            continue
        for key, pattern in (
            ("minus", CHART_MINUS_ROW_RE),
            ("blank", CHART_BLANK_ROW_RE),
            ("plus", CHART_PLUS_ROW_RE),
        ):
            m = pattern.match(stripped)
            if m:
                ids = [m.group(1), m.group(2), m.group(3)]
                if all(is_valid_entry_id(eid, max_entry_id=max_entry_id) for eid in ids):
                    rows[key] = (idx, [str(int(eid)) for eid in ids])
                break

    if set(rows.keys()) != {"minus", "blank", "plus"}:
        return raw_lines, []

    row_indices = {rows["minus"][0], rows["blank"][0], rows["plus"][0]}
    first_row = min(row_indices)
    drop_indices = set(row_indices)
    # Also drop chart header rows immediately preceding (or between) the 3 data rows
    last_row = max(row_indices)
    for idx in range(max(0, first_row - 4), last_row + 1):
        if idx in drop_indices:
            continue
        stripped = raw_lines[idx].strip()
        if not stripped or CHART_HEADER_RE.match(stripped):
            if "|" in stripped or idx >= first_row - 3:
                drop_indices.add(idx)

    remaining = [ln for idx, ln in enumerate(raw_lines) if idx not in drop_indices]
    minus_ids = rows["minus"][1]
    blank_ids = rows["blank"][1]
    plus_ids = rows["plus"][1]

    outcomes: list[dict] = []
    for col_idx in range(3):
        choice_num = col_idx + 1
        m_id = minus_ids[col_idx]
        b_id = blank_ids[col_idx]
        p_id = plus_ids[col_idx]
        outcomes.append(
            {
                "id": f"choice-{choice_num}",
                "label": f"Choice {choice_num}",
                "badge": "Destiny Die",
                "body": [
                    f"Minus (−): Go to {m_id}",
                    f"Blank (0): Go to {b_id}",
                    f"Plus (+): Go to {p_id}",
                ],
                "rewards": [],
                "crossReferences": sorted({m_id, b_id, p_id}, key=lambda x: int(x)),
            }
        )
    return remaining, outcomes


def _extract_short_choice(para: str, max_entry_id: int = MAX_ENTRY_ID) -> dict | None:
    if len(para) >= 240 or _is_outcome_start(para):
        return None
    if not re.match(
        r"^(?:[*•·\-]\s*)?(?:You\s+may|If\s+you\s+.+?(?:,|—)\s*(?:see|go\s+to|turn\s+to)|Join|Seek|Follow|Enter|Flee)\b",
        para,
        re.IGNORECASE,
    ):
        return None
    refs = extract_cross_refs([para], max_entry_id=max_entry_id)
    if len(refs) != 1:
        return None
    if not CHOICE_LINE_RE.match(para):
        return None
    requires_condition = para.lstrip().startswith(("*", "•", "·")) or para.lower().startswith("if you ")
    cleaned_text = re.sub(r"^[*•·\-]\s*", "", para).strip()
    return {
        "text": cleaned_text,
        "targetId": refs[0],
        "requiresCondition": requires_condition,
    }


def parse_entry_lines(
    entry_id: str,
    start_page: int,
    raw_lines: list[str],
    max_entry_id: int = MAX_ENTRY_ID,
) -> dict:
    """Parse raw lines belonging to a single Arabian Nights paragraph into a TaleEntry."""
    chart_stripped_lines, chart_outcomes = _extract_place_of_power_chart(
        raw_lines, max_entry_id=max_entry_id
    )

    pre_divider: list[str] = []
    post_divider: list[str] = []
    seen_divider = False

    for line in chart_stripped_lines:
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

    all_paragraphs = pre_paragraphs + post_paragraphs
    has_uppercase_outcomes = any(
        _match_uppercase_outcome(p) is not None for p in all_paragraphs
    )

    def is_top_level_outcome_start(para: str) -> bool:
        if has_uppercase_outcomes:
            return _match_uppercase_outcome(para) is not None
        return _is_outcome_start(para)

    # Split at the first explicit top-level outcome header if no divider was emitted
    for idx, para in enumerate(pre_paragraphs):
        if is_top_level_outcome_start(para):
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
            idx == 0
            and condition is None
            and re.match(r"^If you (?:are|have|possess)\b", para, re.IGNORECASE)
            and "otherwise" in para.lower()
            and not _extract_short_choice(para, max_entry_id=max_entry_id)
        ):
            condition = para
            continue

        choice = _extract_short_choice(para, max_entry_id=max_entry_id)
        if choice:
            choices.append(choice)
            continue

        narrative.append(para)

    if (
        (seen_divider or chart_outcomes)
        and narrative
        and not re.match(r"^choice\s+[123]\s*:", narrative[-1], re.IGNORECASE)
        and PROMPT_HINT_RE.search(narrative[-1])
    ):
        skill_prompt = narrative.pop()

    outcomes: list[dict] = list(chart_outcomes)
    if post_paragraphs and not chart_outcomes:
        current_group: list[str] = []
        for para in post_paragraphs:
            if is_top_level_outcome_start(para) and current_group:
                parsed = parse_outcome_block(
                    current_group, len(outcomes) + 1, max_entry_id=max_entry_id
                )
                if parsed:
                    outcomes.append(parsed)
                current_group = [para]
            else:
                current_group.append(para)

        if current_group:
            parsed = parse_outcome_block(
                current_group, len(outcomes) + 1, max_entry_id=max_entry_id
            )
            if parsed:
                outcomes.append(parsed)
            else:
                body, rewards = extract_rewards(current_group)
                outcomes.append(
                    {
                        "id": f"outcome-{len(outcomes) + 1}",
                        "label": "Outcome",
                        "body": body,
                        "rewards": rewards,
                        "crossReferences": extract_cross_refs(
                            body + rewards, max_entry_id=max_entry_id
                        ),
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
    if condition:
        entry["condition"] = condition
    if skill_prompt:
        entry["skillPrompt"] = skill_prompt
    return entry


def _build_dataset_and_report(entries: dict[str, dict], warnings: list[str]) -> tuple[dict, dict]:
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
        missing = sorted({r for r in refs if r not in available_ids}, key=lambda x: int(x))
        if missing:
            unresolved_refs[entry_id] = missing

    dataset = {
        "meta": {
            "gameId": "arabian",
            "title": "Tales of the Arabian Nights — Book of Tales",
            "source": "extracted",
            "entryCount": len(entries),
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        },
        "entries": entries,
    }

    report = {
        "entryCount": len(entries),
        "numericRange": [numeric_ids[0], numeric_ids[-1]] if numeric_ids else [],
        "missingInSequenceCount": len(missing_in_sequence),
        "missingInSequenceSample": missing_in_sequence[:50],
        "unresolvedReferenceCount": sum(len(v) for v in unresolved_refs.values()),
        "unresolvedReferences": unresolved_refs,
        "warningCount": len(warnings),
        "warnings": warnings[:100],
    }
    return dataset, report


def parse_entry_records_to_dataset(entry_records: list[dict]) -> tuple[dict, dict]:
    """Parse per-entry OCR JSON records (e.g. from TTS tiles) into a TalesDataset."""
    entries: dict[str, dict] = {}
    warnings: list[str] = []

    def sort_key(rec: dict) -> int:
        raw = str(rec.get("entryId", "0")).strip()
        return int(raw) if raw.isdigit() else 0

    for record in sorted(entry_records, key=sort_key):
        raw_id = str(record.get("entryId", "")).strip()
        if not is_valid_entry_id(raw_id):
            warnings.append(f"Skipping invalid entryId '{raw_id}'.")
            continue
        entry_id = str(int(raw_id))
        book_page = record.get("bookPage")
        page_num = int(book_page) if book_page is not None else 0
        raw_text = str(record.get("text") or "").strip()
        raw_lines = [
            ln.rstrip()
            for ln in raw_text.splitlines()
            if not ln.strip().startswith("```") and not ENTRY_MARKER_RE.match(ln.strip())
        ]
        if entry_id in entries:
            warnings.append(f"Duplicate entry ID '{entry_id}' encountered.")
        entries[entry_id] = parse_entry_lines(entry_id, page_num, raw_lines)

    return _build_dataset_and_report(entries, warnings)


def parse_pages_to_dataset(pages: list[dict]) -> tuple[dict, dict]:
    """Stitch ordered 2-column page OCR records into an Arabian Nights TalesDataset."""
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
            warnings.append(
                f"Duplicate entry ID '{current_id}' encountered on page {current_page}."
            )
        entries[current_id] = parse_entry_lines(current_id, current_page, current_lines)
        current_id = None
        current_lines = []

    for page_record in sorted(pages, key=lambda p: int(p.get("pdfPage", 0))):
        book_page = page_record.get("bookPage")
        pdf_page = int(page_record.get("pdfPage", 0))
        page_num = int(book_page) if book_page is not None else pdf_page
        text = page_record.get("text") or "\n\n".join(page_record.get("columns", []))
        page_lines = text.splitlines()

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
                and last_non_empty[-1] in '.!?"\u201d]'
                and (first_non_empty[0].isupper() or first_non_empty[0] in '"\u201c')
            ):
                current_lines.append("")

        for idx, raw_line in enumerate(page_lines):
            line = raw_line.rstrip()
            stripped = line.strip()
            if stripped.startswith("```"):
                continue

            marker = ENTRY_MARKER_RE.match(stripped)
            if marker and is_valid_entry_id(marker.group(1)):
                flush_current()
                current_id = str(int(marker.group(1)))
                current_page = page_num
                continue

            # Drop stray running page numbers at very top/bottom of page
            is_edge = idx <= 1 or idx >= len(page_lines) - 2
            if is_edge and STRAY_PAGE_NUM_RE.match(stripped):
                continue

            standalone = STANDALONE_HEADER_RE.match(stripped)
            if standalone and is_valid_entry_id(standalone.group(1)):
                flush_current()
                current_id = str(int(standalone.group(1)))
                current_page = page_num
                continue

            if current_id is None:
                if stripped:
                    warnings.append(
                        f"Orphan text before first entry header on page {page_num}: {stripped[:80]}"
                    )
                continue

            current_lines.append(line)

    flush_current()

    return _build_dataset_and_report(entries, warnings)


def parse_directory(
    ocr_dir: Path,
    out_tales: Path,
    out_report: Path,
    matrices_json: Path | None = None,
    patches_file: Path | None = None,
    solo_tales_json: Path | None = None,
    anniversary40_json: Path | None = None,
) -> dict:
    effective_patches = patches_file if patches_file is not None else (ocr_dir.parent / "ocr_patches.json")
    patch_summary: dict | None = None

    entry_files = sorted(ocr_dir.glob("entry_*.json"))
    if entry_files:
        records = [json.loads(p.read_text(encoding="utf-8")) for p in entry_files]
        dataset, report = parse_entry_records_to_dataset(records)
    else:
        ocr_files = sorted(ocr_dir.glob("page_*.json"))
        if not ocr_files:
            raise FileNotFoundError(
                f"No OCR JSON files (entry_*.json or page_*.json) found in {ocr_dir}."
            )
        pages = [json.loads(p.read_text(encoding="utf-8")) for p in ocr_files]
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

    effective_matrices = (
        matrices_json if matrices_json is not None else (out_tales.parent / "matrices.json")
    )
    if effective_matrices.is_file():
        matrices_data = json.loads(effective_matrices.read_text(encoding="utf-8"))
        dataset["extras"] = {
            "encounterTables": matrices_data.get("encounterTables", {}),
            "reactionMatrices": matrices_data.get("reactionMatrices", {}),
        }
        report["encounterTableCount"] = len(dataset["extras"]["encounterTables"])
        report["reactionMatrixCount"] = len(dataset["extras"]["reactionMatrices"])

    effective_solo = (
        solo_tales_json
        if solo_tales_json is not None
        else (ocr_dir.parent / "solo_tales.json")
    )
    if effective_solo.is_file():
        solo_data = json.loads(effective_solo.read_text(encoding="utf-8"))
        solo_entries = solo_data.get("entries", {})
        if isinstance(solo_entries, dict):
            for solo_id, solo_entry in solo_entries.items():
                if solo_id in dataset["entries"]:
                    report["warnings"] = list(report.get("warnings", [])) + [
                        f"Duplicate entry ID '{solo_id}' when merging solo_tales.json."
                    ]
                    report["warningCount"] = int(report.get("warningCount", 0)) + 1
                dataset["entries"][solo_id] = solo_entry
            dataset["meta"]["entryCount"] = len(dataset["entries"])
            report["soloEntryCount"] = len(solo_entries)
            report["entryCount"] = len(dataset["entries"])
        solo_quests = solo_data.get("extras", {}).get("soloQuests", [])
        if isinstance(solo_quests, list) and solo_quests:
            if not isinstance(dataset.get("extras"), dict):
                dataset["extras"] = {}
            dataset["extras"]["soloQuests"] = solo_quests
            report["soloQuestCount"] = len(solo_quests)

    effective_anniv = (
        anniversary40_json
        if anniversary40_json is not None
        else (ocr_dir.parent / "anniversary40.json")
    )
    if effective_anniv.is_file():
        anniv_data = json.loads(effective_anniv.read_text(encoding="utf-8"))
        if isinstance(anniv_data, dict):
            if not isinstance(dataset.get("extras"), dict):
                dataset["extras"] = {}
            dataset["extras"]["anniversary40"] = anniv_data
            anniv_entries = anniv_data.get("entries", {})
            anniv_tables = anniv_data.get("encounterTables", {})
            anniv_matrices = anniv_data.get("reactionMatrices", {})
            report["anniversary40EntryCount"] = (
                len(anniv_entries) if isinstance(anniv_entries, dict) else 0
            )
            report["anniversary40TableCount"] = (
                len(anniv_tables) if isinstance(anniv_tables, dict) else 0
            )
            report["anniversary40MatrixCount"] = (
                len(anniv_matrices) if isinstance(anniv_matrices, dict) else 0
            )

    out_tales.parent.mkdir(parents=True, exist_ok=True)
    out_report.parent.mkdir(parents=True, exist_ok=True)
    out_tales.write_text(json.dumps(dataset, indent=2, ensure_ascii=False), encoding="utf-8")
    out_report.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Parse Arabian Nights OCR JSON pages into apps/scheherazade/public/tales.json and data/scheherazade/parse_report.json."
    )
    parser.add_argument("--ocr-dir", type=Path, default=Path("data/scheherazade/ocr"))
    parser.add_argument(
        "--out-tales",
        type=Path,
        default=Path("apps/scheherazade/public/tales.json"),
    )
    parser.add_argument(
        "--out-report",
        type=Path,
        default=Path("data/scheherazade/parse_report.json"),
    )
    parser.add_argument(
        "--matrices-json",
        type=Path,
        default=None,
        help="Optional matrices.json whose encounterTables/reactionMatrices attach to dataset.extras (defaults to <out-tales dir>/matrices.json if present).",
    )
    parser.add_argument(
        "--patches-file",
        type=Path,
        default=None,
        help="Optional ocr_patches.json (defaults to <ocr-dir>/../ocr_patches.json if present).",
    )
    parser.add_argument(
        "--solo-tales",
        type=Path,
        default=None,
        help="Optional solo_tales.json to merge into entries and extras.soloQuests (defaults to <ocr-dir>/../solo_tales.json if present).",
    )
    parser.add_argument(
        "--anniversary40",
        type=Path,
        default=None,
        help="Optional anniversary40.json overlay attached at extras.anniversary40 (defaults to <ocr-dir>/../anniversary40.json if present).",
    )
    parser.add_argument(
        "--upload",
        action="store_true",
        help="Upload scheherazade/tales.json to private R2 if changed.",
    )
    args = parser.parse_args()

    report = parse_directory(
        ocr_dir=args.ocr_dir,
        out_tales=args.out_tales,
        out_report=args.out_report,
        matrices_json=args.matrices_json,
        patches_file=args.patches_file,
        solo_tales_json=args.solo_tales,
        anniversary40_json=args.anniversary40,
    )
    print(json.dumps(report, indent=2))

    if args.upload:
        subprocess.run(
            ["node", str(REPO_ROOT / "scripts" / "upload-codex.mjs"), "scheherazade", "--if-changed"],
            cwd=REPO_ROOT,
            check=True,
        )


if __name__ == "__main__":
    main()
