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

import issues

ROOT = Path(__file__).resolve().parent.parent
REPO = "mdbinyameen/ilmshelf"
ASSETS = ("IlmShelf-Android.apk", "IlmShelf-WearOS.apk", "IlmShelf-iOS-Simulator.zip", "IlmShelf-watchOS-Simulator.zip")


def run(*args, cwd=ROOT, capture=False):
    result = subprocess.run(args, cwd=cwd, check=True, text=True, capture_output=capture)
    return result.stdout.strip() if capture else None


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(4 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def track_issues(version):
    try:
        issues.released(version)
    except (subprocess.CalledProcessError, OSError) as error:
        print(f"The release is out, but its GitHub issues were not updated: {error}")


def checks():
    run(sys.executable, "tools/public_release_audit.py")
    run("npm", "test")
    run(sys.executable, "-m", "unittest", "discover", "-s", "tools", "-p", "*_test.py")
    run("npm", "run", "build")
    run("npm", "run", "test:pages")


def ensure_synced_main():
    try:
        run("git", "merge-base", "--is-ancestor", "origin/main", "HEAD")
    except subprocess.CalledProcessError as exc:
        head = run("git", "rev-parse", "HEAD", capture=True)
        remote = run("git", "rev-parse", "origin/main", capture=True)
        raise RuntimeError(
            "Local main is not synchronized with origin/main "
            f"(HEAD {head[:12]}, origin/main {remote[:12]}). "
            "Back up local work, then run git reset --hard origin/main before releasing."
        ) from exc


def resume_release(args):
    if not args.version:
        raise RuntimeError("--resume requires a VERSION, for example --resume 1.2.5")
    if not args.play_upload:
        raise RuntimeError("--resume requires --play-upload")
    if args.version_code is None:
        raise RuntimeError("--resume requires --version-code")
    package = os.environ.get("ILMSHELF_PLAY_PACKAGE")
    service_account = os.environ.get("ILMSHELF_PLAY_SERVICE_ACCOUNT")
    if not package or not service_account:
        raise RuntimeError("Resume requires ILMSHELF_PLAY_PACKAGE and ILMSHELF_PLAY_SERVICE_ACCOUNT")
    service_path = Path(service_account)
    if not service_path.is_absolute() or not service_path.is_file():
        raise RuntimeError("Provide an absolute Play service-account JSON path")
    tag = "v" + args.version
    data = json.loads(run("gh", "release", "view", tag, "--repo", REPO,
                          "--json", "isDraft,targetCommitish", capture=True))
    output = ROOT / "builds" / tag
    output.mkdir(parents=True, exist_ok=True)
    bundle = output / f"IlmShelf-{tag}.aab"
    if not bundle.is_file():
        run("gh", "release", "download", tag, "--repo", REPO, "--dir", str(output),
            "--pattern", bundle.name)
    if not bundle.is_file():
        raise RuntimeError(f"Draft {tag} has no {bundle.name} asset")
    subprocess.run([
        sys.executable, str(ROOT / "tools/play_upload.py"),
        "--package", package, "--bundle", str(bundle),
        "--version-code", str(args.version_code), "--track", args.play_track,
        "--service-account", service_account,
    ], cwd=ROOT, check=True, env=os.environ.copy())
    if data["isDraft"]:
        run("gh", "release", "edit", tag, "--repo", REPO, "--draft=false", "--latest")
        track_issues(args.version)
    print(f"Resumed and published https://github.com/{REPO}/releases/tag/{tag}")

def release():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", nargs="?", help="Defaults to next patch version")
    parser.add_argument("--notes-file", type=Path, help="Optional custom release notes")
    parser.add_argument("--check", action="store_true", help="Test and build locally without publishing or changing versions")
    parser.add_argument("--bump", action="store_true", help="Only write the next version numbers, for a release pull request")
    parser.add_argument("--prepared", action="store_true", help="Release the version already committed, without committing or pushing to main")
    parser.add_argument("--dry-run", action="store_true", help="With --prepared, build and verify everything but publish nothing")
    parser.add_argument("--signed", action="store_true", help="Also produce a verified signed local Play AAB before GitHub publication")
    parser.add_argument("--play-upload", action="store_true", help="Upload the signed AAB through the Play Developer API")
    parser.add_argument("--play-track", choices=("internal", "alpha", "beta", "production"),
                        default=os.environ.get("ILMSHELF_PLAY_TRACK", "internal"))
    parser.add_argument("--resume", action="store_true", help="Resume an existing draft GitHub release")
    parser.add_argument("--version-code", type=int, help="Play versionCode used with --resume")
    args = parser.parse_args()
    signing = {name: os.environ.pop(name) for name in list(os.environ)
               if name.startswith("ILMSHELF_UPLOAD_")}
    if args.resume:
        resume_release(args)
        return
    if args.check and args.signed:
        parser.error("Use --signed for release or --check for local verification")
    if args.dry_run and not args.prepared:
        parser.error("Use --dry-run together with --prepared")
    if args.prepared and (args.bump or args.version):
        parser.error("--prepared releases the committed version")
    if args.play_upload and not args.signed and not args.resume:
        parser.error("Use --play-upload together with --signed (or --resume)")
    release_paths = {
        "android/app/build.gradle",
        "android/wear/build.gradle",
        "ios/App/App.xcodeproj/project.pbxproj",
        "watch/Info.plist",
        "watch/Widget/Info.plist",
        "watch/project.yml",
    }
    base = {name: subprocess.check_output(["git", "show", "HEAD:" + name], cwd=ROOT).decode()
            for name in release_paths}
    planned = base.copy()

    def replace(path, old, new):
        if old not in planned[path]:
            raise RuntimeError(f"Unexpected version in {path}")
        planned[path] = planned[path].replace(old, new)

    old_version = re.search(r'versionName "([^"]+)"', base["android/app/build.gradle"]).group(1)
    old_code = int(re.search(r"versionCode (\d+)", base["android/app/build.gradle"]).group(1))
    wear_code = int(re.search(r"versionCode (\d+)", base["android/wear/build.gradle"]).group(1))
    next_phone = max(old_code, wear_code) + 1
    apple_code = int(re.search(r"CURRENT_PROJECT_VERSION = (\d+)", base["ios/App/App.xcodeproj/project.pbxproj"]).group(1))
    code = apple_code + 1
    major, minor, patch = map(int, old_version.split("."))
    if args.prepared:
        next_phone = old_code
        if wear_code != old_code + 1:
            raise RuntimeError("Phone and Wear version codes are not a prepared pair")
    if args.version is None:
        args.version = old_version if args.prepared else f"{major}.{minor}.{patch + 1}"
    if not args.prepared and (not re.fullmatch(r"\d+\.\d+\.\d+", args.version) or tuple(map(int, args.version.split("."))) <= (major, minor, patch)):
        parser.error("Choose a version newer than " + old_version)
    for module in () if args.prepared else ("app", "wear"):
        path = f"android/{module}/build.gradle"
        replace(path, f'versionName "{old_version}"', f'versionName "{args.version}"')
        replace(path, f"versionCode {old_code if module == 'app' else wear_code}", f"versionCode {next_phone if module == 'app' else next_phone + 1}")
    if not args.prepared:
        replace("ios/App/App.xcodeproj/project.pbxproj", f"MARKETING_VERSION = {old_version};", f"MARKETING_VERSION = {args.version};")
        replace("ios/App/App.xcodeproj/project.pbxproj", f"CURRENT_PROJECT_VERSION = {apple_code};", f"CURRENT_PROJECT_VERSION = {code};")
        replace("watch/Info.plist", f"<string>{old_version}</string>", f"<string>{args.version}</string>")
        replace("watch/Info.plist", f"<string>{apple_code}</string>", f"<string>{code}</string>")
        replace("watch/Widget/Info.plist", f"<string>{old_version}</string>", f"<string>{args.version}</string>")
        replace("watch/Widget/Info.plist", f"<string>{apple_code}</string>", f"<string>{code}</string>")
        replace("watch/project.yml", f'CFBundleShortVersionString: "{old_version}"', f'CFBundleShortVersionString: "{args.version}"')
        replace("watch/project.yml", f'CFBundleVersion: "{apple_code}"', f'CFBundleVersion: "{code}"')
    current = {path: (ROOT / path).read_text() for path in release_paths}
    if current != base and current != planned:
        raise RuntimeError("Native edits differ from the expected version bump. No files changed.")
    if args.bump:
        for name, text in planned.items():
            (ROOT / name).write_text(text)
        print(f"Set version {args.version}, phone {next_phone}, Wear {next_phone + 1}. Commit it in a pull request.")
        return
    tag = "v" + args.version
    print(f"Preparing {tag}, phone {next_phone}, Wear {next_phone + 1}", flush=True)
    os.environ.pop("ILMSHELF_CORE_TESTS", None)
    if args.check:
        checks()
        return
    notes = args.notes_file.resolve() if args.notes_file else ROOT / "builds" / tag / "notes.md"
    if not args.notes_file:
        notes.parent.mkdir(parents=True, exist_ok=True)
        notes.write_text(f"IlmShelf {args.version}\n\nAndroid apps and Apple simulator archives.\n")
    if not notes.is_file() or not notes.read_text().strip():
        parser.error("Provide a nonempty notes file")
    if run("git", "diff", "--cached", "--name-only", capture=True) or run("git", "ls-files", "--others", "--exclude-standard", capture=True) or set(run("git", "diff", "--name-only", capture=True).splitlines()) - release_paths:
        raise RuntimeError("Commit or move unrelated edits before releasing.")
    if args.signed:
        for suffix in ("KEYSTORE","KEY_ALIAS","STORE_PASSWORD","KEY_PASSWORD"):
            if not signing.get("ILMSHELF_UPLOAD_" + suffix):
                raise RuntimeError("Missing ILMSHELF_UPLOAD_" + suffix)
        key = Path(signing["ILMSHELF_UPLOAD_KEYSTORE"])
        if not key.is_absolute() or not key.is_file():
            raise RuntimeError("Provide an absolute upload keystore path")
    if args.play_upload:
        for name in ("ILMSHELF_PLAY_PACKAGE", "ILMSHELF_PLAY_SERVICE_ACCOUNT"):
            if not os.environ.get(name):
                raise RuntimeError("Missing " + name)
        service_account = Path(os.environ["ILMSHELF_PLAY_SERVICE_ACCOUNT"])
        if not service_account.is_absolute() or not service_account.is_file():
            raise RuntimeError("Provide an absolute Play service-account JSON path")
    if not args.dry_run and run("git", "branch", "--show-current", capture=True) != "main":
        raise RuntimeError("Switch to main before releasing")
    if run("git", "remote", "get-url", "origin", capture=True).removesuffix(".git") != f"https://github.com/{REPO}":
        raise RuntimeError("Unexpected origin URL")
    run("gh", "auth", "status")
    # Named in full, because a clone without a fetch setting would keep an old origin/main.
    run("git", "fetch", "origin", "+refs/heads/main:refs/remotes/origin/main", "--tags")
    if not args.dry_run:
        ensure_synced_main()
    existing = run("gh", "release", "list", "--repo", REPO, "--limit", "100", "--json", "tagName,isDraft", capture=True)
    if not args.dry_run and (any(x["tagName"] == tag for x in json.loads(existing)) or run("git", "tag", "--list", tag, capture=True)):
        raise RuntimeError(f"{tag} already exists. Resume or inspect that release manually.")
    env = os.environ.copy()
    # Prefer the repository's bundled toolchain for local releases, but keep the
    # runner-provided Java/Android SDK in CI where .tools is not checked in.
    bundled_java = ROOT / ".tools/amazon-corretto-21.jdk/Contents/Home"
    bundled_sdk = ROOT / ".tools/sdk"
    if bundled_java.is_dir():
        env["JAVA_HOME"] = str(bundled_java)
    if bundled_sdk.is_dir():
        env["ANDROID_HOME"] = str(bundled_sdk)
    elif env.get("ANDROID_SDK_ROOT") and not env.get("ANDROID_HOME"):
        env["ANDROID_HOME"] = env["ANDROID_SDK_ROOT"]
    if env.get("JAVA_HOME"):
        env["PATH"] = str(Path(env["JAVA_HOME"]) / "bin") + os.pathsep + env["PATH"]
    os.environ.update(env)
    for program in ("gh", "npm", "npx", "xcodebuild", "codesign", "ditto", "swiftc"):
        run("which", program)
    output = ROOT / "builds" / tag
    output.mkdir(parents=True, exist_ok=True)
    checks()
    if run("git", "diff", "--cached", "--name-only", capture=True):
        raise RuntimeError("Index changed during checks")
    if any((ROOT / name).read_text() != current[name] for name in release_paths):
        raise RuntimeError("Native files changed during checks")
    for name, text in planned.items():
        if current[name] != text:
            (ROOT / name).write_text(text)
    run("npx", "cap", "sync", "android")
    run("npx", "cap", "sync", "ios")
    run("javac", "-d", str(output), *[str(p) for p in (ROOT / "android/wear/src/main/java/app/nur/watch").glob("*.java") if p.name in ("Pair.java", "Calibration.java", "MotionTrace.java", "TasbeehMotion.java", "TasbeehRules.java")], *map(str, (ROOT / "watch/tests").glob("*.java")))
    swift_replay = output / "watch-swift-replay"
    run("swiftc", "watch/Sources/Pair.swift", "watch/Sources/WatchPrayerSequence.swift",
        "watch/tests/main.swift", "-o", str(swift_replay))
    run(str(swift_replay))
    for test in ("Replay", "TasbeehReplay", "TasbeehRulesTest", "PrayerStress"):
        run("java", "-ea", "-cp", str(output), f"app.nur.watch.{test}")
    subprocess.run(["./gradlew", ":app:assembleRelease", ":wear:assembleRelease", ":wear:lintDebug"], cwd=ROOT / "android", env=env, check=True)
    for module, name in (("app", ASSETS[0]), ("wear", ASSETS[1])):
        source = ROOT / f"android/{module}/build/outputs/apk/release/{module}-release.apk"
        (output / name).write_bytes(source.read_bytes())
    with ZipFile(output / ASSETS[0]) as phone_apk:
        entries = json.loads(phone_apk.read("assets/capacitor.plugins.json"))
    required_plugins = {
        "@capacitor/filesystem", "@capacitor/local-notifications", "@capacitor/preferences",
    }
    missing_plugins = required_plugins - {entry["pkg"] for entry in entries}
    if missing_plugins:
        raise RuntimeError(f"Missing native plugins in the phone APK: {', '.join(sorted(missing_plugins))}")
    signer = Path(env.get("ANDROID_HOME", "")) / "build-tools/36.0.0/apksigner"
    if not signer.is_file():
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
    play_bundle = None
    if args.signed:
        subprocess.run(["./gradlew", "--no-daemon", "-PnibrasPlayDelivery=true",
                        ":app:verifyPlayBundle"], cwd=ROOT / "android",
                       env={**os.environ, **signing}, check=True)
        bundle = ROOT / "android/app/build/outputs/bundle/release/app-release.aab"
        verdict = run("jarsigner", "-J-Duser.language=en", "-verify", str(bundle), capture=True)
        if "jar verified." not in verdict or "unsigned entries" in verdict:
            raise RuntimeError("Upload bundle signature verification failed")
        destination = output / f"IlmShelf-{tag}.aab"
        import shutil
        shutil.copyfile(bundle, destination)
        play_bundle = destination.name
        print("Signed local Play bundle:", destination)
    # What the app's own code is made of. Android and Apple libraries are not in this list.
    parts = "IlmShelf-npm-sbom.json"
    (output / parts).write_text(run("npm", "sbom", "--sbom-format", "cyclonedx", "--omit", "dev", capture=True))
    release_assets = (*ASSETS, parts, *([play_bundle] if play_bundle else []))
    sums = output / "SHA256SUMS"
    sums.write_text("".join(f"{sha256(output / name)}  {name}\n" for name in release_assets))
    if run("git", "diff", "--cached", "--name-only", capture=True):
        raise RuntimeError("The index changed during the build. Review the staged files.")
    if run("git", "ls-files", "--others", "--exclude-standard", capture=True):
        raise RuntimeError("New untracked files appeared during the build. Review the working tree.")
    changed = set(run("git", "diff", "--name-only", capture=True).splitlines())
    expected = set() if args.prepared else release_paths
    if changed != expected:
        raise RuntimeError(f"Unexpected worktree changes after the build: {sorted(changed ^ expected)}")
    if args.dry_run:
        print(f"Dry run passed for {tag}. Nothing was published.")
        return
    if not args.prepared:
        run("git", "add", "--", *sorted(release_paths))
        run("git", "diff", "--cached", "--check")
        print("Staged files:", *sorted(release_paths), sep="\n")
        run("git", "commit", "-m", f"Release IlmShelf {args.version}")
    commit = run("git", "rev-parse", "HEAD", capture=True)
    if not args.prepared:
        run("git", "push", "origin", "main")
    run("gh", "release", "create", tag, *map(lambda name: str(output / name), release_assets), str(sums), "--repo", REPO, "--target", commit, "--title", f"IlmShelf {args.version}", "--notes-file", str(notes), "--draft")
    data = json.loads(run("gh", "release", "view", tag, "--repo", REPO, "--json", "isDraft,targetCommitish,assets", capture=True))
    remote = {a["name"]: a for a in data["assets"]}
    for name in (*release_assets, "SHA256SUMS"):
        asset = remote.get(name)
        if not asset or asset["size"] != (output / name).stat().st_size or asset["digest"] != "sha256:" + sha256(output / name):
            raise RuntimeError(f"Remote asset mismatch: {name}. Draft remains unpublished.")
    if not data["isDraft"] or data["targetCommitish"] != commit:
        raise RuntimeError("Draft target mismatch")
    run("gh", "release", "edit", tag, "--repo", REPO, "--draft=false", "--latest")
    print(f"Published https://github.com/{REPO}/releases/tag/{tag}")
    track_issues(args.version)

    if args.play_upload:
        subprocess.run([
            sys.executable, str(ROOT / "tools/play_upload.py"),
            "--package", os.environ["ILMSHELF_PLAY_PACKAGE"],
            "--bundle", str(output / play_bundle),
            "--version-code", str(next_phone),
            "--track", args.play_track,
            "--service-account", os.environ["ILMSHELF_PLAY_SERVICE_ACCOUNT"],
        ], cwd=ROOT, check=True, env=os.environ.copy())


if __name__ == "__main__":
    try:
        release()
    except (subprocess.CalledProcessError, RuntimeError, AttributeError, OSError) as exc:
        print(f"Release stopped: {exc}", file=sys.stderr)
        sys.exit(1)
