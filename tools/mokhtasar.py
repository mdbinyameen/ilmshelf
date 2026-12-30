"""Packs Al-Mukhtasar, a short tafsir from QuranEnc, in the languages of tools/mokhtasar.json, word for word as published.

Each becomes public/tafsir/mokhtasar/<lang>.bin: compressed JSON, a list of 114 surahs with one text for each ayah.
A text named in text-corrections.json, or missing at the source, is "" and the app says that it is unavailable.
"""
import gzip, html, json, re
from pathlib import Path
from corrections import LIST
from translations import download, quranenc, root

out = Path("public/tafsir/mokhtasar")

def hide(key, chapters):
    for place in LIST["mokhtasar"].get(key, []):
        surah, ayah = map(int, place.split(":"))
        chapters[surah - 1][ayah - 1] = ""
    return chapters

if __name__ == "__main__":
    root.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    lengths = [len(chapter) for chapter in json.loads(Path("public/quran/verses.json").read_text())]
    home = root / "quranenc-home.html"
    home.unlink(missing_ok=True)
    # The list of the API leaves these out, but the home page names every edition with its version.
    published = dict(re.findall(r'"key":"(\w+_mokhtasar)".{0,600}?"version":"V([\d.]+)"', download("https://quranenc.com/en/home", home)))
    for edition in json.loads(Path("tools/mokhtasar.json").read_text()):
        key, lang = edition["key"], edition["lang"]
        if published.get(key) != edition["version"]:
            print(f"{key}: QuranEnc now has {published.get(key)}, the app names {edition['version']}. Delete library/quran/{key}-*.json and update tools/mokhtasar.json.")
        chapters = [[html.unescape(text or "").strip() for text in chapter] for chapter in quranenc(key)]
        assert [len(chapter) for chapter in chapters] == lengths, f"{key} does not have the same ayahs"
        chapters = hide(key, chapters)
        empty = [f"{i + 1}:{j + 1}" for i, chapter in enumerate(chapters) for j, text in enumerate(chapter) if not text]
        assert empty == LIST["mokhtasar"].get(key, []), f"{key} has no text for {empty}"
        data = gzip.compress(json.dumps(chapters, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0)
        (out / f"{lang}.bin").write_bytes(data)
        print(f"{key}: {len(data) // 1024} KB, {len(empty)} not shown")
