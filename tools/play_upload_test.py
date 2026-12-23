import contextlib
import io
import tempfile
import unittest
from pathlib import Path

import play_upload


class PlayUploadTest(unittest.TestCase):
    def test_dry_run_validates_track_and_bundle_without_network(self):
        with tempfile.TemporaryDirectory() as directory:
            bundle = Path(directory) / "app.aab"
            bundle.write_bytes(b"test")
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                play_upload.upload("app.nur.daily", bundle, 48, "beta", Path(directory) / "missing.json", True)
            self.assertIn("versionCode 48 track beta", output.getvalue())

    def test_rejects_unknown_track(self):
        with self.assertRaisesRegex(RuntimeError, "Unsupported Play track"):
            play_upload.upload("app.nur.daily", Path("missing.aab"), 48, "canary", Path("missing.json"), True)


if __name__ == "__main__":
    unittest.main()
