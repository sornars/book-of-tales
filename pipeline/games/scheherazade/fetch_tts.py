#!/usr/bin/env python3
"""Fetch per-paragraph tile images referenced in a Tabletop Simulator Arabian Nights save."""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import io
import json
import random
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

STEAM_UGC_BASE = "https://steamusercontent-a.akamaihd.net/ugc/"
PGLIST_ENTRY_RE = re.compile(r"\[(\d+)\]\s*=\s*\"([^\"]+)\"")

FORMAT_EXT = {
    "PNG": ".png",
    "JPEG": ".jpg",
    "JPG": ".jpg",
    "WEBP": ".webp",
}


def find_default_tts_json(data_dir: Path) -> Path:
    """Locate the first TTS save JSON inside data_dir (skipping manifest/report files)."""
    ignored = {"parse_report.json", "manifest.json"}
    candidates = sorted(
        p for p in data_dir.glob("*.json") if p.name.lower() not in ignored
    )
    if not candidates:
        raise FileNotFoundError(
            f"No TTS save JSON found in {data_dir}. Place your TTS save JSON there or pass --tts-json."
        )
    return candidates[0]


def extract_pglist_from_tts_json(save_path: Path) -> dict[int, str]:
    """Extract paragraph ID -> Steam UGC URL mapping from ObjectStates[*].LuaScript."""
    raw = json.loads(save_path.read_text(encoding="utf-8"))
    object_states = raw.get("ObjectStates", [])
    if not isinstance(object_states, list):
        raise ValueError(f"Invalid TTS save JSON: expected ObjectStates list in {save_path}")

    mapping: dict[int, str] = {}
    for obj in object_states:
        if not isinstance(obj, dict):
            continue
        lua = obj.get("LuaScript")
        if not isinstance(lua, str) or "pglist" not in lua:
            continue
        for match in PGLIST_ENTRY_RE.finditer(lua):
            entry_id = int(match.group(1))
            slug = match.group(2).strip().strip("/")
            if slug:
                mapping[entry_id] = f"{STEAM_UGC_BASE}{slug}/"

    if not mapping:
        raise ValueError(f"No pglist entries found in ObjectStates[*].LuaScript of {save_path}")
    return dict(sorted(mapping.items()))


def _existing_entry_file(out_dir: Path, entry_id: int) -> Path | None:
    stem = f"entry_{entry_id:04d}"
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        candidate = out_dir / f"{stem}{ext}"
        if candidate.is_file():
            return candidate
    return None


def _download_single_entry(
    entry_id: int,
    url: str,
    out_dir: Path,
    timeout: float = 30.0,
) -> dict:
    headers = {"User-Agent": "book-of-tales-pipeline/0.1"}
    last_exc: Exception | None = None

    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw_bytes = resp.read()
            with Image.open(io.BytesIO(raw_bytes)) as img:
                fmt = (img.format or "PNG").upper()
                width, height = img.size
            ext = FORMAT_EXT.get(fmt, ".png")
            out_file = out_dir / f"entry_{entry_id:04d}{ext}"
            out_file.write_bytes(raw_bytes)
            return {
                "entryId": entry_id,
                "file": out_file.name,
                "url": url,
                "format": fmt,
                "width": width,
                "height": height,
                "bytes": len(raw_bytes),
            }
        except (urllib.error.URLError, urllib.error.HTTPError, OSError, ValueError) as exc:
            last_exc = exc
            if isinstance(exc, urllib.error.HTTPError) and exc.code in {403, 404, 410}:
                break
            if attempt < 3:
                time.sleep(1.5 * (2**attempt) + random.uniform(0.0, 0.5))

    raise RuntimeError(f"Failed to fetch entry {entry_id} ({url}): {last_exc}")


def fetch_tts_entries(
    tts_json: Path,
    out_dir: Path,
    start: int | None = None,
    end: int | None = None,
    ids: list[int] | None = None,
    workers: int = 8,
    force: bool = False,
) -> dict:
    """Download paragraph tile images from a TTS save JSON into out_dir."""
    out_dir.mkdir(parents=True, exist_ok=True)
    pglist = extract_pglist_from_tts_json(tts_json)

    if ids is not None:
        selected_ids = sorted(eid for eid in set(ids) if eid in pglist)
    else:
        selected_ids = [
            eid
            for eid in pglist.keys()
            if (start is None or eid >= start) and (end is None or eid <= end)
        ]

    manifest_path = out_dir / "manifest.json"
    existing_entries: dict[int, dict] = {}
    if manifest_path.is_file():
        try:
            old = json.loads(manifest_path.read_text(encoding="utf-8"))
            for item in old.get("entries", []):
                existing_entries[int(item["entryId"])] = item
        except (OSError, ValueError, KeyError):
            existing_entries = {}

    jobs: list[tuple[int, str]] = []
    skipped = 0
    for eid in selected_ids:
        existing_file = _existing_entry_file(out_dir, eid)
        if existing_file is not None and not force:
            if eid not in existing_entries:
                with Image.open(existing_file) as img:
                    width, height = img.size
                    fmt = (img.format or "PNG").upper()
                existing_entries[eid] = {
                    "entryId": eid,
                    "file": existing_file.name,
                    "url": pglist[eid],
                    "format": fmt,
                    "width": width,
                    "height": height,
                    "bytes": existing_file.stat().st_size,
                }
            skipped += 1
            continue
        jobs.append((eid, pglist[eid]))

    downloaded = 0
    failed: list[dict] = []
    effective_workers = max(1, min(workers, 16))

    if jobs:
        with ThreadPoolExecutor(max_workers=effective_workers) as pool:
            future_map = {
                pool.submit(_download_single_entry, eid, url, out_dir): eid
                for eid, url in jobs
            }
            for fut in as_completed(future_map):
                eid = future_map[fut]
                try:
                    meta = fut.result()
                    existing_entries[eid] = meta
                    downloaded += 1
                    print(
                        f"[fetch] entry {eid:04d} ({downloaded + len(failed)}/{len(jobs)})",
                        flush=True,
                    )
                except Exception as exc:
                    failed.append({"entryId": eid, "error": str(exc)})
                    print(f"[fetch] FAILED entry {eid:04d}: {exc}", flush=True)

    ordered_entries = [existing_entries[k] for k in sorted(existing_entries.keys())]
    manifest = {
        "ttsFile": tts_json.name,
        "totalAvailable": len(pglist),
        "downloadedEntries": len(ordered_entries),
        "entries": ordered_entries,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    return {
        "totalAvailable": len(pglist),
        "selected": len(selected_ids),
        "downloaded": downloaded,
        "skipped": skipped,
        "failedCount": len(failed),
        "failed": sorted(failed, key=lambda item: item["entryId"]),
        "manifestPath": str(manifest_path),
    }


def _parse_ids_arg(raw: str | None) -> list[int] | None:
    if not raw:
        return None
    result: list[int] = []
    for part in raw.split(","):
        cleaned = part.strip()
        if cleaned:
            result.append(int(cleaned))
    return result


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Fetch Arabian Nights paragraph tile images from a TTS save JSON."
    )
    parser.add_argument(
        "--tts-json",
        type=Path,
        default=None,
        help="Path to TTS save JSON (defaults to first *.json in data/scheherazade/).",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("data/scheherazade/entries"),
        help="Output directory for downloaded entry tile images.",
    )
    parser.add_argument("--start", type=int, default=None, help="Minimum paragraph ID.")
    parser.add_argument("--end", type=int, default=None, help="Maximum paragraph ID.")
    parser.add_argument(
        "--ids",
        type=str,
        default=None,
        help="Comma-separated list of explicit paragraph IDs to fetch.",
    )
    parser.add_argument("--workers", type=int, default=8, help="Concurrent downloads.")
    parser.add_argument("--force", action="store_true", help="Re-download existing files.")
    args = parser.parse_args()

    tts_json = args.tts_json or find_default_tts_json(Path("data/scheherazade"))
    summary = fetch_tts_entries(
        tts_json=tts_json,
        out_dir=args.out_dir,
        start=args.start,
        end=args.end,
        ids=_parse_ids_arg(args.ids),
        workers=args.workers,
        force=args.force,
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
