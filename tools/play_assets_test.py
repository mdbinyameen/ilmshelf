"""Smoke test for the exact staging/verification used to make the Play AAB."""
from pathlib import Path
import tempfile
import json
import unittest
from unittest.mock import patch
from zipfile import ZipFile
import play_assets as delivery
import research_packets as research


class PlayAssetsTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.android = Path(self.temporary.name)
        assets = self.android / "app/src/main/assets"
        self.source = {
            "capacitor.config.json": b"config",
            "public/index.html": b"app",
            "public/quran/verses.json": b"digital",
            "public/quran/en/1028.png": b"english image",
            "public/quran/ur/1048.webp": b"urdu image",
            "public/books/catalog.json": b"catalogue",
            "public/books/urdu.bin": b"book",
            "public/books/title/page.jpg": b"scan",
            "public/hadith/catalog.json": b"hadith",
            "public/tafsir/catalog.json": b"tafsir",
            "public/hybrid/index.json": b"index",
        }
        for path, body in self.source.items():
            file = assets / path
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(body)
        self.research = assets / "public/research"
        self.research.mkdir()
        daily, _ = research.write_packets(self.research, [
            ["Fatwa", "Fixture", "A synthetic test entry", "Body", "", "https://example.org"]
        ])
        research.pack(self.research, "daily.bin", [[], daily])
        research.pack(self.research, "source-policy.bin", research.SCHEMA)
        self.aab = self.android / "app-release.aab"

    def archive(self, bad=False):
        delivery.stage(self.android)
        base = self.android / "app/build/nibras-play/base-assets"
        with ZipFile(self.aab, "w") as zip_file:
            for name in ("base", *delivery.PACKS):
                path = base if name == "base" else self.android / "assetpacks" / name / "src/main/assets"
                for asset in path.rglob("*"):
                    if asset.is_file():
                        archive_path = f"{name}/assets/{asset.relative_to(path).as_posix()}"
                        zip_file.write(asset, archive_path)
            if bad:
                zip_file.writestr("base/assets/public/hybrid/old-index.bin", b"duplicate payload")

    def test_keeps_local_core_and_all_pack_bytes(self):
        self.archive()
        with ZipFile(self.aab) as archive:
            self.assertEqual(archive.read("base/assets/public/quran/verses.json"), b"digital")
            self.assertEqual(archive.read("quran_pages/assets/quran/ur/1048.webp"), b"urdu image")
            self.assertEqual(archive.read("book_library/assets/books/title/page.jpg"), b"scan")
            self.assertEqual(archive.read("hybrid_search/assets/hybrid/index.json"), b"index")
            sizes = json.loads(archive.read("base/assets/play-library-sizes.json"))
            self.assertEqual(sizes["book_library"], len(b"book") + len(b"scan"))
            self.assertIn("base/assets/public/research/source-policy.bin", archive.namelist())
        delivery.verify(self.aab, self.android)

    def test_rejects_duplicate_payload_or_size_regression(self):
        self.archive(bad=True)
        with self.assertRaisesRegex(ValueError, "unexpected"):
            delivery.verify(self.aab, self.android)
        self.archive()
        with patch.object(delivery, "BUDGET", 1), self.assertRaisesRegex(ValueError, "budget"):
            delivery.verify(self.aab, self.android)

    def test_rejects_excluded_research_with_a_current_policy_marker(self):
        research.pack(self.research, "0.bin", [
            ["Fatwa", "IslamQA.info", "Fixture", "Synthetic answer", "", "https://islamqa.info/en"]
        ])
        with self.assertRaisesRegex(ValueError, "Excluded provider"):
            delivery.stage(self.android)

    def test_clears_stale_staging(self):
        self.archive()
        old = self.android / "assetpacks/quran_pages/src/main/assets/old.bin"
        old.write_bytes(b"old")
        self.archive()
        self.assertFalse(old.exists())


if __name__ == "__main__":
    unittest.main()
