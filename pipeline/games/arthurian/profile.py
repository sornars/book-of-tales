"""Arthurian Knights Book of Tales pipeline profile."""

from __future__ import annotations

import re
from pathlib import Path

from pipeline.core.ocr_runner import DEFAULT_ENTRY_BANNER_ID_RE, DEFAULT_GEMINI_PROMPT
from pipeline.core.profile import GamePipelineProfile
from pipeline.games.arthurian.parse_tales import parse_directory


PROFILE = GamePipelineProfile(
    game_id="arthurian",
    gemini_prompt=DEFAULT_GEMINI_PROMPT,
    entry_banner_re=DEFAULT_ENTRY_BANNER_ID_RE,
    num_columns=3,
    default_data_dir=Path("data/futureking"),
    default_out_tales=Path("apps/futureking/public/tales.json"),
    parse_directory=parse_directory,
)
