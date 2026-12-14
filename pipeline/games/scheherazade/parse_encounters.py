#!/usr/bin/env python3
"""Extract Encounter Tables (1-121) from TalesEncounterCharts.pdf into matrices.json."""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from pypdf import PdfReader

ADJECTIVE_HEADER_RE = re.compile(r"^(\d{1,3})\s+\(Matrix\s+([A-O])\)$", re.IGNORECASE)
ENCOUNTER_HEADER_RE = re.compile(r"^(\d{1,3})$")
ENCOUNTER_ROW_RE = re.compile(r"^(\d{1,2})\s+(.+?)\s+\(([A-O])\)$", re.IGNORECASE)
ADJECTIVE_ROW_RE = re.compile(r"^(\d{1,2})\s+(.+?)$")


def parse_encounter_lines(lines: list[str]) -> tuple[dict[str, dict], list[str]]:
    """Parse extracted vector PDF lines for Encounter Tables (1-83) & Adjective Tables (84-121)."""
    tables: dict[str, dict] = {}
    warnings: list[str] = []

    current_id: str | None = None
    current_kind: str | None = None
    current_matrix: str | None = None
    current_rows: list[dict] = []

    def flush() -> None:
        nonlocal current_id, current_kind, current_matrix, current_rows
        if current_id is None:
            return
        rolls = [r["roll"] for r in current_rows]
        if rolls != list(range(1, 13)):
            warnings.append(
                f"Table {current_id}: expected rolls 1..12, got {rolls}."
            )
        entry: dict = {
            "id": current_id,
            "kind": current_kind,
            "rows": current_rows,
        }
        if current_matrix is not None:
            entry["matrix"] = current_matrix
        if current_id in tables:
            warnings.append(f"Duplicate table ID '{current_id}' encountered.")
        tables[current_id] = entry
        current_id = None
        current_kind = None
        current_matrix = None
        current_rows = []

    for raw in lines:
        line = raw.strip()
        if not line:
            continue

        adj_hdr = ADJECTIVE_HEADER_RE.match(line)
        if adj_hdr:
            flush()
            current_id = str(int(adj_hdr.group(1)))
            current_kind = "adjective"
            current_matrix = adj_hdr.group(2).upper()
            continue

        enc_hdr = ENCOUNTER_HEADER_RE.match(line)
        if enc_hdr:
            flush()
            current_id = str(int(enc_hdr.group(1)))
            current_kind = "encounter"
            current_matrix = None
            continue

        if current_id is None:
            warnings.append(f"Orphan line before first table header: {line[:80]}")
            continue

        if current_kind == "encounter":
            row_m = ENCOUNTER_ROW_RE.match(line)
            if not row_m:
                warnings.append(f"Table {current_id}: malformed encounter row '{line}'.")
                continue
            label = re.sub(r"\s+", " ", row_m.group(2)).strip()
            current_rows.append(
                {
                    "roll": int(row_m.group(1)),
                    "label": label,
                    "matrix": row_m.group(3).upper(),
                }
            )
        else:
            row_m = ADJECTIVE_ROW_RE.match(line)
            if not row_m:
                warnings.append(f"Table {current_id}: malformed adjective row '{line}'.")
                continue
            label = re.sub(r"\s+", " ", row_m.group(2)).strip()
            current_rows.append(
                {
                    "roll": int(row_m.group(1)),
                    "label": label,
                    "matrix": current_matrix,
                }
            )

    flush()

    ordered_tables = {
        k: tables[k] for k in sorted(tables.keys(), key=lambda x: int(x))
    }
    return ordered_tables, warnings


def parse_encounters_pdf(pdf_path: Path, out_json: Path) -> dict:
    """Extract Encounter Tables from TalesEncounterCharts.pdf and write matrices.json."""
    reader = PdfReader(str(pdf_path))
    lines: list[str] = []
    for page in reader.pages:
        text = page.extract_text() or ""
        lines.extend(text.splitlines())

    tables, warnings = parse_encounter_lines(lines)
    row_count = sum(len(t["rows"]) for t in tables.values())
    numeric_ids = [int(k) for k in tables.keys() if k.isdigit()]

    payload = {
        "meta": {
            "gameId": "arabian",
            "source": pdf_path.name,
            "tableCount": len(tables),
            "rowCount": row_count,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        },
        "encounterTables": tables,
        "reactionMatrices": {},
    }

    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    return {
        "tableCount": len(tables),
        "rowCount": row_count,
        "tableRange": [numeric_ids[0], numeric_ids[-1]] if numeric_ids else [],
        "warningCount": len(warnings),
        "warnings": warnings[:50],
        "outPath": str(out_json),
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Parse Arabian Nights Encounter Tables PDF into apps/scheherazade/public/matrices.json."
    )
    parser.add_argument(
        "--pdf",
        type=Path,
        default=Path("data/scheherazade/TalesEncounterCharts.pdf"),
        help="Path to TalesEncounterCharts.pdf.",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("apps/scheherazade/public/matrices.json"),
        help="Output JSON path (default: apps/scheherazade/public/matrices.json).",
    )
    args = parser.parse_args()

    summary = parse_encounters_pdf(pdf_path=args.pdf, out_json=args.out)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
