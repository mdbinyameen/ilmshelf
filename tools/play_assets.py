#!/usr/bin/env python3
"""Stage the Android Play bundle without changing the original web assets."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
from zipfile import ZipFile

from research_packets import verify as verify_research
import play_search

ROOT = Path(__file__).resolve().parent.parent
ANDROID = ROOT / "android"
PACKS = ("quran_pages", "book_library", "hybrid_search")
BUDGET = 500_000_000


def split_pack(path):
    # Keep structured Quran, library catalogues, and local Hadith/Tafsir in base.
    # Keep this mapping in sync with LibraryPackClient.packForPath.
    if path.startswith("public/quran/ur/"):
        return "quran_pages"
    if path.startswith("public/books/") and not path.endswith(".json"):
        return "book_library"
    if path.startswith("public/hybrid/"):
        return "hybrid_search"
    return None


def sha(stream):
    digest = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b""):
        digest.update(chunk)
    return digest.hexdigest()


def stage(android=ANDROID):
    main = android / "app"
    source = main / "src/main/assets"
    base = main / "build/nibras-play/base-assets"
    destinations = {
        name: android / "assetpacks" / name / "src/main/assets" for name in PACKS
    }
    manifest = base.parent / "asset-manifest.json"
    required = (
        "capacitor.config.json", "public/index.html", "public/quran/verses.json",
        "public/quran/ur/1048.webp",
        "public/books/catalog.json", "public/books/urdu.bin",
        "public/hadith/catalog.json", "public/tafsir/catalog.json", "public/hybrid/index.json",
    )
    missing = [path for path in required if not (source / path).is_file()]
    if missing:
        raise ValueError(f"Missing library assets after cap sync: {', '.join(missing)}")
    verify_research(source / "public/research")
    hybrid = json.loads((source / "public/hybrid/index.json").read_text())
    if "english" in hybrid["books"] or (source / "public/quran/en").exists() or (source / "public/books/english.bin").exists():
        raise ValueError("Retired editions are present. Rebuild the web assets and sync Android.")

    entries = {}
    totals = dict.fromkeys(("base", *PACKS), 0)
    manifest.unlink(missing_ok=True)
    for target in [base, *destinations.values()]:
        if target.exists():
            shutil.rmtree(target)
    def record(target, module, archive_path):
        with target.open("rb") as stream:
            entries[archive_path] = sha(stream)
        totals[module] += target.stat().st_size

    for original in sorted(source.rglob("*")):
        if original.is_symlink():
            raise ValueError(f"Unexpected symbolic link: {original}")
        if not original.is_file():
            continue
        path = original.relative_to(source).as_posix()
        pack = split_pack(path)
        if pack == "hybrid_search" and original.name in play_search.MODEL_FILES:
            continue
        # Asset packs use the original same-origin path without the Capacitor 'public/' prefix.
        target = destinations[pack] / path.removeprefix("public/") if pack else base / path
        target.parent.mkdir(parents=True, exist_ok=True)
        if path == "public/hybrid/index.json":
            metadata = json.loads(original.read_text())
            metadata["modelRoot"] = play_search.STARTER_PATH
            target.write_text(json.dumps(metadata))
        else:
            shutil.copyfile(original, target)
        archive_path = f"{pack}/assets/{path.removeprefix('public/')}" if pack else f"base/assets/{path}"
        record(target, pack or "base", archive_path)

    starter = base / "public/hybrid-starter"
    play_search.build(source / "public/hybrid", starter)
    for asset in sorted(starter.iterdir()):
        record(asset, "base", "base/assets/" + asset.relative_to(base).as_posix())
    # When Play is unreachable the app can still disclose approximate size before retry.
    # These are uncompressed content bytes, not the network transfer size.
    size_file = base / "play-library-sizes.json"
    size_file.write_text(json.dumps({pack: totals[pack] for pack in PACKS}, sort_keys=True))
    with size_file.open("rb") as stream:
        entries["base/assets/play-library-sizes.json"] = sha(stream)
    totals["base"] += size_file.stat().st_size
    manifest.write_text(json.dumps(entries, sort_keys=True))
    print("Staged asset bytes:", totals)


def verify(bundle, android=ANDROID):
    manifest = json.loads((android / "app/build/nibras-play/asset-manifest.json").read_text())
    with ZipFile(bundle) as archive:
        assets = [x for x in archive.infolist() if not x.is_dir() and "/assets/" in x.filename and
                  x.filename.split("/", 1)[0] in {"base", *PACKS}]
        names = [x.filename for x in assets]
        if len(names) != len(set(names)):
            raise ValueError("Bundle contains duplicate asset entries")
        missing = set(manifest) - set(names)
        # Dependencies may supply additional base assets, but staged web assets must not leak or duplicate.
        unexpected = sorted(name for name in set(names) - set(manifest)
                            if name.startswith("base/assets/public/") or name.split("/", 1)[0] in PACKS)
        if missing or unexpected:
            raise ValueError(f"Asset layout mismatch: {len(missing)} missing, {len(unexpected)} unexpected. "
                             f"Examples: {sorted(missing)[:3]} / {unexpected[:3]}")
        for name, expected in manifest.items():
            with archive.open(name) as stream:
                if sha(stream) != expected:
                    raise ValueError(f"Asset content changed in bundle: {name}")
        # Use uncompressed base bytes as a conservative local bound. Play measures
        # the generated device APK download; review that separate number in Console.
        sizes = dict.fromkeys(("base", *PACKS), 0)
        for entry in archive.infolist():
            module = entry.filename.split("/", 1)[0]
            if module in sizes:
                sizes[module] += entry.file_size
        if sizes["base"] >= BUDGET:
            raise ValueError(f"Uncompressed base module is {sizes['base']:,} bytes; budget <{BUDGET:,}")
        print("Verified uncompressed module bytes:", sizes)
        print(f"AAB file: {bundle.stat().st_size:,} bytes including all delivery packs")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("stage")
    sub.add_parser("verify").add_argument("bundle", type=Path)
    args = parser.parse_args()
    if args.command == "stage":
        stage()
    else:
        verify(args.bundle)
