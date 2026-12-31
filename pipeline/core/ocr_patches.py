#!/usr/bin/env python3
"""Repeatable, idempotent OCR text patch loader and applier."""

from __future__ import annotations

import json
from pathlib import Path


def load_ocr_patches(path: Path) -> dict[str, list[dict]]:
    """Load page-keyed OCR patch rules from a local JSON file."""
    data = json.loads(path.read_text(encoding="utf-8"))
    pages = data.get("pages", {})
    if not isinstance(pages, dict):
        raise ValueError(f"Expected 'pages' object in {path}.")
    return {str(page_key): list(rules) for page_key, rules in pages.items()}


def apply_ocr_patches(
    pages: list[dict],
    patches_by_page: dict[str, list[dict]],
    page_key_field: str = "pdfPage",
) -> tuple[list[dict], dict]:
    """Apply page-keyed `{old, new}` patches cleanly and idempotently without mutating inputs."""
    applied = 0
    already_applied = 0
    unmatched = 0
    warnings: list[str] = []

    patched_pages: list[dict] = []
    seen_page_keys: set[str] = set()

    for page in pages:
        page_copy = dict(page)
        page_key = str(page_copy.get(page_key_field, ""))
        rules = patches_by_page.get(page_key, [])

        if rules:
            seen_page_keys.add(page_key)
            raw_cols = page_copy.get("columns")
            cols = list(raw_cols) if isinstance(raw_cols, list) else None
            text = page_copy.get("text")

            for rule in rules:
                old = str(rule.get("old", ""))
                new = str(rule.get("new", ""))
                note = str(rule.get("note", "")).strip()
                label = f" ({note})" if note else ""

                if not old:
                    unmatched += 1
                    warnings.append(f"OCR patch on {page_key_field} {page_key}{label} has empty 'old' string.")
                    continue

                if cols is not None:
                    already_in_col = False
                    if new and new in old:
                        # `new` is a substring of `old` (e.g. removing a stray char): match `old` first.
                        matched_col = False
                        for idx, col_text in enumerate(cols):
                            if old in col_text:
                                cols[idx] = col_text.replace(old, new)
                                matched_col = True
                                break
                            if new in col_text:
                                already_in_col = True
                    else:
                        # `old` is a substring of `new` or disjoint: detect `new` first for idempotency.
                        already_in_col = bool(new and any(new in col_text for col_text in cols))
                        matched_col = False
                        if not already_in_col:
                            for idx, col_text in enumerate(cols):
                                if old in col_text:
                                    cols[idx] = col_text.replace(old, new)
                                    matched_col = True
                                    break

                    if matched_col:
                        applied += 1
                    elif already_in_col:
                        already_applied += 1
                    else:
                        unmatched += 1
                        warnings.append(
                            f"OCR patch on {page_key_field} {page_key}{label} did not match any column."
                        )
                else:
                    body = str(text or "")
                    if new and new in old:
                        if old in body:
                            text = body.replace(old, new)
                            applied += 1
                        elif new in body:
                            already_applied += 1
                        else:
                            unmatched += 1
                            warnings.append(
                                f"OCR patch on {page_key_field} {page_key}{label} did not match page text."
                            )
                    else:
                        if new and new in body:
                            already_applied += 1
                        elif old in body:
                            text = body.replace(old, new)
                            applied += 1
                        else:
                            unmatched += 1
                            warnings.append(
                                f"OCR patch on {page_key_field} {page_key}{label} did not match page text."
                            )

            if cols is not None:
                page_copy["columns"] = cols
                if "text" in page_copy or page_copy.get("text") is not None:
                    page_copy["text"] = "\n\n".join(cols)
            elif text is not None:
                page_copy["text"] = text

        patched_pages.append(page_copy)

    for page_key, rules in patches_by_page.items():
        if page_key not in seen_page_keys and rules:
            unmatched += len(rules)
            warnings.append(
                f"OCR patch references missing {page_key_field} {page_key} ({len(rules)} rule(s))."
            )

    summary = {
        "applied": applied,
        "alreadyApplied": already_applied,
        "unmatched": unmatched,
        "warnings": warnings,
    }
    return patched_pages, summary
