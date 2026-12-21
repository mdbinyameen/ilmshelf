"""Run with python3 tools/research_packets_test.py."""
import tempfile
import unittest
from pathlib import Path

from research_packets import migrate, pack, read, verify


class ResearchPacketsTest(unittest.TestCase):
    def test_migrate_filters_content_rebuilds_indexes_and_keeps_other_sources(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            uk = [
                "Fatwa", "British Fatwa Council · 1",
                "Is there any advice for visiting family during the holidays?",
                "Keep the family ties.", "2025-01-01", "https://www.britishfatwacouncil.org/one",
            ]
            removed = [
                "Fatwa", "IslamQA.info · 1", "Sacrificialquestion",
                "Sacrificialanswer", "Sacrificialdetail", "https://www.islamqa.info/en/answers/1",
            ]
            alternate = [
                "Fatwa", "Legacy alias", "Aliasquestion",
                "Aliasanswer", "", "https://islamqa.info/en/answers/2",
            ]
            arabic = ["Quran", "Quran · 1:1", "Al-Fatihah", "آية", "", ""]
            pack(root, "0.bin", [removed] * 62 + [alternate, uk])
            pack(root, "1.bin", [arabic])
            pack(root, "daily.bin", [{"1": "sample"}, [[0, removed[1], removed[2], removed[5]]]])
            pack(root, "directory.bin", [["different-source"]])
            pack(root, "eng-muslim.bin", {"1": "unchanged"})
            assert migrate(root) == 63
            verify(root)
            assert read(root, "0.bin") == [uk, arabic]
            assert not (root / "1.bin").exists()
            assert read(root, "headings.bin") == [[0, uk[2]]]
            assert read(root, "institutions.bin") == {"British Fatwa Council": [0, 0]}
            assert read(root, "bounds.bin") == {"Fatwa": [0, 0], "Quran": [1, 1]}
            assert read(root, "daily.bin") == [{"1": "sample"}, [[0, uk[1], uk[2], uk[5]]]]
            assert read(root, "directory.bin") == [["different-source"]]
            assert read(root, "eng-muslim.bin") == {"1": "unchanged"}
            keys = {key for bucket in range(128) for key in read(root, f"i{bucket}.bin")}
            assert "sacrificialanswer" not in keys and "aliasanswer" not in keys
            assert migrate(root) == 0
            pack(root, "0.bin", [removed, arabic])
            with self.assertRaisesRegex(ValueError, "Excluded provider"):
                verify(root)


if __name__ == "__main__":
    unittest.main()
