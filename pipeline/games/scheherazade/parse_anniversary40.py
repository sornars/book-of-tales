#!/usr/bin/env python3
"""Parse 40th Anniversary Edition booklet OCR JSONs into data/scheherazade/anniversary40.json."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.core.ocr_patches import apply_ocr_patches, load_ocr_patches  # noqa: E402
from pipeline.games.scheherazade.parse_tales import (  # noqa: E402
    ENTRY_MARKER_RE,
    STRAY_PAGE_NUM_RE,
    extract_cross_refs,
    parse_entry_lines,
)

MAX_ANNIVERSARY_ID = 2999
MIN_ANNIVERSARY_ID = 1299

DEFAULT_OCR_DIR = REPO_ROOT / "data" / "scheherazade" / "anniversary40_ocr"
DEFAULT_BASE_TALES = REPO_ROOT / "apps" / "scheherazade" / "public" / "tales.json"
DEFAULT_OUT_JSON = REPO_ROOT / "data" / "scheherazade" / "anniversary40.json"
DEFAULT_OUT_REPORT = REPO_ROOT / "data" / "scheherazade" / "anniversary40_parse_report.json"

TABLE_HEADER_RE = re.compile(r"^TABLE\s+(\d{1,3})\s*\(\s*Matrix\s+([A-Z])\s*\)\s*$", re.IGNORECASE)
TABLE_ROW_RE = re.compile(r"^(\d{1,2})\s*\|\s*(.+?)\s*$")
OVERRIDE_ROW_RE = re.compile(
    r"^Matrix\s+([A-Z])\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(\d{1,4})\s*$",
    re.IGNORECASE,
)
MATRIX_SECTION_RE = re.compile(r"^===\s*MATRIX\s+([A-Z])\s*===\s*$", re.IGNORECASE)
BULLET_D6_BRACKET_GO_RE = re.compile(
    r"^([•·*\-]\s*(?:\d+\s*(?:[-–—]|or)\s*\d+|\d+\s*\+|1[0-2]|[1-9])\s*[:;])\s*\[\s*(Go\s+to\s+paragraph\s+\d{1,4})\s*\]\s*$",
    re.IGNORECASE,
)


def is_valid_anniversary_id(raw: str) -> bool:
    return raw.isdigit() and MIN_ANNIVERSARY_ID <= int(raw) <= MAX_ANNIVERSARY_ID


def parse_rules_page(text: str) -> dict:
    """Parse booklet page 1 OCR text into a structured rules object."""
    blocks = [b.strip() for b in re.split(r"\n\s*\n", text.strip()) if b.strip()]
    # Drop trailing standalone printed page number
    if blocks and STRAY_PAGE_NUM_RE.match(blocks[-1]):
        blocks.pop()

    title = blocks[0] if blocks else "40th Anniversary Rules"
    intro_parts: list[str] = []
    golden_rule: str | None = None
    sections: list[dict] = []

    idx = 1
    in_rules = False
    while idx < len(blocks):
        block = blocks[idx]
        if block.lower() == "rules":
            in_rules = True
            idx += 1
            continue

        if not in_rules:
            if block.lower().startswith("golden rule"):
                golden_rule = block
            else:
                intro_parts.append(block)
            idx += 1
            continue

        # Detect pipe table following a section (e.g. Secret Goals)
        if "\n" in block and all("|" in ln for ln in block.splitlines() if ln.strip()):
            lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
            headers = [c.strip() for c in lines[0].split("|")]
            rows = [
                [c.strip() for c in ln.split("|")]
                for ln in lines[1:]
                if not re.fullmatch(r"[\s\-|:]+", ln)
            ]
            if sections:
                sections[-1]["table"] = {"headers": headers, "rows": rows}
            idx += 1
            continue

        # Standalone heading followed by body paragraph (e.g. "Status Cards")
        if ":" not in block and len(block) <= 60 and idx + 1 < len(blocks):
            sections.append({"heading": block, "body": [blocks[idx + 1]]})
            idx += 2
            continue

        # Inline heading: body paragraph (e.g. "Secret Goals: ...")
        if ":" in block:
            heading, body = block.split(":", 1)
            heading = heading.strip()
            body = body.strip()
            if heading and body and len(heading) <= 60:
                sections.append({"heading": heading, "body": [body]})
                idx += 1
                continue

        if sections:
            sections[-1]["body"].append(block)
        else:
            intro_parts.append(block)
        idx += 1

    result: dict = {
        "title": title,
        "sections": sections,
    }
    if intro_parts:
        result["intro"] = " ".join(intro_parts)
    if golden_rule:
        result["goldenRule"] = golden_rule
    return result


def extract_encounter_rules_section(text: str) -> dict | None:
    """Extract prose paragraphs appearing before the first TABLE header on booklet page 2."""
    pre_lines: list[str] = []
    for raw_line in text.splitlines():
        if TABLE_HEADER_RE.match(raw_line.strip()):
            break
        pre_lines.append(raw_line)

    blocks = [
        " ".join(ln.strip() for ln in b.splitlines() if ln.strip())
        for b in re.split(r"\n\s*\n", "\n".join(pre_lines).strip())
        if b.strip()
    ]
    if not blocks:
        return None

    first = blocks[0]
    if ":" not in first and len(first) <= 60 and len(blocks) >= 2:
        return {"heading": first, "body": blocks[1:]}
    return {"heading": "Encounter Cards", "body": blocks}


def parse_tables_page(text: str) -> tuple[dict[str, dict], list[str]]:
    """Parse booklet page 2 OCR text into EncounterTable dicts keyed by table ID."""
    tables: dict[str, dict] = {}
    warnings: list[str] = []
    current_id: str | None = None
    current_matrix: str | None = None
    current_rows: list[dict] = []

    def flush() -> None:
        nonlocal current_id, current_matrix, current_rows
        if current_id is None or current_matrix is None:
            return
        if len(current_rows) != 12:
            warnings.append(f"Encounter Table {current_id} has {len(current_rows)} rows (expected 12).")
        tables[current_id] = {
            "id": current_id,
            "kind": "adjective",
            "matrix": current_matrix,
            "rows": current_rows,
        }
        current_id = None
        current_matrix = None
        current_rows = []

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        header_match = TABLE_HEADER_RE.match(line)
        if header_match:
            flush()
            current_id = header_match.group(1)
            current_matrix = header_match.group(2).upper()
            continue
        row_match = TABLE_ROW_RE.match(line)
        if row_match and current_id is not None and current_matrix is not None:
            current_rows.append(
                {
                    "roll": int(row_match.group(1)),
                    "label": row_match.group(2).strip(),
                    "matrix": current_matrix,
                }
            )

    flush()
    return tables, warnings


def parse_matrices_page(
    text: str,
) -> tuple[dict[str, dict], dict[str, list[dict]], list[str]]:
    """Parse booklet page 3 OCR text into ReactionMatrix dicts (P, Q) and matrixOverrides."""
    matrices: dict[str, dict] = {}
    overrides: dict[str, list[dict]] = {}
    warnings: list[str] = []

    section: str | None = None
    active_matrix_id: str | None = None
    active_actions: list[str] = []
    active_rows: list[dict] = []

    def flush_matrix() -> None:
        nonlocal active_matrix_id, active_actions, active_rows
        if active_matrix_id is None:
            return
        if not active_actions or not active_rows:
            warnings.append(f"Matrix {active_matrix_id} is missing actions or rows.")
        matrices[active_matrix_id] = {
            "id": active_matrix_id,
            "actions": active_actions,
            "rows": active_rows,
        }
        active_matrix_id = None
        active_actions = []
        active_rows = []

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if re.match(r"^===\s*OVERRIDES\s*===$", line, re.IGNORECASE):
            flush_matrix()
            section = "overrides"
            continue
        mat_match = MATRIX_SECTION_RE.match(line)
        if mat_match:
            flush_matrix()
            section = "matrix"
            active_matrix_id = mat_match.group(1).upper()
            continue

        if section == "overrides":
            ov_match = OVERRIDE_ROW_RE.match(line)
            if ov_match:
                m_id = ov_match.group(1).upper()
                overrides.setdefault(m_id, []).append(
                    {
                        "row": ov_match.group(2).strip(),
                        "action": ov_match.group(3).strip(),
                        "paragraph": int(ov_match.group(4)),
                    }
                )
            continue

        if section == "matrix" and active_matrix_id is not None and "|" in line:
            parts = [p.strip() for p in line.split("|")]
            if not active_actions and parts[0].lower() == "row":
                active_actions = parts[1:]
                continue
            label = parts[0]
            cells: list[int | None] = []
            for raw_cell in parts[1:]:
                if raw_cell.isdigit():
                    cells.append(int(raw_cell))
                elif raw_cell in {"", "-", "—", "N/A"}:
                    cells.append(None)
                else:
                    warnings.append(
                        f"Matrix {active_matrix_id} row '{label}' has non-numeric cell '{raw_cell}'."
                    )
                    cells.append(None)
            if active_actions and len(cells) != len(active_actions):
                warnings.append(
                    f"Matrix {active_matrix_id} row '{label}' has {len(cells)} cells (expected {len(active_actions)})."
                )
            active_rows.append({"label": label, "cells": cells})

    flush_matrix()
    return matrices, overrides, warnings


def _preprocess_paragraph_lines(lines: list[str]) -> list[str]:
    cleaned: list[str] = []
    for raw in lines:
        line = raw.rstrip()
        stripped = line.strip()
        go_match = BULLET_D6_BRACKET_GO_RE.match(stripped)
        if go_match:
            cleaned.append(f"{go_match.group(1)} {go_match.group(2)}")
        else:
            cleaned.append(re.sub(r"\[\s*(Go\s+to\s+paragraph\s+\d{1,4})\s*\]", r"\1", line, flags=re.IGNORECASE))
    return cleaned


def parse_paragraph_pages(pages: list[dict]) -> tuple[dict[str, dict], list[str]]:
    """Stitch ordered 3-column paragraph pages (p. 4-35) into TaleEntry dicts."""
    entries: dict[str, dict] = {}
    warnings: list[str] = []

    current_id: str | None = None
    current_page: int = 4
    current_lines: list[str] = []

    def flush() -> None:
        nonlocal current_id, current_lines
        if current_id is None:
            return
        if current_id in entries:
            warnings.append(
                f"Duplicate entry ID '{current_id}' encountered on page {current_page}."
            )
        processed = _preprocess_paragraph_lines(current_lines)
        entries[current_id] = parse_entry_lines(
            current_id,
            current_page,
            processed,
            max_entry_id=MAX_ANNIVERSARY_ID,
        )
        current_id = None
        current_lines = []

    for page_record in sorted(pages, key=lambda p: int(p.get("bookPage", 0))):
        page_num = int(page_record.get("bookPage", 0))
        page_lines = (page_record.get("text") or "").splitlines()

        # Preserve paragraph break across page boundaries when prior page ended cleanly
        if current_id is not None and current_lines:
            last_non_empty = next(
                (ln.strip() for ln in reversed(current_lines) if ln.strip()), ""
            )
            first_non_empty = next((ln.strip() for ln in page_lines if ln.strip()), "")
            if (
                last_non_empty
                and first_non_empty
                and not ENTRY_MARKER_RE.match(first_non_empty)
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
            if marker and is_valid_anniversary_id(marker.group(1)):
                flush()
                current_id = str(int(marker.group(1)))
                current_page = page_num
                continue

            is_edge = idx <= 1 or idx >= len(page_lines) - 2
            if is_edge and STRAY_PAGE_NUM_RE.match(stripped):
                continue

            if current_id is None:
                if stripped:
                    warnings.append(
                        f"Orphan text before first entry header on page {page_num}: {stripped[:80]}"
                    )
                continue

            current_lines.append(line)

    flush()
    return entries, warnings


def parse_anniversary40_records(
    records: list[dict],
    base_entry_ids: set[str] | None = None,
) -> tuple[dict, dict]:
    warnings: list[str] = []
    rules: dict | None = None
    encounter_rules: dict | None = None
    tables: dict[str, dict] = {}
    matrices: dict[str, dict] = {}
    matrix_overrides: dict[str, list[dict]] = {}
    para_pages: list[dict] = []

    for rec in records:
        kind = rec.get("kind", "paragraphs")
        text = str(rec.get("text") or "")
        if kind == "rules":
            rules = parse_rules_page(text)
        elif kind == "tables":
            extracted_enc_rules = extract_encounter_rules_section(text)
            if extracted_enc_rules is not None:
                encounter_rules = extracted_enc_rules
            tables, t_warn = parse_tables_page(text)
            warnings.extend(t_warn)
        elif kind == "matrices":
            matrices, matrix_overrides, m_warn = parse_matrices_page(text)
            warnings.extend(m_warn)
        else:
            para_pages.append(rec)

    if rules is not None and encounter_rules is not None:
        existing_headings = {
            str(sec.get("heading", "")).strip().lower()
            for sec in rules.get("sections", [])
        }
        if str(encounter_rules["heading"]).strip().lower() not in existing_headings:
            rules["sections"].append(encounter_rules)

    entries, p_warn = parse_paragraph_pages(para_pages)
    warnings.extend(p_warn)

    # Validate sequence gaps separately for 1299-1304 and 2701+
    early_ids = sorted(int(k) for k in entries if k.isdigit() and 1299 <= int(k) <= 1304)
    late_ids = sorted(int(k) for k in entries if k.isdigit() and int(k) >= 2701)
    missing_early = sorted(set(range(1299, 1305)) - set(early_ids))
    missing_late = (
        sorted(set(range(late_ids[0], late_ids[-1] + 1)) - set(late_ids))
        if len(late_ids) >= 2
        else []
    )

    known_ids = set(entries.keys()) | (base_entry_ids or set())

    # Validate Matrix P, Matrix Q, and B/I override cell targets (N-1, N, N+1)
    missing_matrix_targets: dict[str, list[int]] = {}
    for mat_id, mat in matrices.items():
        for row in mat.get("rows", []):
            for cell in row.get("cells", []):
                if isinstance(cell, int):
                    for delta in (-1, 0, 1):
                        target = cell + delta
                        if str(target) not in known_ids:
                            missing_matrix_targets.setdefault(mat_id, []).append(target)

    for mat_id, ov_list in matrix_overrides.items():
        for ov in ov_list:
            cell = ov.get("paragraph")
            if isinstance(cell, int):
                for delta in (-1, 0, 1):
                    target = cell + delta
                    if str(target) not in known_ids:
                        missing_matrix_targets.setdefault(f"{mat_id}-override", []).append(target)

    unresolved_refs: dict[str, list[str]] = {}
    for entry_id, entry in entries.items():
        refs = [c["targetId"] for c in entry.get("choices", [])]
        for outcome in entry.get("outcomes", []):
            refs.extend(outcome.get("crossReferences", []))
        refs.extend(
            extract_cross_refs(
                entry.get("paragraphs", []) + entry.get("rewards", []),
                max_entry_id=MAX_ANNIVERSARY_ID,
            )
        )
        missing = sorted({r for r in refs if r not in known_ids}, key=lambda x: int(x))
        if missing:
            unresolved_refs[entry_id] = missing

    bundle: dict = {
        "entries": entries,
        "encounterTables": tables,
        "reactionMatrices": matrices,
        "matrixOverrides": matrix_overrides,
    }
    if rules is not None:
        bundle["rules"] = rules

    report: dict = {
        "entryCount": len(entries),
        "earlyRange": [early_ids[0], early_ids[-1]] if early_ids else [],
        "lateRange": [late_ids[0], late_ids[-1]] if late_ids else [],
        "missingEarlyIds": missing_early,
        "missingLateIds": missing_late,
        "encounterTableCount": len(tables),
        "reactionMatrixCount": len(matrices),
        "matrixOverrideCount": sum(len(v) for v in matrix_overrides.values()),
        "hasRules": rules is not None,
        "rulesSectionCount": len(rules.get("sections", [])) if rules else 0,
        "missingMatrixTargetCount": sum(len(v) for v in missing_matrix_targets.values()),
        "missingMatrixTargets": {
            k: sorted(set(v)) for k, v in missing_matrix_targets.items()
        },
        "unresolvedReferenceCount": sum(len(v) for v in unresolved_refs.values()),
        "unresolvedReferences": unresolved_refs,
        "warningCount": len(warnings),
        "warnings": warnings[:100],
    }
    return bundle, report


def _load_valid_status_cards(path: Path) -> list[dict] | None:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, list) or not raw:
        return None
    valid: list[dict] = []
    for item in raw:
        if (
            isinstance(item, dict)
            and isinstance(item.get("name"), str)
            and isinstance(item.get("flavor"), str)
            and isinstance(item.get("effect"), list)
            and all(isinstance(ln, str) for ln in item["effect"])
            and isinstance(item.get("toLose"), list)
            and all(isinstance(ln, str) for ln in item["toLose"])
        ):
            valid.append(item)
    return valid if valid else None


def parse_directory(
    ocr_dir: Path,
    out_json: Path,
    out_report: Path,
    base_tales_json: Path | None = None,
    patches_file: Path | None = None,
    status_cards_json: Path | None = None,
) -> dict:
    json_files = sorted(ocr_dir.glob("*.json"))
    if not json_files:
        raise FileNotFoundError(f"No OCR JSON files found in {ocr_dir}.")

    records = [json.loads(p.read_text(encoding="utf-8")) for p in json_files]
    effective_patches = (
        patches_file
        if patches_file is not None
        else (ocr_dir.parent / "anniversary40_ocr_patches.json")
    )
    patch_summary: dict | None = None
    if effective_patches.is_file():
        records, patch_summary = apply_ocr_patches(
            records,
            load_ocr_patches(effective_patches),
            page_key_field="bookPage",
        )

    base_ids: set[str] = set()
    effective_base = base_tales_json if base_tales_json is not None else DEFAULT_BASE_TALES
    if effective_base.is_file():
        base_data = json.loads(effective_base.read_text(encoding="utf-8"))
        base_ids = set(base_data.get("entries", {}).keys())

    bundle, report = parse_anniversary40_records(records, base_entry_ids=base_ids)

    effective_status_cards = (
        status_cards_json
        if status_cards_json is not None
        else (ocr_dir.parent / "anniversary40_status_cards.json")
    )
    if effective_status_cards.is_file():
        status_cards = _load_valid_status_cards(effective_status_cards)
        if status_cards:
            bundle["statusCards"] = status_cards
            report["statusCardCount"] = len(status_cards)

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

    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_report.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(bundle, indent=2, ensure_ascii=False), encoding="utf-8")
    out_report.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Parse 40th Anniversary booklet OCR JSON files into data/scheherazade/anniversary40.json."
    )
    parser.add_argument("--ocr-dir", type=Path, default=DEFAULT_OCR_DIR)
    parser.add_argument("--out-json", type=Path, default=DEFAULT_OUT_JSON)
    parser.add_argument("--out-report", type=Path, default=DEFAULT_OUT_REPORT)
    parser.add_argument("--base-tales", type=Path, default=DEFAULT_BASE_TALES)
    parser.add_argument("--patches-file", type=Path, default=None)
    parser.add_argument("--status-cards", type=Path, default=None)
    args = parser.parse_args()

    report = parse_directory(
        ocr_dir=args.ocr_dir,
        out_json=args.out_json,
        out_report=args.out_report,
        base_tales_json=args.base_tales,
        patches_file=args.patches_file,
        status_cards_json=args.status_cards,
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
