import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from parse_tales import parse_pages_to_dataset


class ParseTalesTests(unittest.TestCase):
    def test_stitches_entry_across_pages_and_parses_choices(self) -> None:
        pages = [
            {
                "pdfPage": 2,
                "bookPage": 1,
                "text": "\n".join(
                    [
                        "=== ENTRY 1000 ===",
                        "Arthur stands at the head of the hall.",
                        "",
                        "You may ride to the bridge (1001).",
                        "",
                        "* You may court the mysterious envoy (1003).",
                        "",
                        "=== ENTRY 1001 ===",
                        "At the edge of the forest, a mist rises.",
                    ]
                ),
            },
            {
                "pdfPage": 3,
                "bookPage": 2,
                "text": "\n".join(
                    [
                        "A rider emerges from the fog and waves.",
                        "",
                        "You may follow the rider (1000).",
                    ]
                ),
            },
        ]

        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(dataset["meta"]["gameId"], "arthurian")
        self.assertEqual(dataset["meta"]["entryCount"], 2)
        self.assertEqual(report["missingInSequenceCount"], 0)

        entry_1000 = dataset["entries"]["1000"]
        self.assertEqual(entry_1000["page"], 1)
        self.assertEqual(len(entry_1000["choices"]), 2)
        self.assertFalse(entry_1000["choices"][0]["requiresCondition"])
        self.assertEqual(entry_1000["choices"][0]["targetId"], "1001")
        self.assertTrue(entry_1000["choices"][1]["requiresCondition"])
        self.assertEqual(entry_1000["choices"][1]["targetId"], "1003")

        entry_1001 = dataset["entries"]["1001"]
        self.assertEqual(entry_1001["page"], 1)
        self.assertEqual(len(entry_1001["paragraphs"]), 2)
        self.assertEqual(entry_1001["choices"][0]["targetId"], "1000")

    def test_parses_story_token_condition_and_skill_outcomes(self) -> None:
        pages = [
            {
                "pdfPage": 11,
                "bookPage": 10,
                "text": "\n".join(
                    [
                        "=== ENTRY 1035 ===",
                        'If you have Story Token #29, discard the "Blessed" Feature Card. Otherwise, continue reading below.',
                        "",
                        "A knight blocks the narrow pass.",
                        "",
                        "You may use Sword & Shield to fight him, or you may use Honor to parley.",
                        "~~~",
                        "Sword & Shield (5): You disarm your opponent cleanly. [Gain 3 Destiny | 1 Martial Skill of your choice]",
                        "",
                        "Sword & Shield (Failure): You stumble back in defeat. [Gain Sword & Shield]",
                        "",
                        "Honor (3 + Location #): He lowers his blade and points toward the hollow (1236). [Gain Destiny = 1 + Location # | 1 Treasure]",
                    ]
                ),
            }
        ]

        dataset, report = parse_pages_to_dataset(pages)
        entry = dataset["entries"]["1035"]
        self.assertTrue(entry["condition"].startswith("If you have Story Token #29"))
        self.assertEqual(entry["paragraphs"], ["A knight blocks the narrow pass."])
        self.assertIn("Sword & Shield", entry["skillPrompt"])
        self.assertEqual(len(entry["outcomes"]), 3)

        first = entry["outcomes"][0]
        self.assertEqual(first["skill"], "Sword & Shield")
        self.assertEqual(first["difficulty"], "5")
        self.assertFalse(first["isFailure"])
        self.assertEqual(first["rewards"], ["Gain 3 Destiny", "1 Martial Skill of your choice"])

        second = entry["outcomes"][1]
        self.assertTrue(second["isFailure"])
        self.assertIsNone(second["difficulty"])

        third = entry["outcomes"][2]
        self.assertEqual(third["difficulty"], "3 + Location #")
        self.assertEqual(third["crossReferences"], ["1236"])
        self.assertEqual(report["unresolvedReferences"]["1035"], ["1236"])

    def test_parses_inline_decisions_and_epilogue(self) -> None:
        pages = [
            {
                "pdfPage": 51,
                "bookPage": 50,
                "text": "\n".join(
                    [
                        "=== ENTRY 1236 ===",
                        "You must judge the riddle before nightfall.",
                        "",
                        'You may decide "from dawn until dusk" or "from dusk until dawn". Afterwards, read the appropriate section below.',
                        "~~~",
                        "From dawn until dusk: You rule in open daylight. [Gain 1 Destiny | 1 Rank of Renown]",
                        "",
                        "From dusk until dawn: You choose quiet counsel. [Gain 1 Destiny | 1 Rank of Romance]",
                    ]
                ),
            },
            {
                "pdfPage": 385,
                "bookPage": 384,
                "text": "\n".join(
                    [
                        "=== ENTRY Epilogue ===",
                        "Winter falls upon Camelot.",
                        "~~~",
                        "Divinity: Tales of the sacred quest endure. [Every Knight with 6 Ranks of Divinity scores 3 Destiny]",
                    ]
                ),
            },
        ]

        dataset, report = parse_pages_to_dataset(pages)
        self.assertTrue(report["hasEpilogue"])
        self.assertEqual(len(dataset["entries"]["1236"]["outcomes"]), 2)
        self.assertEqual(dataset["entries"]["1236"]["outcomes"][0]["label"], "From dawn until dusk")
        self.assertEqual(dataset["entries"]["epilogue"]["title"], "Epilogue")
        self.assertEqual(dataset["entries"]["epilogue"]["outcomes"][0]["label"], "Divinity")

    def test_parses_skill_outcomes_without_divider_and_normalizes_whitespace(self) -> None:
        pages = [
            {
                "pdfPage": 11,
                "bookPage": 10,
                "text": "\n".join(
                    [
                        "10",
                        "=== ENTRY 1035 ===",
                        "You approach the knight on the bridge.",
                        "",
                        "• You may inspect his banner (1000).",
                        "",
                        "You may use Sword & Shield to fight him, or you may use Honor to convince him.",
                        "",
                        "Sword & Shield ( 5 ): You disarm him swiftly. [Gain 3 Destiny]",
                        "",
                        "Honor (  3 + Location # ): He stands down. [Gain 1 Treasure]",
                        "10",
                    ]
                ),
            }
        ]

        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        entry = dataset["entries"]["1035"]
        self.assertEqual(entry["paragraphs"], ["You approach the knight on the bridge."])
        self.assertEqual(len(entry["choices"]), 1)
        self.assertTrue(entry["choices"][0]["requiresCondition"])
        self.assertEqual(entry["choices"][0]["targetId"], "1000")
        self.assertIn("Sword & Shield", entry["skillPrompt"])
        self.assertEqual(len(entry["outcomes"]), 2)
        self.assertEqual(entry["outcomes"][0]["difficulty"], "5")
        self.assertEqual(entry["outcomes"][0]["label"], "Sword & Shield (5)")
        self.assertEqual(entry["outcomes"][1]["difficulty"], "3 + Location #")
        self.assertEqual(entry["outcomes"][1]["label"], "Honor (3 + Location #)")
        self.assertEqual(entry["outcomes"][1]["rewards"], ["Gain 1 Treasure"])

    def test_splits_choices_without_blank_lines_and_cleans_circle_noise(self) -> None:
        pages = [
            {
                "pdfPage": 2,
                "bookPage": 1,
                "text": "\n".join(
                    [
                        "=== ENTRY 1001 ===",
                        "He begs your assistance in the forest.",
                        "You may assist the king in his quest",
                        "(2134).",
                        "You may ask about his history (1874).",
                        "You may challenge him to a fight (2555),",
                        "=== ENTRY 1006 ===",
                        "You may use Endure Hardship or Honor.",
                        "Endure Hardship ( 4 _ + Location #): You endure the pain. [Gain 1 Destiny]",
                        "Honor (2 | + Location #); You comfort him. [Gain Honor]",
                    ]
                ),
            }
        ]

        dataset, _ = parse_pages_to_dataset(pages)
        e1001 = dataset["entries"]["1001"]
        self.assertEqual(len(e1001["paragraphs"]), 1)
        self.assertEqual(
            [c["targetId"] for c in e1001["choices"]],
            ["2134", "1874", "2555"],
        )

        e1006 = dataset["entries"]["1006"]
        self.assertEqual(len(e1006["outcomes"]), 2)
        self.assertEqual(e1006["outcomes"][0]["difficulty"], "4 + Location #")
        self.assertEqual(e1006["outcomes"][1]["difficulty"], "2 + Location #")

    def test_parses_victory_outcomes_direct_rewards_and_multiline_brackets(self) -> None:
        pages = [
            {
                "pdfPage": 3,
                "bookPage": 2,
                "text": "\n".join(
                    [
                        "=== ENTRY 1009 ===",
                        "Mounted Victory: You spur your horse across the moat. [Gain Destiny = Location # | Mounted]",
                        "",
                        "Sword & Shield Victory: You raise your shield in time.",
                        "[Gain Destiny = Location # | Sword & Shield]",
                        "",
                        "=== ENTRY 1011 ===",
                        "A blessing settles over your banner as you kneel at the shrine. [Gain 1 Spiritual Skill of your choice | Become Blessed]",
                    ]
                ),
            }
        ]

        dataset, _ = parse_pages_to_dataset(pages)
        e1009 = dataset["entries"]["1009"]
        self.assertEqual(len(e1009["outcomes"]), 2)
        self.assertEqual(e1009["outcomes"][0]["label"], "Mounted Victory")
        self.assertEqual(e1009["outcomes"][0]["skill"], "Mounted")
        self.assertEqual(e1009["outcomes"][0]["rewards"], ["Gain Destiny = Location #", "Mounted"])
        self.assertEqual(e1009["outcomes"][1]["label"], "Sword & Shield Victory")
        self.assertEqual(e1009["outcomes"][1]["rewards"], ["Gain Destiny = Location #", "Sword & Shield"])

        e1011 = dataset["entries"]["1011"]
        self.assertEqual(e1011["paragraphs"], ["A blessing settles over your banner as you kneel at the shrine."])
        self.assertEqual(e1011["rewards"], ["Gain 1 Spiritual Skill of your choice", "Become Blessed"])

    def test_extracts_turn_to_cross_references_in_rewards(self) -> None:
        pages = [
            {
                "pdfPage": 6,
                "bookPage": 5,
                "text": "\n".join(
                    [
                        "=== ENTRY 1021 ===",
                        "You console the knight.",
                        "~~~",
                        "Wisdom (Failure): He draws his blade. [Gain Wisdom | Turn immediately to 1673]",
                    ]
                ),
            }
        ]

        dataset, report = parse_pages_to_dataset(pages)
        outcome = dataset["entries"]["1021"]["outcomes"][0]
        self.assertEqual(outcome["rewards"], ["Gain Wisdom", "Turn immediately to 1673"])
        self.assertEqual(outcome["crossReferences"], ["1673"])
        self.assertEqual(report["unresolvedReferences"]["1021"], ["1673"])

    def test_handles_multiple_dividers_and_trailing_choices(self) -> None:
        pages = [
            {
                "pdfPage": 48,
                "bookPage": 47,
                "text": "\n".join(
                    [
                        "=== ENTRY 1230 ===",
                        "You must catch the rider.",
                        "~~~",
                        "Mounted (4): You intercept him. [Gain 1 Destiny]",
                        "~~~",
                        "Agree to the terms: You accept the oath. [Gain 1 Honor]",
                        "~~~",
                        "You may ride to the castle (1000).",
                    ]
                ),
            }
        ]

        dataset, _ = parse_pages_to_dataset(pages)
        e1230 = dataset["entries"]["1230"]
        self.assertEqual(len(e1230["outcomes"]), 2)
        self.assertEqual(e1230["outcomes"][0]["rewards"], ["Gain 1 Destiny"])
        self.assertEqual(e1230["outcomes"][1]["label"], "Agree to the terms")
        self.assertEqual(e1230["outcomes"][1]["rewards"], ["Gain 1 Honor"])
        self.assertEqual([c["targetId"] for c in e1230["choices"]], ["1000"])


if __name__ == "__main__":
    unittest.main()
