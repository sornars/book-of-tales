import json
import tempfile
import unittest
from pathlib import Path

from pipeline.core.ocr_patches import apply_ocr_patches
from pipeline.games.scheherazade.parse_solo import (
    parse_milestones_index,
    parse_solo_directory,
    parse_solo_entry_lines,
    parse_solo_pages_to_dataset,
)


class ParseSoloTests(unittest.TestCase):
    def test_parses_milestones_index(self) -> None:
        sample = """Milestones

First Quest’s Trial 4
Milestone 1 . . . . . . . . . SQ101
Milestone 2 . . . . . . . . . SQ105

Second Quest 12
Milestone 1: SQ201

Symbols
Legend text ignored.
"""
        quests = parse_milestones_index(sample)
        self.assertEqual(len(quests), 2)
        self.assertEqual(quests[0]["number"], 1)
        self.assertEqual(quests[0]["title"], "First Quest's Trial")
        self.assertEqual(quests[0]["startPage"], 4)
        self.assertEqual(
            quests[0]["milestones"],
            [{"number": 1, "entryId": "SQ101"}, {"number": 2, "entryId": "SQ105"}],
        )
        self.assertEqual(quests[1]["milestones"], [{"number": 1, "entryId": "SQ201"}])

    def test_apply_ocr_patches_with_book_page_key_is_idempotent(self) -> None:
        pages = [{"bookPage": 51, "text": "You can:\n\n1. Go north go to paragraph SQ102"}]
        patches = {
            "51": [
                {
                    "note": "restore banner",
                    "old": "You can:\n\n1. Go north",
                    "new": "=== ENTRY SQ101 ===\n\nYou can:\n\n1. Go north",
                }
            ]
        }
        first_pages, first_summary = apply_ocr_patches(pages, patches, page_key_field="bookPage")
        self.assertEqual(first_summary["applied"], 1)
        self.assertEqual(first_summary["unmatched"], 0)
        self.assertIn("=== ENTRY SQ101 ===", first_pages[0]["text"])

        second_pages, second_summary = apply_ocr_patches(first_pages, patches, page_key_field="bookPage")
        self.assertEqual(second_summary["applied"], 0)
        self.assertEqual(second_summary["alreadyApplied"], 1)
        self.assertEqual(second_pages[0]["text"], first_pages[0]["text"])

    def test_stitches_cross_page_split_reward_brackets(self) -> None:
        pages = [
            {
                "bookPage": 3,
                "text": "Milestones\n\nTest Quest 4\nMilestone 1 . . . . SQ101",
            },
            {
                "bookPage": 4,
                "text": (
                    "=== ENTRY SQ100 ===\n\nIntro Title\n\n"
                    "You start the test journey. [Milestone 1: Town]\n\n"
                    "=== ENTRY SQ101 ===\n\nMilestone 1: Town\n\n"
                    "NO SKILL: You find a clue. [S1/W+1 (Max: Rich)/\n"
                ),
            },
            {
                "bookPage": 5,
                "text": (
                    "Milestone 2: Harbor/Q+2 ]\n\n"
                    "=== ENTRY SQ199 ===\n\nDeath\n\nYour journey ends."
                ),
            },
        ]
        dataset, report = parse_solo_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        self.assertEqual(report["unbalancedBracketCount"], 0)
        rewards = dataset["entries"]["SQ101"]["outcomes"][0]["rewards"]
        self.assertEqual(rewards, ["S1", "W+1 (Max: Rich)", "Milestone 2: Harbor", "Q+2"])
        self.assertEqual(dataset["extras"]["soloQuests"][0]["milestones"][0]["title"], "Milestone 1: Town")
        self.assertEqual(dataset["extras"]["soloQuests"][0]["startEntryId"], "SQ100")
        self.assertEqual(dataset["extras"]["soloQuests"][0]["deathEntryId"], "SQ199")

    def test_parses_one_line_two_line_choices_and_endings(self) -> None:
        entry = parse_solo_entry_lines(
            "SQ101",
            4,
            [
                "Milestone 1: Bazaar",
                "",
                "A merchant offers two paths.",
                "",
                "You can:",
                "",
                "1. Follow the caravan go to paragraph SQ102",
                "",
                "2. Inspect the warehouse",
                "go to paragraph SQ103",
            ],
        )
        self.assertEqual(entry["title"], "Milestone 1: Bazaar")
        self.assertEqual(len(entry["choices"]), 2)
        self.assertEqual(entry["choices"][0]["targetId"], "SQ102")
        self.assertEqual(entry["choices"][0]["text"], "Follow the caravan")
        self.assertEqual(entry["choices"][1]["targetId"], "SQ103")
        self.assertEqual(entry["choices"][1]["text"], "Inspect the warehouse")
        self.assertFalse(entry["choices"][0]["requiresCondition"])

        endings = parse_solo_entry_lines(
            "SQ104",
            8,
            [
                "Endings",
                "",
                "If your Quest score is 4 or less, go to paragraph SQ105",
                "",
                "If your Quest score is 5 or more, go to paragraph SQ106",
            ],
        )
        self.assertEqual(endings["title"], "Endings")
        self.assertEqual(len(endings["choices"]), 2)
        self.assertTrue(endings["choices"][0]["requiresCondition"])
        self.assertEqual(endings["choices"][0]["targetId"], "SQ105")
        self.assertEqual(endings["choices"][0]["text"], "If your Quest score is 4 or less")
        self.assertEqual(endings["choices"][1]["targetId"], "SQ106")
        self.assertEqual(endings["choices"][1]["text"], "If your Quest score is 5 or more")

        special = parse_solo_entry_lines(
            "SQ1104",
            106,
            [
                "You can:",
                "",
                "1. Return later. When you enter this space again, go to SQ1104",
                "",
                "2. If you have the MAGIC KEY, unlock the gate go to paragraph SQ1105",
            ],
        )
        self.assertEqual(
            special["choices"][0]["text"],
            "Return later. When you enter this space again, go to SQ1104",
        )
        self.assertTrue(special["choices"][1]["requiresCondition"])
        self.assertEqual(
            special["choices"][1]["text"],
            "If you have the MAGIC KEY, unlock the gate",
        )

    def test_parses_double_colon_and_all_mandatory_outcomes(self) -> None:
        entry = parse_solo_entry_lines(
            "SQ102",
            5,
            [
                "A guard blocks the archway.",
                "NO SKILL: You turn back. [D-1/Go to paragraph SQ103]",
                "ACCOMPANIED: GUIDE (mandatory): Your guide whispers a password. [Q+1/Go to paragraph SQ104]",
                "WEALTH: RICH OR GREATER: You bribe the guard. [W-1 (Min: Respectable)/Q+2]",
                "WOUNDED, CURSED (All mandatory): You collapse. [Death: go to paragraph SQ199]",
            ],
        )
        self.assertEqual(len(entry["outcomes"]), 4)
        self.assertEqual(entry["outcomes"][0]["label"], "No Skill")
        self.assertEqual(entry["outcomes"][0]["rewards"], ["D-1", "Go to paragraph SQ103"])
        self.assertEqual(entry["outcomes"][0]["crossReferences"], ["SQ103"])

        self.assertEqual(entry["outcomes"][1]["label"], "Accompanied: Guide (mandatory)")
        self.assertEqual(entry["outcomes"][1]["badge"], "Mandatory")

        self.assertEqual(entry["outcomes"][2]["label"], "Wealth: Rich or Greater")
        self.assertEqual(entry["outcomes"][2]["rewards"], ["W-1 (Min: Respectable)", "Q+2"])

        self.assertEqual(entry["outcomes"][3]["label"], "Wounded, Cursed (all mandatory)")
        self.assertEqual(entry["outcomes"][3]["badge"], "Mandatory")
        self.assertEqual(entry["outcomes"][3]["crossReferences"], ["SQ199"])

    def test_parses_ending_prefixes_standalone_and_with_sub_outcomes(self) -> None:
        standalone = parse_solo_entry_lines(
            "SQ105",
            8,
            [
                "MILDLY SUCCESSFUL: You return home safely. [W+1 (Max: Rich)]",
            ],
        )
        self.assertEqual(standalone["title"], "Mildly Successful")
        self.assertEqual(standalone["paragraphs"], ["You return home safely."])
        self.assertEqual(standalone["rewards"], ["W+1 (Max: Rich)"])
        self.assertEqual(standalone["outcomes"], [])

        branched = parse_solo_entry_lines(
            "SQ106",
            8,
            [
                "SUCCESSFUL: The court celebrates your return.",
                "NO SKILL: You retire quietly.",
                "ALLY FREED (mandatory): Your friend joins your household.",
            ],
        )
        self.assertEqual(branched["title"], "Successful")
        self.assertEqual(branched["paragraphs"], ["The court celebrates your return."])
        self.assertEqual(len(branched["outcomes"]), 2)
        self.assertEqual(branched["outcomes"][1]["badge"], "Mandatory")

    def test_parse_solo_directory_applies_page_overrides_and_reports_unresolved(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ocr_dir = root / "solo_ocr"
            ocr_dir.mkdir()
            (ocr_dir / "IMG_1.json").write_text(
                json.dumps({"bookPage": 3, "text": "Milestones\n\nAlpha 4\nMilestone 1 . . SQ100"}),
                encoding="utf-8",
            )
            (ocr_dir / "IMG_2.json").write_text(
                json.dumps(
                    {
                        "bookPage": 99,
                        "text": "=== ENTRY SQ100 ===\n\nMilestone 1: Start\n\nGo to paragraph SQ198.",
                    }
                ),
                encoding="utf-8",
            )
            patches_file = root / "solo_ocr_patches.json"
            patches_file.write_text(
                json.dumps({"pageOverrides": {"IMG_2": 4}, "pages": {}}),
                encoding="utf-8",
            )
            out_tales = root / "solo_tales.json"
            out_report = root / "solo_parse_report.json"

            report = parse_solo_directory(
                ocr_dir=ocr_dir,
                out_tales=out_tales,
                out_report=out_report,
                patches_file=patches_file,
            )
            self.assertEqual(report["entryCount"], 1)
            self.assertEqual(report["unresolvedReferenceCount"], 1)
            self.assertEqual(report["unresolvedReferences"], {"SQ100": ["SQ198"]})
            dataset = json.loads(out_tales.read_text(encoding="utf-8"))
            self.assertEqual(dataset["entries"]["SQ100"]["page"], 4)

    def test_resolves_split_endings_1_and_2(self) -> None:
        pages = [
            {
                "bookPage": 3,
                "text": "Milestones\n\nSplit Quest 4\nMilestone 1 . . . . SQ100",
            },
            {
                "bookPage": 4,
                "text": (
                    "=== ENTRY SQ100 ===\n\nMilestone 1: Start\n\nBegin here.\n\n"
                    "=== ENTRY SQ110 ===\n\nEndings 1\n\nBranch A.\n\n"
                    "=== ENTRY SQ111 ===\n\nEndings 2\n\nBranch B.\n\n"
                    "=== ENTRY SQ199 ===\n\nDeath\n\nDone."
                ),
            },
        ]
        dataset, report = parse_solo_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        quest = dataset["extras"]["soloQuests"][0]
        self.assertEqual(quest["endingsEntryIds"], ["SQ110", "SQ111"])
        self.assertEqual(quest["endingsEntryId"], "SQ110")


if __name__ == "__main__":
    unittest.main()
