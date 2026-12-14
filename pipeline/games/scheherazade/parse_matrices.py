#!/usr/bin/env python3
"""Extract Reaction Matrices (A-O) from the bilingual Reaction Matrices vector PDF."""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from pypdf import PdfReader
from pypdf.generic import ContentStream, FloatObject, NumberObject


def _is_bold_helvetica(font: str) -> bool:
    return font.endswith("Helvetica-Bold")


def _is_plain_helvetica(font: str) -> bool:
    return font.endswith("Helvetica") and not font.endswith("Helvetica-Bold")


def extract_page_spans(page, reader: PdfReader) -> list[dict]:
    """Extract non-Italian positioned text spans from a PDF page via ContentStream."""
    res_fonts: dict[str, str] = {}
    if "/Resources" in page and "/Font" in page["/Resources"]:
        font_obj = page["/Resources"]["/Font"].get_object()
        for k, v in font_obj.items():
            res_fonts[str(k)] = str(v.get_object().get("/BaseFont", k))

    cs = ContentStream(page.get_contents(), reader)
    font = ""
    fsize = 9.0
    tx, ty = 0.0, 0.0
    spans: list[dict] = []

    def emit(x: float, y: float, text: str) -> None:
        cleaned = text.strip()
        if not cleaned or "Times" in font:
            return
        spans.append(
            {
                "x": round(x, 1),
                "y": round(y, 1),
                "font": font,
                "size": round(fsize, 1),
                "text": cleaned,
            }
        )

    for operands, op in cs.operations:
        if op == b"Tf":
            font = res_fonts.get(str(operands[0]), str(operands[0]))
            fsize = float(operands[1])
        elif op == b"Tm":
            tx, ty = float(operands[4]), float(operands[5])
        elif op in (b"Td", b"TD"):
            tx += float(operands[0])
            ty += float(operands[1])
        elif op == b"Tj":
            emit(tx, ty, str(operands[0]))
        elif op == b"TJ":
            cur_x = tx
            buf: list[str] = []
            buf_x = cur_x
            for item in operands[0]:
                if isinstance(item, (int, float, NumberObject, FloatObject)):
                    shift = float(item)
                    if shift < -800:
                        if buf:
                            emit(buf_x, ty, "".join(buf))
                            buf.clear()
                        cur_x += (-shift / 1000.0) * fsize
                        buf_x = cur_x
                    else:
                        cur_x += (-shift / 1000.0) * fsize
                else:
                    s = str(item)
                    if not buf:
                        buf_x = cur_x
                    buf.append(s)
                    cur_x += len(s) * fsize * 0.52
            if buf:
                emit(buf_x, ty, "".join(buf))

    return spans


def _group_by_y(items: list[dict], tolerance: float = 2.5) -> list[tuple[float, list[dict]]]:
    groups: list[tuple[float, list[dict]]] = []
    for item in sorted(items, key=lambda s: (-s["y"], s["x"])):
        if groups and abs(groups[-1][0] - item["y"]) <= tolerance:
            groups[-1][1].append(item)
        else:
            groups.append((item["y"], [item]))
    return groups


def _merge_header_columns(header_spans: list[dict], x_tolerance: float = 22.0) -> list[str]:
    """Merge stacked multi-line column headers into ordered action names."""
    clusters: list[dict] = []
    for sp in sorted(header_spans, key=lambda s: (s["x"], -s["y"])):
        matched = None
        for cluster in clusters:
            if abs(cluster["x"] - sp["x"]) <= x_tolerance:
                matched = cluster
                break
        if matched is None:
            clusters.append({"x": sp["x"], "items": [sp]})
        else:
            matched["items"].append(sp)
            matched["x"] = min(it["x"] for it in matched["items"])

    clusters.sort(key=lambda c: c["x"])
    actions: list[str] = []
    for cluster in clusters:
        ordered_parts = [
            it["text"] for it in sorted(cluster["items"], key=lambda s: (-s["y"], s["x"]))
        ]
        actions.append(re.sub(r"\s+", " ", " ".join(ordered_parts)).strip())
    return actions


def parse_matrix_page_spans(spans: list[dict]) -> tuple[dict[str, dict], list[str]]:
    """Parse one page's filtered spans into `{matrixId: {id, actions, rows}}`."""
    warnings: list[str] = []
    sultans = [
        sp
        for sp in spans
        if "Sultan" in sp["font"]
        and sp["size"] >= 25.0
        and re.fullmatch(r"[A-Za-z]", sp["text"])
    ]
    action_hdr_spans = [
        sp
        for sp in spans
        if _is_bold_helvetica(sp["font"]) and sp["size"] <= 9.5 and sp["x"] > 175.0
    ]
    label_spans = [
        sp
        for sp in spans
        if _is_bold_helvetica(sp["font"]) and sp["size"] <= 9.5 and sp["x"] < 120.0
    ]
    cell_spans = [
        sp
        for sp in spans
        if _is_plain_helvetica(sp["font"]) and sp["x"] > 175.0
    ]

    header_bands_raw = _group_by_y(action_hdr_spans, tolerance=12.0)
    if not header_bands_raw:
        return {}, warnings

    label_rows = _group_by_y(label_spans, tolerance=2.5)
    value_rows = _group_by_y(cell_spans, tolerance=2.5)

    matrices: dict[str, dict] = {}
    band_boundaries = [
        max(sp["y"] for sp in grp) for _, grp in header_bands_raw
    ]

    for idx, (_, hdr_group) in enumerate(header_bands_raw):
        y_top = band_boundaries[idx] + 6.0
        y_bottom = (
            band_boundaries[idx + 1] + 6.0
            if idx + 1 < len(band_boundaries)
            else -1e9
        )

        matching_letters = [
            sp
            for sp in sultans
            if y_bottom < sp["y"] <= y_top
        ]
        if not matching_letters:
            warnings.append(f"No matrix letter found for header band at y={band_boundaries[idx]}.")
            continue
        matrix_id = matching_letters[0]["text"].upper()
        actions = _merge_header_columns(hdr_group)

        block_val_rows = [
            (vy, v_toks) for vy, v_toks in value_rows if y_bottom < vy <= y_top
        ]
        parsed_rows: list[dict] = []

        for vy, v_toks in block_val_rows:
            matching_labels = [
                " ".join(sp["text"] for sp in sorted(l_toks, key=lambda s: s["x"]))
                for ly, l_toks in label_rows
                if abs(ly - vy) <= 2.5
            ]
            if not matching_labels:
                warnings.append(f"Matrix {matrix_id}: missing row label at y={vy}.")
                continue
            row_label = re.sub(r"\s+", " ", matching_labels[0]).strip()

            raw_tokens = " ".join(
                sp["text"] for sp in sorted(v_toks, key=lambda s: s["x"])
            ).split()
            cells: list[int | None] = []
            for tok in raw_tokens:
                if tok.upper() == "N/A":
                    cells.append(None)
                elif tok.isdigit():
                    cells.append(int(tok))
                else:
                    warnings.append(
                        f"Matrix {matrix_id} row '{row_label}': unexpected cell token '{tok}'."
                    )

            if len(cells) != len(actions):
                warnings.append(
                    f"Matrix {matrix_id} row '{row_label}': expected {len(actions)} cells, got {len(cells)}."
                )

            parsed_rows.append({"label": row_label, "cells": cells})

        if matrix_id in matrices:
            warnings.append(f"Duplicate matrix ID '{matrix_id}' encountered.")
        matrices[matrix_id] = {
            "id": matrix_id,
            "actions": actions,
            "rows": parsed_rows,
        }

    return matrices, warnings


def parse_matrices_pdf(pdf_path: Path, out_json: Path) -> dict:
    """Extract all Reaction Matrices from the PDF and merge into matrices.json."""
    reader = PdfReader(str(pdf_path))
    all_matrices: dict[str, dict] = {}
    all_warnings: list[str] = []

    for page_num, page in enumerate(reader.pages, start=1):
        spans = extract_page_spans(page, reader)
        page_matrices, page_warnings = parse_matrix_page_spans(spans)
        for mid, mdata in page_matrices.items():
            if mid in all_matrices:
                all_warnings.append(
                    f"Duplicate matrix ID '{mid}' on page {page_num}."
                )
            all_matrices[mid] = mdata
        all_warnings.extend(page_warnings)

    ordered_matrices = {k: all_matrices[k] for k in sorted(all_matrices.keys())}

    existing_encounters: dict = {}
    existing_meta: dict = {}
    if out_json.is_file():
        try:
            existing = json.loads(out_json.read_text(encoding="utf-8"))
            existing_encounters = existing.get("encounterTables", {})
            existing_meta = existing.get("meta", {})
        except (OSError, ValueError):
            existing_encounters = {}
            existing_meta = {}

    row_count = sum(len(m["rows"]) for m in ordered_matrices.values())
    cell_count = sum(len(r["cells"]) for m in ordered_matrices.values() for r in m["rows"])
    na_count = sum(
        1
        for m in ordered_matrices.values()
        for r in m["rows"]
        for c in r["cells"]
        if c is None
    )

    meta = {
        **existing_meta,
        "gameId": "arabian",
        "matricesSource": pdf_path.name,
        "reactionMatrixCount": len(ordered_matrices),
        "reactionRowCount": row_count,
        "reactionCellCount": cell_count,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
    }

    payload = {
        "meta": meta,
        "encounterTables": existing_encounters,
        "reactionMatrices": ordered_matrices,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    return {
        "matrixCount": len(ordered_matrices),
        "matrixIds": list(ordered_matrices.keys()),
        "rowCount": row_count,
        "cellCount": cell_count,
        "naCount": na_count,
        "warningCount": len(all_warnings),
        "warnings": all_warnings[:50],
        "outPath": str(out_json),
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Parse Arabian Nights Reaction Matrices PDF (ignoring Italian) into matrices.json."
    )
    parser.add_argument(
        "--pdf",
        type=Path,
        default=Path("data/scheherazade/ReactionMatrices.pdf"),
        help="Path to the Reaction Matrices PDF.",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("apps/scheherazade/public/matrices.json"),
        help="Output JSON path (default: apps/scheherazade/public/matrices.json).",
    )
    args = parser.parse_args()

    summary = parse_matrices_pdf(pdf_path=args.pdf, out_json=args.out)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
