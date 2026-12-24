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

    def test_unreviewed_app_falls_back_to_a_draft_release(self):
        sent = []

        def fake(url, token, method="GET", body=None, content_type=None):
            sent.append((url, body))
            if url.endswith(":commit") and b"completed" in sent[-2][1]:
                raise RuntimeError("Google Play API 400: Only releases with status draft may be created on draft app.")
            return {}

        original, play_upload.request = play_upload.request, fake
        try:
            self.assertEqual(play_upload.publish("root", "1", "track", "t", "internal", "55"), "draft")
        finally:
            play_upload.request = original


if __name__ == "__main__":
    unittest.main()
