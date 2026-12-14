import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.games.scheherazade.parse_matrices import (
    parse_matrices_pdf,
    parse_matrix_page_spans,
)
from pipeline.games.scheherazade.parse_tales import parse_directory


def _span(x: float, y: float, font: str, size: float, text: str) -> dict:
    return {"x": x, "y": y, "font": font, "size": size, "text": text}


class ParseMatricesTests(unittest.TestCase):
    def test_merges_multiline_headers_ignores_small_summary_fonts_and_parses_na(self) -> None:
        spans = [
            # Matrix A header and 2 rows
            _span(200.0, 800.0, "/Helvetica-Bold", 9.0, "Greet"),
            _span(260.0, 800.0, "/Helvetica-Bold", 9.0, "Ask for"),
            _span(258.0, 792.5, "/Helvetica-Bold", 9.0, "shelter"),
            _span(320.0, 800.0, "/Helvetica-Bold", 9.0, "Depart"),
            _span(12.0, 760.0, "/FZTXUM+Sultan", 40.0, "a"),
            _span(46.0, 775.0, "/Helvetica-Bold", 9.0, "Traveler"),
            _span(205.0, 775.0, "/Helvetica", 9.0, "201 202 N/A"),
            _span(46.0, 760.0, "/Helvetica-Bold", 9.0, "Sailor"),
            _span(205.0, 760.0, "/Helvetica", 9.0, "301 302 303"),
            # Summary card on page bottom in smaller/larger non-table fonts (must be ignored)
            _span(50.0, 220.0, "/FZTXUM+Sultan", 13.0, "A"),
            _span(220.0, 210.0, "/Helvetica-Bold", 10.0, "Greet"),
        ]

        matrices, warnings = parse_matrix_page_spans(spans)
        self.assertEqual(warnings, [])
        self.assertEqual(list(matrices.keys()), ["A"])
        self.assertEqual(matrices["A"]["actions"], ["Greet", "Ask for shelter", "Depart"])
        self.assertEqual(
            matrices["A"]["rows"],
            [
                {"label": "Traveler", "cells": [201, 202, None]},
                {"label": "Sailor", "cells": [301, 302, 303]},
            ],
        )

    def test_warns_on_mismatched_cell_counts(self) -> None:
        spans = [
            _span(200.0, 800.0, "/Helvetica-Bold", 9.0, "Wait"),
            _span(260.0, 800.0, "/Helvetica-Bold", 9.0, "Flee"),
            _span(12.0, 760.0, "/FZTXUM+Sultan", 40.0, "G"),
            _span(46.0, 775.0, "/Helvetica-Bold", 9.0, "Storm"),
            _span(205.0, 775.0, "/Helvetica", 9.0, "610"),
        ]
        matrices, warnings = parse_matrix_page_spans(spans)
        self.assertIn("G", matrices)
        self.assertEqual(len(warnings), 1)
        self.assertIn("expected 2 cells, got 1", warnings[0])

    def test_parse_matrices_pdf_preserves_encounter_tables_and_embeds_into_tales(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            pdf_path = root / "ReactionMatrices.pdf"
            pdf_path.write_bytes(b"%PDF-1.4 synthetic")
            matrices_json = root / "matrices.json"
            matrices_json.write_text(
                json.dumps(
                    {
                        "meta": {"gameId": "arabian", "tableCount": 1},
                        "encounterTables": {
                            "1": {"id": "1", "kind": "encounter", "rows": []}
                        },
                        "reactionMatrices": {},
                    }
                ),
                encoding="utf-8",
            )

            synthetic_spans = [
                _span(200.0, 800.0, "/Helvetica-Bold", 9.0, "Greet"),
                _span(260.0, 800.0, "/Helvetica-Bold", 9.0, "Hide"),
                _span(12.0, 760.0, "/FZTXUM+Sultan", 40.0, "B"),
                _span(46.0, 775.0, "/Helvetica-Bold", 9.0, "Merchant"),
                _span(205.0, 775.0, "/Helvetica", 9.0, "174 N/A"),
            ]

            class FakeReader:
                def __init__(self, _path: str) -> None:
                    self.pages = [object()]

            with (
                patch("pipeline.games.scheherazade.parse_matrices.PdfReader", FakeReader),
                patch(
                    "pipeline.games.scheherazade.parse_matrices.extract_page_spans",
                    return_value=synthetic_spans,
                ),
            ):
                report = parse_matrices_pdf(pdf_path=pdf_path, out_json=matrices_json)

            self.assertEqual(report["matrixCount"], 1)
            self.assertEqual(report["matrixIds"], ["B"])
            self.assertEqual(report["naCount"], 1)
            self.assertEqual(report["warningCount"], 0)

            ocr_dir = root / "ocr"
            ocr_dir.mkdir()
            (ocr_dir / "page_016.json").write_text(
                json.dumps(
                    {
                        "pdfPage": 16,
                        "bookPage": 16,
                        "text": "=== ENTRY 174 ===\nLanterns gleam at the harbor. [D1]",
                    }
                ),
                encoding="utf-8",
            )
            out_tales = root / "tales.json"
            out_report = root / "parse_report.json"
            tales_report = parse_directory(
                ocr_dir=ocr_dir,
                out_tales=out_tales,
                out_report=out_report,
                matrices_json=matrices_json,
            )
            dataset = json.loads(out_tales.read_text(encoding="utf-8"))

        self.assertEqual(tales_report["encounterTableCount"], 1)
        self.assertEqual(tales_report["reactionMatrixCount"], 1)
        self.assertIn("1", dataset["extras"]["encounterTables"])
        self.assertEqual(
            dataset["extras"]["reactionMatrices"]["B"]["rows"][0],
            {"label": "Merchant", "cells": [174, None]},
        )


if __name__ == "__main__":
    unittest.main()
