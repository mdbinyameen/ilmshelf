#!/usr/bin/env python3
"""Build, verify, commit, push, and publish an IlmShelf GitHub release."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
REPO = "mdbinyameen/ilmshelf"
ASSETS = ("IlmShelf-debug.apk", "IlmShelf-WearOS.apk", "IlmShelf-iOS-Simulator.zip", "IlmShelf-watchOS-Simulator.zip")


def run(*args, cwd=ROOT, capture=False):
    result = subprocess.run(args, cwd=cwd, check=True, text=True, capture_output=capture)
    return result.stdout.strip() if capture else None


def replace(path, old, new):
    file = ROOT / path
    body = file.read_text()
    if old not in body:
        raise RuntimeError(f"Expected {old!r} in {path}. Check the current version.")
    file.write_text(body.replace(old, new))


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(4 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def release():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", help="New version, for example 1.0.5")
    parser.add_argument("--notes-file", type=Path, required=True, help="Release notes to publish")
    args = parser.parse_args()
    if not re.fullmatch(r"\d+\.\d+\.\d+", args.version):
        parser.error("Version must look like 1.0.5")
    notes = args.notes_file.resolve()
    if not notes.is_file() or not notes.read_text().strip():
        parser.error("--notes-file must point to a nonempty file")
    if run("git", "status", "--porcelain", "--untracked-files=all", capture=True):
        raise RuntimeError("Commit or move pending files before preparing a release.")
    if run("git", "branch", "--show-current", capture=True) != "main":
        raise RuntimeError("Switch to main before releasing")
    if run("git", "remote", "get-url", "origin", capture=True) != f"https://github.com/{REPO}.git":
        raise RuntimeError("Unexpected origin URL")
    run("gh", "auth", "status")
    run("git", "fetch", "origin", "main", "--tags")
    if run("git", "rev-parse", "HEAD", capture=True) != run("git", "rev-parse", "origin/main", capture=True):
        raise RuntimeError("Local main differs from origin/main")
    tag = "v" + args.version
    existing = run("gh", "release", "list", "--repo", REPO, "--limit", "100", "--json", "tagName,isDraft", capture=True)
    if any(x["tagName"] == tag for x in json.loads(existing)) or run("git", "tag", "--list", tag, capture=True):
        raise RuntimeError(f"{tag} already exists. Resume or inspect that release manually.")
    old_version = re.search(r'versionName "([^"]+)"', (ROOT / "android/app/build.gradle").read_text()).group(1)
    old_code = int(re.search(r"versionCode (\d+)", (ROOT / "android/app/build.gradle").read_text()).group(1))
    wear_code = int(re.search(r"versionCode (\d+)", (ROOT / "android/wear/build.gradle").read_text()).group(1))
    next_phone = max(old_code, wear_code) + 1
    apple_code = int(re.search(r"CURRENT_PROJECT_VERSION = (\d+)", (ROOT / "ios/App/App.xcodeproj/project.pbxproj").read_text()).group(1))
    code = apple_code + 1
    env = os.environ.copy()
    env["JAVA_HOME"] = str(ROOT / ".tools/amazon-corretto-21.jdk/Contents/Home")
    env["ANDROID_HOME"] = str(ROOT / ".tools/sdk")
    env["PATH"] = str(Path(env["JAVA_HOME"]) / "bin") + os.pathsep + env["PATH"]
    os.environ.update(env)
    for program in ("gh", "npm", "npx", "xcodebuild", "codesign", "ditto", "swiftc"):
        run("which", program)
    for module in ("app", "wear"):
        path = f"android/{module}/build.gradle"
        replace(path, f'versionName "{old_version}"', f'versionName "{args.version}"')
        replace(path, f"versionCode {old_code if module == 'app' else wear_code}", f"versionCode {next_phone if module == 'app' else next_phone + 1}")
    replace("ios/App/App.xcodeproj/project.pbxproj", f"MARKETING_VERSION = {old_version};", f"MARKETING_VERSION = {args.version};")
    replace("ios/App/App.xcodeproj/project.pbxproj", f"CURRENT_PROJECT_VERSION = {apple_code};", f"CURRENT_PROJECT_VERSION = {code};")
    replace("watch/Info.plist", f"<string>{old_version}</string>", f"<string>{args.version}</string>")
    replace("watch/Info.plist", f"<string>{apple_code}</string>", f"<string>{code}</string>")
    replace("watch/Widget/Info.plist", f"<string>{old_version}</string>", f"<string>{args.version}</string>")
    replace("watch/Widget/Info.plist", f"<string>{apple_code}</string>", f"<string>{code}</string>")
    replace("watch/project.yml", f'CFBundleShortVersionString: "{old_version}"', f'CFBundleShortVersionString: "{args.version}"')
    replace("watch/project.yml", f'CFBundleVersion: "{apple_code}"', f'CFBundleVersion: "{code}"')
    output = ROOT / "builds" / tag
    output.mkdir(parents=True, exist_ok=True)
    run("npm", "test")
    run("npm", "run", "build")
    run("npx", "cap", "sync", "android")
    run("npx", "cap", "sync", "ios")
    run("node", "prayer-reliability-smoke.mjs")
    run("node", "quran-smoke.mjs")
    run("node", "layout-smoke.mjs")
    run("javac", "-d", str(output), *[str(p) for p in (ROOT / "android/wear/src/main/java/app/nur/watch").glob("*.java") if p.name in ("Pair.java", "Calibration.java", "MotionTrace.java", "TasbeehMotion.java", "TasbeehRules.java")], *map(str, (ROOT / "watch/tests").glob("*.java")))
    swift_replay = output / "watch-swift-replay"
    run("swiftc", "watch/Sources/Pair.swift", "watch/Sources/WatchPrayerSequence.swift",
        "watch/tests/main.swift", "-o", str(swift_replay))
    run(str(swift_replay))
    for test in ("Replay", "TasbeehReplay", "TasbeehRulesTest"):
        run("java", "-ea", "-cp", str(output), f"app.nur.watch.{test}")
    subprocess.run(["./gradlew", "--offline", ":app:assembleDebug", ":wear:assembleDebug", ":wear:lintDebug"], cwd=ROOT / "android", env=env, check=True)
    for module, name in (("app", ASSETS[0]), ("wear", ASSETS[1])):
        source = ROOT / f"android/{module}/build/outputs/apk/debug/{module}-debug.apk"
        (output / name).write_bytes(source.read_bytes())
    with ZipFile(output / ASSETS[0]) as phone_apk:
        entries = json.loads(phone_apk.read("assets/capacitor.plugins.json"))
    required_plugins = {
        "@capacitor/filesystem", "@capacitor/local-notifications", "@capacitor/preferences",
    }
    missing_plugins = required_plugins - {entry["pkg"] for entry in entries}
    if missing_plugins:
        raise RuntimeError(f"Missing native plugins in the phone APK: {', '.join(sorted(missing_plugins))}")
    signer = ROOT / ".tools/sdk/build-tools/36.0.0/apksigner"
    certificates = []
    for name in ASSETS[:2]:
        result = run(str(signer), "verify", "--print-certs", str(output / name), capture=True)
        certificates.append(re.search(r"Signer #1 certificate SHA-256 digest: ([0-9a-f]+)", result).group(1))
    if len(set(certificates)) != 1:
        raise RuntimeError("Phone and watch APK signatures differ")
    for project, scheme, sdk, platform, name in (
        ("watch/NibrasWatch.xcodeproj", "NibrasWatch", "watchsimulator", "watchOS", ASSETS[3]),
        ("ios/App/App.xcodeproj", "App", "iphonesimulator", "iOS", ASSETS[2]),
    ):
        derived = output / f"derived-{sdk}"
        # The iOS scheme embeds a watchOS app. Let Xcode choose each target's SDK.
        run("xcodebuild", "-project", project, "-scheme", scheme, "-configuration", "Debug",
            "-destination", f"generic/platform={platform} Simulator",
            "-derivedDataPath", str(derived), "build")
        app = derived / "Build/Products" / f"Debug-{sdk}" / f"{scheme}.app"
        run("codesign", "--verify", "--deep", "--strict", str(app))
        run("ditto", "-c", "-k", "--keepParent", str(app), str(output / name))
        run("unzip", "-tq", str(output / name))
    sums = output / "SHA256SUMS"
    sums.write_text("".join(f"{sha256(output / name)}  {name}\n" for name in ASSETS))
    release_paths = {
        "android/app/build.gradle",
        "android/wear/build.gradle",
        "ios/App/App.xcodeproj/project.pbxproj",
        "watch/Info.plist",
        "watch/Widget/Info.plist",
        "watch/project.yml",
    }
    if run("git", "diff", "--cached", "--name-only", capture=True):
        raise RuntimeError("The index changed during the build. Review the staged files.")
    if run("git", "ls-files", "--others", "--exclude-standard", capture=True):
        raise RuntimeError("New untracked files appeared during the build. Review the working tree.")
    changed = set(run("git", "diff", "--name-only", capture=True).splitlines())
    if changed != release_paths:
        raise RuntimeError(f"Unexpected worktree changes after the build: {sorted(changed ^ release_paths)}")
    run("git", "add", "--", *sorted(release_paths))
    run("git", "diff", "--cached", "--check")
    print("Staged files:", *sorted(release_paths), sep="\n")
    run("git", "commit", "-m", f"Release IlmShelf {args.version}")
    commit = run("git", "rev-parse", "HEAD", capture=True)
    run("git", "push", "origin", "main")
    run("gh", "release", "create", tag, *map(lambda name: str(output / name), ASSETS), str(sums), "--repo", REPO, "--target", commit, "--title", f"IlmShelf {args.version}", "--notes-file", str(notes), "--draft")
    data = json.loads(run("gh", "release", "view", tag, "--repo", REPO, "--json", "isDraft,targetCommitish,assets", capture=True))
    remote = {a["name"]: a for a in data["assets"]}
    for name in (*ASSETS, "SHA256SUMS"):
        asset = remote.get(name)
        if not asset or asset["size"] != (output / name).stat().st_size or asset["digest"] != "sha256:" + sha256(output / name):
            raise RuntimeError(f"Remote asset mismatch: {name}. Draft remains unpublished.")
    if not data["isDraft"] or data["targetCommitish"] != commit:
        raise RuntimeError("Draft target mismatch")
    run("gh", "release", "edit", tag, "--repo", REPO, "--draft=false", "--latest")
    print(f"Published https://github.com/{REPO}/releases/tag/{tag}")


if __name__ == "__main__":
    try:
        release()
    except (subprocess.CalledProcessError, RuntimeError, AttributeError) as exc:
        print(f"Release stopped: {exc}", file=sys.stderr)
        sys.exit(1)
