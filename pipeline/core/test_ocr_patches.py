import json
import tempfile
import unittest
from pathlib import Path

from pipeline.core.ocr_patches import apply_ocr_patches, load_ocr_patches


class OcrPatchesTests(unittest.TestCase):
    def test_applies_patches_without_mutating_inputs_and_is_idempotent(self) -> None:
        original_pages = [
            {
                "pdfPage": 12,
                "columns": [
                    "You meet 4 traveler at the gate.",
                    "NO SKILL: Safe travels.",
                ],
                "text": "You meet 4 traveler at the gate.\n\nNO SKILL: Safe travels.",
            }
        ]
        patches = {
            "12": [
                {
                    "old": "meet 4 traveler",
                    "new": "meet a traveler",
                    "note": "synthetic OCR digit fix",
                }
            ]
        }

        patched_pages, summary = apply_ocr_patches(original_pages, patches)
        self.assertEqual(summary["applied"], 1)
        self.assertEqual(summary["alreadyApplied"], 0)
        self.assertEqual(summary["unmatched"], 0)
        self.assertEqual(summary["warnings"], [])
        self.assertIn("meet a traveler", patched_pages[0]["columns"][0])
        self.assertIn("meet a traveler", patched_pages[0]["text"])
        # Input stays untouched
        self.assertIn("meet 4 traveler", original_pages[0]["columns"][0])

        # Second pass reports alreadyApplied rather than failing
        reparsed, second_summary = apply_ocr_patches(patched_pages, patches)
        self.assertEqual(second_summary["applied"], 0)
        self.assertEqual(second_summary["alreadyApplied"], 1)
        self.assertEqual(second_summary["unmatched"], 0)
        self.assertEqual(reparsed[0]["columns"], patched_pages[0]["columns"])

    def test_idempotent_when_old_and_new_are_substrings(self) -> None:
        pages = [
            {
                "pdfPage": 3,
                "columns": [
                    'He whispers, "Go forward.',
                    'You reply, "No, "stay here."',
                ],
            }
        ]
        patches = {
            "3": [
                {"old": '"Go forward.', "new": '"Go forward."'},
                {"old": '"No, "stay here."', "new": '"No, stay here."'},
            ]
        }

        once, first_summary = apply_ocr_patches(pages, patches)
        self.assertEqual(first_summary["applied"], 2)
        self.assertEqual(once[0]["columns"][0], 'He whispers, "Go forward."')
        self.assertEqual(once[0]["columns"][1], 'You reply, "No, stay here."')

        twice, second_summary = apply_ocr_patches(once, patches)
        self.assertEqual(second_summary["applied"], 0)
        self.assertEqual(second_summary["alreadyApplied"], 2)
        self.assertEqual(twice[0]["columns"], once[0]["columns"])

    def test_reports_unmatched_rules_and_missing_pages(self) -> None:
        pages = [
            {
                "pdfPage": 5,
                "columns": ["Completely unrelated line."],
                "text": "Completely unrelated line.",
            }
        ]
        patches = {
            "5": [{"old": "nonexistent text", "new": "fixed text", "note": "missing snippet"}],
            "99": [{"old": "anything", "new": "something"}],
        }

        _, summary = apply_ocr_patches(pages, patches)
        self.assertEqual(summary["applied"], 0)
        self.assertEqual(summary["alreadyApplied"], 0)
        self.assertEqual(summary["unmatched"], 2)
        self.assertEqual(len(summary["warnings"]), 2)

    def test_loads_patches_json_file(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "ocr_patches.json"
            path.write_text(
                json.dumps({"pages": {"7": [{"old": "a", "new": "b"}]}}),
                encoding="utf-8",
            )
            loaded = load_ocr_patches(path)
            self.assertEqual(loaded, {"7": [{"old": "a", "new": "b"}]})


if __name__ == "__main__":
    unittest.main()
