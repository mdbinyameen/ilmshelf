"""Packs the extra Quran translations in tools/translations.json, word for word as published.

verses.json already holds the two that the app starts with. Every other one becomes
public/quran/translations/<key>.bin: compressed JSON, a list of 114 surahs of ayah texts.
"""
import gzip, json, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from corrections import hide_ayahs

root = Path("library/quran")
out = Path("public/quran/translations")
packaged = ("english_rwwad", "urdu_junagarhi")
api = "https://quranenc.com/api/v1/"

def download(url, dest):
    if not dest.exists():
        part = dest.with_suffix(dest.suffix + ".part")
        subprocess.run(["curl", "--retry", "5", "--retry-all-errors", "-m", "90", "-fsSL", url, "-o", part], check=True)
        part.replace(dest)
    return dest.read_text()

def quranenc(key):
    def surah(n):
        rows = json.loads(download(f"{api}translation/sura/{key}/{n}", root / f"{key}-{n}.json"))["result"]
        assert [int(row["aya"]) for row in rows] == list(range(1, len(rows) + 1)), (key, n)
        return [row["translation"] for row in rows]
    with ThreadPoolExecutor(6) as pool:
        return list(pool.map(surah, range(1, 115)))

def tanzil(key):
    language, name = key.split("_")
    chapters = [[] for _ in range(114)]
    for line in download(f"https://tanzil.net/trans/{language[:2]}.{name}", root / f"{key}.txt").splitlines():
        parts = line.split("|", 2)
        if len(parts) == 3 and parts[0].isdigit():
            assert int(parts[1]) == len(chapters[int(parts[0]) - 1]) + 1, line
            chapters[int(parts[0]) - 1].append(parts[2])
    return chapters

if __name__ == "__main__":
    root.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    lengths = [len(chapter) for chapter in json.loads(Path("public/quran/verses.json").read_text())]
    published = {row["key"]: row["version"] for row in json.loads(subprocess.run(
        ["curl", "--retry", "3", "-m", "60", "-fsSL", api + "translations/list"], check=True, capture_output=True).stdout)["translations"]}
    for edition in json.loads(Path("tools/translations.json").read_text()):
        key = edition["key"]
        if edition["version"] and published.get(key) != edition["version"]:
            print(f"{key}: QuranEnc now has {published.get(key)}, the app names {edition['version']}. Delete library/quran/{key}-*.json and update tools/translations.json.")
        if key in packaged:
            continue
        chapters = tanzil(key) if edition["from"] == "Tanzil.net" else quranenc(key)
        assert [len(chapter) for chapter in chapters] == lengths, f"{key} does not have the same ayahs"
        empty = [f"{i + 1}:{j + 1}" for i, chapter in enumerate(chapters) for j, text in enumerate(chapter) if not text.strip()]
        assert not empty, f"{key} has no text for {empty}"
        data = gzip.compress(json.dumps(hide_ayahs(key, chapters, "Tanzil" if edition["from"] == "Tanzil.net" else "QuranEnc"), ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0)
        (out / f"{key}.bin").write_bytes(data)
        print(f"{key}: {len(data) // 1024} KB")
