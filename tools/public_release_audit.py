#!/usr/bin/env python3
"""Static release gates for permissions, data disclosures, and secret hygiene."""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent

def read(path):
    return (ROOT / path).read_text(encoding="utf-8")

def main():
    errors = []
    phone_manifest = read("android/app/src/main/AndroidManifest.xml")
    wear_manifest = read("android/wear/src/main/AndroidManifest.xml")
    privacy = read("public/privacy.html").lower()
    live_prayer = read("android/app/src/main/java/app/nur/daily/LivePrayer.java")
    sync = read("android/wear/src/main/java/app/nur/watch/Sync.java")
    for marker in ("ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"):
        if marker not in phone_manifest:
            errors.append(f"phone manifest lost {marker}")
    for marker in ("ACTIVITY_RECOGNITION", "FOREGROUND_SERVICE_HEALTH", "FOREGROUND_SERVICE_SPECIAL_USE"):
        if marker not in wear_manifest:
            errors.append(f"Wear manifest lost {marker}")
    # The merged manifest would otherwise carry the advertising ID and start Firebase before the reader has answered.
    for name in ("com.google.android.gms.permission.AD_ID", "com.google.firebase.provider.FirebaseInitProvider"):
        if not re.search(re.escape(name) + r'"[^>]*tools:node="remove"', phone_manifest):
            errors.append(f"phone manifest must remove {name}")
    if "BODY_SENSORS" in wear_manifest or "health connect" in wear_manifest.lower():
        errors.append("Wear manifest declares an unreviewed body-sensor/Health Connect permission")
    for marker in ("openstreetmap", "physical activity", "health services", "heart-rate", "google analytics"):
        if marker not in privacy:
            errors.append(f"privacy notice is missing the required disclosure: {marker}")
    if "MAX_CLOCK_SKEW_MS" not in live_prayer or "Ignored invalid live prayer update" not in live_prayer:
        errors.append("phone wearable listener lacks timestamp/range validation")
    if "MAX_PAYLOAD_BYTES" not in sync or "Ignored invalid or oversized watch sync payload" not in sync:
        errors.append("Wear sync listener lacks payload-size validation")
    tracked = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True).splitlines()
    patterns = (
        re.compile(r"-----BEGIN (?:RSA )?PRIVATE KEY-----"),
        re.compile(r"AIza[0-9A-Za-z_-]{30,}"),
        re.compile(r"gh[pousr]_[A-Za-z0-9]{30,}"),
    )
    for name in tracked:
        path = ROOT / name
        if not path.is_file() or path.stat().st_size > 2_000_000:
            continue
        text_value = path.read_text(encoding="utf-8", errors="ignore")
        if any(pattern.search(text_value) for pattern in patterns):
            errors.append(f"possible credential material in tracked file: {name}")
    if errors:
        for error in errors:
            print("ERROR:", error, file=sys.stderr)
        return 1
    print("Public release static audit passed.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
