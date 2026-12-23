"""Acquire Qur'an text and translations from publishers that permit republication.

Arabic text comes verbatim from Tanzil. English and Urdu meanings come directly
from QuranEnc editions. The generated JSON is an internal build format and
preserves the publisher text without edits.
"""
import json, re, subprocess
from pathlib import Path
from archive_files import fetch

root = Path("library/quran")
root.mkdir(exist_ok=True, parents=True)

def download(url, dest):
    if not dest.exists():
        tmp = dest.with_suffix(dest.suffix + ".part")
        subprocess.run(["curl", "--retry", "3", "-fsSL", url, "-o", tmp], check=True)
        tmp.replace(dest)
    return dest

def quranenc(key, dest):
    rows = []
    for sura in range(1, 115):
        payload = json.loads(download(
            f"https://quranenc.com/api/v1/translation/sura/{key}/{sura}",
            root / f"{key}-{sura}.json").read_text())
        rows.extend(payload["result"])
    dest.write_text(json.dumps({"translations": [{"text": r["translation"]} for r in rows]}, ensure_ascii=False))
    return dest

# Tanzil's publisher file is verbatim and must remain unchanged in the archive.
tanzil = download(
    "https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&marks=true&sajdah=true&tatweel=true&agree=true",
    root / "tanzil-uthmani.txt",
)
verses = []
for line in tanzil.read_text(encoding="utf-8").splitlines():
    fields = line.split("|", 2)
    if len(fields) != 3 or not fields[0].isdigit() or not fields[1].isdigit():
        continue
    sura, ayah, text = int(fields[0]), int(fields[1]), fields[2]
    key = f"{sura}:{ayah}"
    while len(verses) < sura: verses.append([])
    verses[sura - 1].append({"verse_key": key, "text_uthmani": text})
json.dump({"verses": [v for v in verses]}, (root / "uthmani.json").open("w"), ensure_ascii=False)

quranenc("english_saheeh", root / "20.json")
quranenc("urdu_junagarhi", root / "54.json")
