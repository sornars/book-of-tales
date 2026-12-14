"""Tales of the Arabian Nights (Z-Man 2009) pipeline profile."""

from __future__ import annotations

import re
from pathlib import Path

from pipeline.core.profile import GamePipelineProfile
from pipeline.games.scheherazade.parse_tales import parse_directory

SCHEHERAZADE_GEMINI_PROMPT = """Transcribe this scanned 2-column page from the Book of Tales (Tales of the Arabian Nights, Z-Man Games 2009 edition) verbatim in strict reading order: Column 1 (left, top-to-bottom), then Column 2 (right, top-to-bottom).

Rules:
1. Ignore the circular page number in the bottom corner, the spiral binding, decorative borders, and the top "Tales of the Arabian Nights" logo/illustrations.
2. STRICT ENTRY BANNER RULE: Output `=== ENTRY <N> ===` ONLY when a solid black horizontal banner box containing a white number (174 through 2600) starts a new numbered paragraph at that exact position on the page. NEVER invent, guess, or increment a paragraph number where no black banner box exists.
3. COLUMN & PAGE CONTINUATIONS: If Column 1 starts mid-entry from the previous page, or Column 2 continues an entry from Column 1, continue transcribing directly without inserting any `=== ENTRY ... ===` line.
4. PLACES OF POWER (174-182): Preserve the ALL-CAPS place title on its own line, followed by narrative paragraphs, `choice 1: ...` / `choice 2: ...` / `choice 3: ...`, and transcribe the 3x3 `DIE ROLL` x `Choice` table as four pipe-separated lines:
DIE ROLL | Choice 1 | Choice 2 | Choice 3
- | <id1> | <id2> | <id3>
Blank | <id1> | <id2> | <id3>
+ | <id1> | <id2> | <id3>
5. OUTCOME HEADERS: Preserve ALL-CAPS outcome headers verbatim at the start of their paragraph, including comma-separated skills, statuses, treasures, and `(mandatory)` tags, e.g. `NO SKILL:`, `STORYTELLING:`, `BEGUILING, STEALTH AND STEALING:`, `PIETY (mandatory):`, `BRASS TRUMPET (mandatory):`, `DETERMINED (mandatory), ENDURING HARDSHIP:`.
6. SUB-HEADERS & 2D6 ROLLS: Preserve italicized conditional sub-headers (`If you are ...:`, `If the other is male:`, `Otherwise:`), 2d6 roll prompts (`Roll two dice, adding one each for ...:`), and diamond-bullet roll brackets (`* 2-7: ...`, `* 8+: ...`), keeping each outcome or branch as its own paragraph.
7. Preserve paragraphs separated by a blank line. Join hyphenated line-break words and mid-sentence line wraps cleanly so each paragraph is a single line of text.
8. PLAIN TEXT ONLY: Do not use markdown formatting (`**bold**`, `_italic_`, `# headings`, or code fences). Keep cross-references verbatim.
9. REWARD BRACKETS: Keep each trailing reward summary intact on a single line at the end of its paragraph without splitting brackets across lines, e.g. `[D1/S2/W+1 (Max: Respectable)/Respected]` or `[S1/W-2 (Min: Poor)/Wounded]`. Note that the book's stylized font makes inner parentheses look slightly square — transcribe inner parentheticals like `(Max: Rich)`, `(Min: Poor)`, `(1 use)`, `(1 turn)`, `(THIEF)`, `(if appropriate)`, `(PRINCE)` using standard parentheses `(...)` inside the outer `[...]`.
10. Do not summarize, paraphrase, or skip any text. Output plain text only."""

PROFILE = GamePipelineProfile(
    game_id="arabian",
    gemini_prompt=SCHEHERAZADE_GEMINI_PROMPT,
    entry_banner_re=re.compile(r"\b([1-9]\d{0,3})\b"),
    num_columns=2,
    default_data_dir=Path("data/scheherazade"),
    default_out_tales=Path("apps/scheherazade/public/tales.json"),
    parse_directory=parse_directory,
    book_page_offset=0,
    default_start_page=16,
)
