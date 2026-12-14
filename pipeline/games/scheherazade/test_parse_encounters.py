import json
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.games.scheherazade.parse_encounters import parse_encounter_lines
from pipeline.games.scheherazade.parse_tales import parse_directory


class ParseEncountersTests(unittest.TestCase):
    def test_parses_encounter_and_adjective_tables_in_numeric_order(self) -> None:
        lines: list[str] = [
            "10 (Matrix B)",
            *[f"{roll} SyntheticAdj{roll}" for roll in range(1, 13)],
            "2",
            *[f"{roll} Synthetic Encounter {roll} (A)" for roll in range(1, 13)],
            "1",
            *[f"{roll} Desert Caravan {roll} (C)" for roll in range(1, 13)],
        ]

        tables, warnings = parse_encounter_lines(lines)
        self.assertEqual(warnings, [])
        self.assertEqual(list(tables.keys()), ["1", "2", "10"])

        self.assertEqual(tables["1"]["kind"], "encounter")
        self.assertEqual(len(tables["1"]["rows"]), 12)
        self.assertEqual(
            tables["1"]["rows"][0],
            {"roll": 1, "label": "Desert Caravan 1", "matrix": "C"},
        )

        self.assertEqual(tables["10"]["kind"], "adjective")
        self.assertEqual(tables["10"]["matrix"], "B")
        self.assertEqual(len(tables["10"]["rows"]), 12)
        self.assertEqual(
            tables["10"]["rows"][11],
            {"roll": 12, "label": "SyntheticAdj12", "matrix": "B"},
        )

    def test_warns_on_missing_rolls_or_malformed_rows(self) -> None:
        lines = [
            "7",
            "1 Valid Encounter (D)",
            "Malformed line without matrix",
            "3 Another Encounter (E)",
        ]
        tables, warnings = parse_encounter_lines(lines)
        self.assertIn("7", tables)
        self.assertEqual(len(tables["7"]["rows"]), 2)
        self.assertEqual(len(warnings), 2)
        self.assertTrue(any("malformed encounter row" in w for w in warnings))
        self.assertTrue(any("expected rolls 1..12" in w for w in warnings))

    def test_parse_directory_attaches_matrices_json_to_extras(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ocr_dir = root / "ocr"
            ocr_dir.mkdir()
            (ocr_dir / "page_016.json").write_text(
                json.dumps(
                    {
                        "pdfPage": 16,
                        "bookPage": 16,
                        "text": "=== ENTRY 174 ===\nA brazier glows beside the arch. [D1]",
                    }
                ),
                encoding="utf-8",
            )
            matrices_path = root / "matrices.json"
            matrices_path.write_text(
                json.dumps(
                    {
                        "meta": {"gameId": "arabian"},
                        "encounterTables": {
                            "1": {
                                "id": "1",
                                "kind": "encounter",
                                "rows": [{"roll": 1, "label": "Wandering Sage", "matrix": "A"}],
                            }
                        },
                        "reactionMatrices": {},
                    }
                ),
                encoding="utf-8",
            )
            out_tales = root / "tales.json"
            out_report = root / "parse_report.json"

            report = parse_directory(
                ocr_dir=ocr_dir,
                out_tales=out_tales,
                out_report=out_report,
                matrices_json=matrices_path,
            )
            dataset = json.loads(out_tales.read_text(encoding="utf-8"))

        self.assertEqual(report["encounterTableCount"], 1)
        self.assertEqual(report["reactionMatrixCount"], 0)
        self.assertIn("extras", dataset)
        self.assertEqual(
            dataset["extras"]["encounterTables"]["1"]["rows"][0]["matrix"],
            "A",
        )


if __name__ == "__main__":
    unittest.main()
