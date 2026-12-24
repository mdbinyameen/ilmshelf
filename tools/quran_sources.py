"""Acquire Qur'an text and translations from publishers that permit republication.

Arabic (Hafs Uthmani), English (Rowwad) and Urdu (Junagarhi) come directly from
QuranEnc, matching public/quran/translation-sources.json. The generated JSON is an internal build format and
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
    return rows

rows = quranenc("english_rwwad", root / "20.json")
quranenc("urdu_junagarhi", root / "54.json")
verses = [
    {"verse_key": f"{r['sura']}:{r['aya']}", "text_uthmani": r["arabic_text"]}
    for r in rows
]
assert len(verses) == 6236
(root / "uthmani.json").write_text(json.dumps({"verses": verses}, ensure_ascii=False))
