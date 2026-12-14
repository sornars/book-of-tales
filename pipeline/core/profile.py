"""Shared dataclass defining a game-specific OCR & parsing pipeline profile."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Callable


@dataclass(frozen=True)
class GamePipelineProfile:
    game_id: str
    gemini_prompt: str
    entry_banner_re: re.Pattern[str]
    num_columns: int
    default_data_dir: Path
    default_out_tales: Path
    parse_directory: Callable[[Path, Path, Path], dict]
    book_page_offset: int = -1
    default_start_page: int = 2
