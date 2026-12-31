import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.games.scheherazade.parse_anniversary40 import parse_anniversary40_records


class ParseAnniversary40Tests(unittest.TestCase):
    def test_parses_rules_tables_matrices_overrides_and_paragraphs(self) -> None:
        records = [
            {
                "bookPage": 1,
                "kind": "rules",
                "text": "\n".join(
                    [
                        "Synthetic Edition Rules",
                        "",
                        "Updated charts and paragraphs for testing.",
                        "",
                        "Golden Rule: Have fun at the table.",
                        "",
                        "Rules",
                        "",
                        "Goal Scale: Victory targets adjust by player count.",
                        "",
                        "Players | Points",
                        "2 | 20",
                        "3 | 18",
                        "",
                        "Card Notes",
                        "",
                        "Substitute markers may be used.",
                        "",
                        "1",
                    ]
                ),
            },
            {
                "bookPage": 2,
                "kind": "tables",
                "text": "\n".join(
                    ["TABLE 89 (Matrix P)"]
                    + [f"{i} | Trait{((i - 1) % 2) + 1}" for i in range(1, 13)]
                ),
            },
            {
                "bookPage": 3,
                "kind": "matrices",
                "text": "\n".join(
                    [
                        "=== OVERRIDES ===",
                        "Matrix B | Doomed | Attack | 1300",
                        "",
                        "=== MATRIX P ===",
                        "Row | Rob | Aid",
                        "Trait1 | 2702 | 2702",
                    ]
                ),
            },
            {
                "bookPage": 4,
                "kind": "paragraphs",
                "text": "\n".join(
                    [
                        "=== ENTRY 1299 ===",
                        "You meet a traveler by the lantern gate.",
                        "",
                        "NO SKILL: The lantern flickers softly. [S1/W+1 (Max: Rich)]",
                        "",
                        "=== ENTRY 1300 ===",
                        "A quiet bell chimes at dawn.",
                        "",
                        "SEA SPACE, ISLAND SPACE (ALL mandatory): Winds fill the sail. [D1]",
                        "",
                        "=== ENTRY 1301 ===",
                        "You rest beside the harbor stone. [S1]",
                        "",
                        "=== ENTRY 2701 ===",
                        "Roll one die:",
                        "",
                        "• 1–2: [Go to paragraph 2702]",
                        "",
                        "• 3–6: [Go to paragraph 2703]",
                        "",
                        "=== ENTRY 2702 ===",
                        "A carved archway leads into cool shade. [D1/S1]",
                        "",
                        "=== ENTRY 2703 ===",
                        "Warm rain brushes the courtyard tiles. [S1]",
                    ]
                ),
            },
        ]

        bundle, report = parse_anniversary40_records(records, base_entry_ids={"174"})

        self.assertEqual(report["warningCount"], 0)
        self.assertEqual(report["unresolvedReferenceCount"], 0)
        self.assertEqual(report["missingMatrixTargetCount"], 0)
        self.assertEqual(report["entryCount"], 6)
        self.assertEqual(report["encounterTableCount"], 1)
        self.assertEqual(report["reactionMatrixCount"], 1)
        self.assertEqual(report["matrixOverrideCount"], 1)

        rules = bundle["rules"]
        self.assertEqual(rules["title"], "Synthetic Edition Rules")
        self.assertEqual(rules["goldenRule"], "Golden Rule: Have fun at the table.")
        self.assertEqual(len(rules["sections"]), 2)
        self.assertEqual(rules["sections"][0]["table"]["headers"], ["Players", "Points"])
        self.assertEqual(rules["sections"][0]["table"]["rows"], [["2", "20"], ["3", "18"]])

        t89 = bundle["encounterTables"]["89"]
        self.assertEqual(t89["kind"], "adjective")
        self.assertEqual(t89["matrix"], "P")
        self.assertEqual(len(t89["rows"]), 12)

        mat_p = bundle["reactionMatrices"]["P"]
        self.assertEqual(mat_p["actions"], ["Rob", "Aid"])
        self.assertEqual(mat_p["rows"][0]["cells"], [2702, 2702])
        self.assertEqual(
            bundle["matrixOverrides"]["B"],
            [{"row": "Doomed", "action": "Attack", "paragraph": 1300}],
        )

        e1300 = bundle["entries"]["1300"]
        self.assertEqual(e1300["outcomes"][0]["badge"], "Mandatory")
        self.assertEqual(
            e1300["outcomes"][0]["label"], "Sea Space, Island Space (all mandatory)"
        )

        e2701 = bundle["entries"]["2701"]
        self.assertEqual(len(e2701["outcomes"]), 2)
        self.assertEqual(e2701["outcomes"][0]["badge"], "1–2")
        self.assertEqual(e2701["outcomes"][0]["body"], ["Go to paragraph 2702"])
        self.assertEqual(e2701["outcomes"][0]["crossReferences"], ["2702"])
        self.assertEqual(e2701["outcomes"][0]["rewards"], [])


if __name__ == "__main__":
    unittest.main()
