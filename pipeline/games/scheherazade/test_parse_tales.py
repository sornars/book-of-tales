import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.core.extract_pages import extract_pages

from pipeline.games.scheherazade.fetch_tts import (
    STEAM_UGC_BASE,
    extract_pglist_from_tts_json,
)
from pipeline.games.scheherazade.ocr_tts import split_batch_transcript
from pipeline.games.scheherazade.parse_tales import (
    parse_directory,
    parse_pages_to_dataset,
)


class ScheherazadeParseTalesTests(unittest.TestCase):
    def test_stitches_two_column_pages_and_sets_arabian_game_id(self) -> None:
        pages = [
            {
                "pdfPage": 2,
                "bookPage": 1,
                "text": "\n".join(
                    [
                        "1",
                        "=== ENTRY 1 ===",
                        "Lanterns sway above the copper bazaar.",
                        "",
                        "Join the spice merchant's caravan at dusk. Go to 2.",
                        "",
                        "=== ENTRY 2 ===",
                        "Camels kneel along the stone quay.",
                        "1",
                    ]
                ),
            },
            {
                "pdfPage": 3,
                "bookPage": 2,
                "text": "\n".join(
                    [
                        "2",
                        "A wheel cracks on the canal bridge. Roll one die to learn how fortune turns.",
                        "~~~",
                        "1-2: You haul crates from the mud. See 3. [S1 / W-1]",
                        "",
                        "3-4: You brace the cart cleanly. Go to 42. [D1 / S1]",
                        "",
                        "5-6: You find a gilded astrolabe.",
                        "[D1 / S1 / W+1]",
                    ]
                ),
            },
        ]

        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(dataset["meta"]["gameId"], "arabian")
        self.assertEqual(dataset["meta"]["entryCount"], 2)
        self.assertEqual(report["warningCount"], 0)
        self.assertEqual(report["missingInSequenceCount"], 0)

        e1 = dataset["entries"]["1"]
        self.assertEqual(e1["page"], 1)
        self.assertEqual(len(e1["choices"]), 1)
        self.assertEqual(e1["choices"][0]["targetId"], "2")

        e2 = dataset["entries"]["2"]
        self.assertEqual(len(e2["outcomes"]), 3)
        self.assertEqual(e2["outcomes"][0]["badge"], "1–2")
        self.assertEqual(e2["outcomes"][0]["rewards"], ["S1", "W-1"])
        self.assertEqual(e2["outcomes"][0]["crossReferences"], ["3"])
        self.assertEqual(e2["outcomes"][2]["badge"], "5–6")
        self.assertEqual(e2["outcomes"][2]["rewards"], ["D1", "S1", "W+1"])
        self.assertEqual(report["unresolvedReferences"]["2"], ["3", "42"])

    def test_parses_destiny_die_skill_master_otherwise_and_direct_rewards(self) -> None:
        pages = [
            {
                "pdfPage": 4,
                "bookPage": 3,
                "text": "\n".join(
                    [
                        "=== ENTRY 3 ===",
                        "If you are Pursued, resolve the Destiny Die roll below; otherwise, watch the rooftops.",
                        "",
                        "Cast the Destiny Die to see whose path crosses yours.",
                        "~~~",
                        "Minus (-): A watchman spots your cloak. See 42. [S1 / W-1 / Pursued]",
                        "",
                        "Blank (0): You slip past the patrol. Read paragraph 118. [D1 | S1]",
                        "",
                        "Plus (+): An astrologer blesses your road. [D2 / S1 / Blessed]",
                        "",
                        "=== ENTRY 42 ===",
                        "An automaton bird rests before the Vizier.",
                        "",
                        "Magic (Master): It sings an ancient ballad. Go to 118. [D2 / S2 / W+1]",
                        "",
                        "Skill Storytelling: You weave a witty fable. Turn immediately to 118. [D1 / S1]",
                        "",
                        "Otherwise: The chamberlain bows politely. [S1]",
                        "",
                        "=== ENTRY 118 ===",
                        "An artisan polishes a seven-spouted lamp. [D1 / S2 / W+2 / Magic]",
                    ]
                ),
            }
        ]

        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        self.assertEqual(report["unresolvedReferenceCount"], 0)

        e3 = dataset["entries"]["3"]
        self.assertTrue(e3["condition"].startswith("If you are Pursued"))
        self.assertIn("Destiny Die", e3["skillPrompt"])
        self.assertEqual([o["badge"] for o in e3["outcomes"]], ["−", "0", "+"])
        self.assertEqual(e3["outcomes"][1]["rewards"], ["D1", "S1"])

        e42 = dataset["entries"]["42"]
        self.assertEqual(len(e42["outcomes"]), 3)
        self.assertEqual(e42["outcomes"][0]["skill"], "Magic")
        self.assertEqual(e42["outcomes"][0]["badge"], "Master")
        self.assertEqual(e42["outcomes"][1]["skill"], "Storytelling")
        self.assertEqual(e42["outcomes"][1]["badge"], "Skill")
        self.assertEqual(e42["outcomes"][2]["label"], "Otherwise")

        e118 = dataset["entries"]["118"]
        self.assertEqual(e118["rewards"], ["D1", "S2", "W+2", "Magic"])

    def test_extracts_pglist_from_tts_json_and_splits_batch_transcripts(self) -> None:
        synthetic_save = {
            "SaveName": "Synthetic Test Tool",
            "ObjectStates": [
                {
                    "GUID": "abc123",
                    "LuaScript": (
                        "pglist = {\n"
                        '[174]="111/AAA",\n'
                        '[2600]="222/BBB",\n'
                        "}\n"
                    ),
                }
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            save_path = Path(tmp) / "save.json"
            save_path.write_text(json.dumps(synthetic_save), encoding="utf-8")
            mapping = extract_pglist_from_tts_json(save_path)

        self.assertEqual(
            mapping,
            {
                174: f"{STEAM_UGC_BASE}111/AAA/",
                2600: f"{STEAM_UGC_BASE}222/BBB/",
            },
        )

        raw_transcript = "\n".join(
            [
                "```text",
                "=== ENTRY 174 ===",
                "A lantern flickers in the bazaar. See 2600.",
                "=== ENTRY 9999 ===",
                "Unexpected ID should be ignored.",
                "=== ENTRY 2600 ===",
                "You reach the final gate. [D1 / S2]",
                "```",
            ]
        )
        split = split_batch_transcript(raw_transcript, [174, 175, 2600])
        self.assertEqual(set(split.keys()), {174, 2600})
        self.assertIn("See 2600.", split[174])
        self.assertIn("[D1 / S2]", split[2600])

    def test_parse_directory_reads_per_entry_ocr_json_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ocr_dir = root / "ocr"
            ocr_dir.mkdir()
            (ocr_dir / "entry_0174.json").write_text(
                json.dumps(
                    {
                        "entryId": "174",
                        "bookPage": 0,
                        "text": "You enter the garden gate. Go to 2600.",
                    }
                ),
                encoding="utf-8",
            )
            (ocr_dir / "entry_2600.json").write_text(
                json.dumps(
                    {
                        "entryId": "2600",
                        "bookPage": 0,
                        "text": "The chronicle concludes beneath the stars. [D3 / S2]",
                    }
                ),
                encoding="utf-8",
            )
            out_tales = root / "tales.json"
            out_report = root / "parse_report.json"

            report = parse_directory(ocr_dir, out_tales, out_report)
            dataset = json.loads(out_tales.read_text(encoding="utf-8"))

        self.assertEqual(dataset["meta"]["gameId"], "arabian")
        self.assertEqual(report["entryCount"], 2)
        self.assertEqual(report["numericRange"], [174, 2600])
        self.assertEqual(report["unresolvedReferenceCount"], 0)
        self.assertEqual(dataset["entries"]["174"]["page"], 0)
        self.assertEqual(dataset["entries"]["2600"]["rewards"], ["D3", "S2"])

    def test_parse_directory_auto_attaches_adjacent_matrices_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ocr_dir = root / "ocr"
            ocr_dir.mkdir()
            (ocr_dir / "entry_0174.json").write_text(
                json.dumps(
                    {
                        "entryId": "174",
                        "bookPage": 0,
                        "text": "You arrive at the city gates. Go to 2600.",
                    }
                ),
                encoding="utf-8",
            )
            (ocr_dir / "entry_2600.json").write_text(
                json.dumps(
                    {
                        "entryId": "2600",
                        "bookPage": 0,
                        "text": "You rest by the fountain. [S1]",
                    }
                ),
                encoding="utf-8",
            )
            out_tales = root / "tales.json"
            out_report = root / "parse_report.json"
            (root / "matrices.json").write_text(
                json.dumps(
                    {
                        "encounterTables": {
                            "1": {
                                "id": "1",
                                "kind": "encounter",
                                "rows": [{"roll": 1, "label": "Merchant", "matrix": "A"}],
                            }
                        },
                        "reactionMatrices": {
                            "A": {
                                "id": "A",
                                "actions": ["Talk"],
                                "rows": [{"label": "Merchant", "cells": [2600]}],
                            }
                        },
                    }
                ),
                encoding="utf-8",
            )

            report = parse_directory(ocr_dir, out_tales, out_report)
            dataset = json.loads(out_tales.read_text(encoding="utf-8"))

        self.assertEqual(report["encounterTableCount"], 1)
        self.assertEqual(report["reactionMatrixCount"], 1)
        self.assertIn("extras", dataset)
        self.assertIn("1", dataset["extras"]["encounterTables"])
        self.assertIn("A", dataset["extras"]["reactionMatrices"])

    def test_parse_directory_auto_merges_adjacent_solo_tales_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ocr_dir = root / "ocr"
            ocr_dir.mkdir()
            (ocr_dir / "entry_0174.json").write_text(
                json.dumps(
                    {
                        "entryId": "174",
                        "bookPage": 0,
                        "text": "You arrive at the city gates.",
                    }
                ),
                encoding="utf-8",
            )
            (root / "matrices.json").write_text(
                json.dumps(
                    {
                        "encounterTables": {
                            "1": {"id": "1", "kind": "encounter", "rows": [{"roll": 1, "label": "Merchant", "matrix": "A"}]}
                        },
                        "reactionMatrices": {
                            "A": {"id": "A", "actions": ["Talk"], "rows": [{"label": "Merchant", "cells": [174]}]}
                        },
                    }
                ),
                encoding="utf-8",
            )
            (root / "solo_tales.json").write_text(
                json.dumps(
                    {
                        "entries": {
                            "SQ100": {
                                "id": "SQ100",
                                "title": "Solo Start",
                                "page": 4,
                                "paragraphs": ["Begin quest."],
                                "choices": [],
                                "outcomes": [],
                            }
                        },
                        "extras": {
                            "soloQuests": [
                                {
                                    "number": 1,
                                    "title": "Sample Solo",
                                    "startPage": 4,
                                    "startEntryId": "SQ100",
                                    "deathEntryId": "SQ199",
                                    "milestones": [],
                                }
                            ]
                        },
                    }
                ),
                encoding="utf-8",
            )
            out_tales = root / "tales.json"
            out_report = root / "parse_report.json"

            report = parse_directory(ocr_dir, out_tales, out_report)
            dataset = json.loads(out_tales.read_text(encoding="utf-8"))

        self.assertEqual(report["entryCount"], 2)
        self.assertEqual(report["soloEntryCount"], 1)
        self.assertEqual(report["soloQuestCount"], 1)
        self.assertEqual(dataset["meta"]["entryCount"], 2)
        self.assertIn("174", dataset["entries"])
        self.assertIn("SQ100", dataset["entries"])
        self.assertEqual(len(dataset["extras"]["soloQuests"]), 1)

    def test_parse_directory_attaches_anniversary40_without_polluting_base(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ocr_dir = root / "ocr"
            ocr_dir.mkdir()
            (ocr_dir / "entry_0174.json").write_text(
                json.dumps(
                    {
                        "entryId": "174",
                        "bookPage": 0,
                        "text": "You arrive at the city gates.",
                    }
                ),
                encoding="utf-8",
            )
            (root / "matrices.json").write_text(
                json.dumps(
                    {
                        "encounterTables": {
                            "1": {"id": "1", "kind": "encounter", "rows": [{"roll": 1, "label": "Merchant", "matrix": "B"}]}
                        },
                        "reactionMatrices": {
                            "B": {"id": "B", "actions": ["Attack"], "rows": [{"label": "Doomed", "cells": [999]}]}
                        },
                    }
                ),
                encoding="utf-8",
            )
            (root / "anniversary40.json").write_text(
                json.dumps(
                    {
                        "entries": {
                            "1300": {
                                "id": "1300",
                                "page": 4,
                                "paragraphs": ["New anniversary entry."],
                                "choices": [],
                                "outcomes": [],
                            }
                        },
                        "encounterTables": {
                            "89": {"id": "89", "kind": "adjective", "matrix": "P", "rows": [{"roll": 1, "label": "Cunning", "matrix": "P"}]}
                        },
                        "reactionMatrices": {
                            "P": {"id": "P", "actions": ["Rob"], "rows": [{"label": "Cunning", "cells": [1300]}]}
                        },
                        "matrixOverrides": {
                            "B": [{"row": "Doomed", "action": "Attack", "paragraph": 1300}]
                        },
                        "rules": {"title": "New Rules", "sections": []},
                    }
                ),
                encoding="utf-8",
            )
            out_tales = root / "tales.json"
            out_report = root / "parse_report.json"
            report = parse_directory(ocr_dir, out_tales, out_report)
            dataset = json.loads(out_tales.read_text(encoding="utf-8"))

        self.assertEqual(report["entryCount"], 1)
        self.assertEqual(report["anniversary40EntryCount"], 1)
        self.assertEqual(report["anniversary40TableCount"], 1)
        self.assertEqual(report["anniversary40MatrixCount"], 1)
        self.assertNotIn("1300", dataset["entries"])
        self.assertNotIn("89", dataset["extras"]["encounterTables"])
        self.assertNotIn("P", dataset["extras"]["reactionMatrices"])
        self.assertEqual(dataset["extras"]["reactionMatrices"]["B"]["rows"][0]["cells"][0], 999)
        self.assertIn("anniversary40", dataset["extras"])
        self.assertIn("1300", dataset["extras"]["anniversary40"]["entries"])

    def test_parses_zman_2009_uppercase_outcomes_mandatory_and_rewards(self) -> None:
        pages = [
            {
                "pdfPage": 28,
                "bookPage": 28,
                "text": "\n".join(
                    [
                        "=== ENTRY 280 ===",
                        "You meet a traveler beside the caravanserai gate.",
                        "",
                        "NO SKILL: He nods politely and moves along. [S1]",
                        "",
                        "STORYTELLING: Your tale delights the crowd around the brazier. [D1/S2/W+1 (Max: Respectable)/Respected]",
                        "",
                        "BEGUILING, STEALTH AND STEALING: You spot the loose purse strings at once. [D1/W+1 [Max: Rich]]",
                        "",
                        "PIETY (mandatory): You share bread and water with the stranger. [D2/Blessed]",
                        "",
                        "DETERMINED (mandatory), ENDURING HARDSHIP: You push onward past the salt marsh. [S1/Fated]",
                    ]
                ),
            }
        ]
        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        outcomes = dataset["entries"]["280"]["outcomes"]
        self.assertEqual(len(outcomes), 5)

        self.assertEqual(outcomes[0]["label"], "No Skill")
        self.assertNotIn("skill", outcomes[0])
        self.assertNotIn("badge", outcomes[0])
        self.assertEqual(outcomes[0]["rewards"], ["S1"])

        self.assertEqual(outcomes[1]["label"], "Storytelling")
        self.assertEqual(outcomes[1]["skill"], "Storytelling")
        self.assertEqual(
            outcomes[1]["rewards"], ["D1", "S2", "W+1 (Max: Respectable)", "Respected"]
        )

        self.assertEqual(outcomes[2]["label"], "Beguiling, Stealth and Stealing")
        self.assertEqual(outcomes[2]["rewards"], ["D1", "W+1 (Max: Rich)"])

        self.assertEqual(outcomes[3]["label"], "Piety (mandatory)")
        self.assertEqual(outcomes[3]["skill"], "Piety (mandatory)")
        self.assertEqual(outcomes[3]["badge"], "Mandatory")

        self.assertEqual(outcomes[4]["label"], "Determined (mandatory), Enduring Hardship")
        self.assertEqual(outcomes[4]["badge"], "Mandatory")

    def test_parses_top_level_2d6_roll_brackets(self) -> None:
        pages = [
            {
                "pdfPage": 20,
                "bookPage": 20,
                "text": "\n".join(
                    [
                        "=== ENTRY 290 ===",
                        "The astronomer offers to chart your voyage across the gulf.",
                        "",
                        "Roll two dice, adding one each for Seamanship and Wisdom:",
                        "",
                        "* 2–7: A sudden squall drives your skiff onto a sandbar. [S1/W-1 (Min: Poor)]",
                        "",
                        "* 8+: Favorable winds carry you swiftly into port. [D1/S1/W+1 (Max: Rich)]",
                    ]
                ),
            }
        ]
        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        entry = dataset["entries"]["290"]
        self.assertIn("Roll two dice", entry["skillPrompt"])
        self.assertEqual(len(entry["outcomes"]), 2)
        self.assertEqual(entry["outcomes"][0]["label"], "Roll 2d6")
        self.assertEqual(entry["outcomes"][0]["badge"], "2–7")
        self.assertEqual(entry["outcomes"][0]["rewards"], ["S1", "W-1 (Min: Poor)"])
        self.assertEqual(entry["outcomes"][1]["label"], "Roll 2d6")
        self.assertEqual(entry["outcomes"][1]["badge"], "8+")

    def test_keeps_nested_2d6_and_conditional_branches_inside_parent_outcome(self) -> None:
        pages = [
            {
                "pdfPage": 24,
                "bookPage": 24,
                "text": "\n".join(
                    [
                        "=== ENTRY 291 ===",
                        "A veiled official examines your seal in silence.",
                        "",
                        "NO SKILL: He frowns and summons the clerk.",
                        "Roll two dice, adding one each for Wisdom and Courtly Graces:",
                        "* 2-7: You are detained until dusk. [S1/Scorned]",
                        "* 8+: He accepts your papers without comment. [D1/S1]",
                        "",
                        "SEDUCTION, APPEARANCE:",
                        "If you are not Married: The official invites you to a rooftop supper. [D2/S1/Beloved]",
                        "If you are Married: Your decorous bearing earns high praise. [D2/S1/Respected]",
                    ]
                ),
            }
        ]
        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        outcomes = dataset["entries"]["291"]["outcomes"]
        self.assertEqual(len(outcomes), 2)
        self.assertEqual(outcomes[0]["label"], "No Skill")
        self.assertEqual(len(outcomes[0]["body"]), 4)
        self.assertEqual(outcomes[0]["rewards"], [])
        self.assertIn("[S1/Scorned]", outcomes[0]["body"][2])
        self.assertEqual(outcomes[1]["label"], "Seduction, Appearance")
        self.assertEqual(len(outcomes[1]["body"]), 2)
        self.assertEqual(outcomes[1]["rewards"], [])
        self.assertIn("[D2/S1/Beloved]", outcomes[1]["body"][0])
        self.assertIn("[D2/S1/Respected]", outcomes[1]["body"][1])

    def test_parses_places_of_power_charts_pipe_and_whitespace(self) -> None:
        pages = [
            {
                "pdfPage": 16,
                "bookPage": 16,
                "text": "\n".join(
                    [
                        "=== ENTRY 174 ===",
                        "OBSERVATORY OF STARS",
                        "",
                        "Brass astrolabes ring a quiet dome on the cliffside.",
                        "",
                        "You may (Choose one and then roll the Destiny Die using the chart below):",
                        "",
                        "choice 1: Inspect the celestial globe.",
                        "choice 2: Question the keeper at the gate.",
                        "choice 3: Study the mosaic inscription.",
                        "",
                        "DIE ROLL | Choice 1 | Choice 2 | Choice 3",
                        "- | 1271 | 1274 | 1277",
                        "Blank | 1272 | 1275 | 1278",
                        "+ | 1273 | 1276 | 1279",
                        "",
                        "=== ENTRY 175 ===",
                        "SUNKEN PAVILION",
                        "",
                        "Clear springs bubble beneath carved marble arches.",
                        "",
                        "choice 1: Drink from the basin.",
                        "choice 2: Dive into the pool.",
                        "choice 3: Circle the colonnade.",
                        "choice",
                        "DIE ROLL 1 2 3",
                        "- 1280 1283 1286",
                        "Blank 1281 1284 1287",
                        "+ 1282 1285 1288",
                    ]
                ),
            }
        ]
        dataset, report = parse_pages_to_dataset(pages)
        self.assertEqual(report["warningCount"], 0)
        for eid, expected_refs in (
            ("174", ["1271", "1272", "1273", "1274", "1275", "1276", "1277", "1278", "1279"]),
            ("175", ["1280", "1281", "1282", "1283", "1284", "1285", "1286", "1287", "1288"]),
        ):
            entry = dataset["entries"][eid]
            self.assertEqual(len(entry["outcomes"]), 3)
            self.assertEqual([o["label"] for o in entry["outcomes"]], ["Choice 1", "Choice 2", "Choice 3"])
            self.assertTrue(all(o["badge"] == "Destiny Die" for o in entry["outcomes"]))
            self.assertEqual(entry["outcomes"][0]["body"], [
                f"Minus (−): Go to {expected_refs[0]}",
                f"Blank (0): Go to {expected_refs[1]}",
                f"Plus (+): Go to {expected_refs[2]}",
            ])
            self.assertEqual(report["unresolvedReferences"][eid], expected_refs)

    def test_extract_pages_respects_book_page_offset_zero(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            img_path = root / "sample.jpg"
            Image.new("RGB", (64, 64), color=(240, 235, 220)).save(img_path, format="JPEG")

            img_pdf_reader = Image.open(img_path)
            img_pdf_reader.close()

            # Build a 2-page PDF embedding our tiny image on each page via Pillow PDF save
            pdf_path = root / "synthetic.pdf"
            p1 = Image.new("RGB", (64, 64), color=(240, 235, 220))
            p2 = Image.new("RGB", (64, 64), color=(230, 225, 210))
            p1.save(pdf_path, format="PDF", save_all=True, append_images=[p2])

            out_dir = root / "pages"
            summary = extract_pages(
                pdf_path=pdf_path,
                out_dir=out_dir,
                start=1,
                end=2,
                book_page_offset=0,
            )
            self.assertEqual(summary["extracted"], 2)
            manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual([p["bookPage"] for p in manifest["pages"]], [1, 2])


if __name__ == "__main__":
    unittest.main()
