"""Compares every ayah, translation, tafsir and word meaning in public/ with a fresh copy from its source, word by word.

  python3 tools/verify_texts.py EMPTY_FOLDER    downloads the fresh copies there first (about 4,000 small files)

Only the corrections in text-corrections.json may differ. Nothing in public/ is changed. Exit code 1 means a difference.
"""
import gzip, html, json, re, sqlite3, subprocess, sys, unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from corrections import LIST

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
WORDS = "https://api.quran.com/api/v4/verses/by_chapter/{}?language={}&words=true&word_fields=text_uthmani&per_page=50&page={}"
problems = 0

def fetch(url, path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(path.suffix + ".part")
        subprocess.run(["curl", "--retry", "6", "--retry-all-errors", "--retry-delay", "3", "-m", "120", "-fsSL", url, "-o", part], check=True)
        part.replace(path)
    return path.read_text()

def pack(path):
    return json.loads(gzip.decompress((PUBLIC / path).read_bytes()))

def words(text):
    return html.unescape(text or "").split()

def compare(name, pairs, allowed=()):
    """pairs: (place, ours, theirs). Every place in `allowed` must differ, and no other."""
    global problems
    pairs = list(pairs)
    differ = [(place, a, b) for place, a, b in pairs if words(a) != words(b)]
    wrong = [row for row in differ if row[0] not in allowed]
    unused = set(allowed) - {row[0] for row in differ}
    count = sum(len(words(b)) for _, _, b in pairs)
    problems += len(wrong) + len(unused)
    print(f"{'OK  ' if not wrong and not unused else 'DIFF'} {name}: {len(pairs):,} texts, {count:,} words, {len(differ) - len(wrong)} corrected or hidden by us" + (f", {len(wrong)} DIFFERENT" if wrong else "") + (f", correction not needed at {sorted(unused)}" if unused else ""))
    for place, a, b in wrong[:5]:
        print("    ", place, "| ours:", (a or "")[:160], "| source:", (b or "")[:160])

def places(chapters):
    return [f"{i}:{j}" for i, chapter in enumerate(chapters, 1) for j, _ in enumerate(chapter, 1)]

def letters(text):
    """The letters and vowels that editions share. Their spellings of tanwin, madd, hamza seats and pause marks differ."""
    text = unicodedata.normalize("NFC", text)
    text = "".join(c for c in text if unicodedata.category(c) == "Lo")
    text = re.sub("[ٱأإآ]", "ا", text).replace("ى", "ي").replace("ئ", "ي").replace("ؤ", "و")
    return re.sub("[ءاۥۦ]", "", text)

def main(folder):
    quran = json.loads((PUBLIC / "quran/verses.json").read_text())
    at = places(quran)
    editions = [e for name in ("translations", "mokhtasar") for e in json.loads((ROOT / f"tools/{name}.json").read_text())]
    quranenc = [e["key"] for e in editions if e["from"] != "Tanzil.net"]
    jobs = [(f"https://quranenc.com/api/v1/translation/sura/{k}/{n}", folder / f"q/{k}-{n}.json") for k in quranenc for n in range(1, 115)]
    jobs += [(f"https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir/en-tafisr-ibn-kathir/{n}.json", folder / f"ibn/{n}.json") for n in range(1, 115)]
    jobs += [("https://tanzil.net/trans/ur.jalandhry", folder / "jalandhry.txt"),
             ("https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true", folder / "tanzil.txt"),
             ("https://api.quran.com/api/v4/quran/translations/97?foot_notes=true", folder / "tafheem.json"),
             ("https://api.quran.com/api/v4/quran/verses/uthmani_tajweed", folder / "taj.json")]
    def pages(job):
        n, lang = job
        page, found = 1, []
        while page:
            data = json.loads(fetch(WORDS.format(n, lang, page), folder / f"words/{lang}-{n}-{page}.json"))
            found += data["verses"]
            page = data["pagination"]["next_page"]
        return found
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda job: fetch(*job), jobs))
        meanings = {lang: list(pool.map(pages, [(n, lang) for n in range(1, 115)])) for lang in ("en", "ur")}

    def source(key, field="translation"):
        rows = [json.loads((folder / f"q/{key}-{n}.json").read_text())["result"] for n in range(1, 115)]
        assert places(rows) == at and all(int(r["sura"]) == i and int(r["aya"]) == j for i, c in enumerate(rows, 1) for j, r in enumerate(c, 1)), key
        return [r[field] for c in rows for r in c]
    flat = lambda chapters: [text for chapter in chapters for text in chapter]

    arabic = [ayah[0] for ayah in flat(quran)]
    compare("Arabic Quran, against QuranEnc", zip(at, arabic, source("english_rwwad", "arabic_text")))
    tanzil = [line.split("|", 2)[2] for line in (folder / "tanzil.txt").read_text().splitlines() if re.match(r"\d+\|\d+\|", line)]
    basmala = words(tanzil[0])
    tanzil = [" ".join(words(t)[4:]) if p.endswith(":1") and p not in ("1:1", "9:1") and [letters(w) for w in words(t)[:4]] == [letters(w) for w in basmala] else t for p, t in zip(at, tanzil)]
    # A pause sign is a word of its own in some editions, so only the letters are compared here.
    compare("Arabic Quran letters, against Tanzil", ((p, letters(a), letters(b)) for p, a, b in zip(at, arabic, tanzil, strict=True)))
    for edition in editions:
        key, name = edition["key"], f"{edition['language']}, {edition['by']}"
        if key.endswith("_mokhtasar"):
            compare("Tafsir Al-Mukhtasar, " + edition["language"], zip(at, flat(pack(f"tafsir/mokhtasar/{edition['lang']}.bin")), source(key)),
                    [p for p in LIST["mokhtasar"].get(key, []) if source(key)[at.index(p)]])
            continue
        ours = [ayah[{"english_rwwad": 1, "urdu_junagarhi": 2}[key]] for ayah in flat(quran)] if key in ("english_rwwad", "urdu_junagarhi") else flat(pack(f"quran/translations/{key}.bin"))
        theirs = [line.split("|", 2)[2] for line in (folder / "jalandhry.txt").read_text().splitlines() if re.match(r"\d+\|\d+\|", line)] if edition["from"] == "Tanzil.net" else source(key)
        compare(name, zip(at, ours, theirs, strict=True), LIST["ayahs"].get(key, []))

    ibn = []
    for n in range(1, 115):
        groups = pack(f"tafsir/text/{n}.bin")
        for row in json.loads((folder / f"ibn/{n}.json").read_text()):
            ayah = int(row["ayah"])
            ibn.append((f"{n}:{ayah}", next((g["text"] for g in groups if g["first"] <= ayah <= g["last"]), ""), row["text"]))
    assert [p for p, _, _ in ibn] == at
    compare("Tafsir Ibn Kathir, English", ibn)

    volumes = next(b for b in json.loads((PUBLIC / "books/editions.json").read_text()) if b["id"] == "text-tafheem")["vols"]
    tafheem = []
    for volume in volumes:
        db = sqlite3.connect(":memory:")
        db.deserialize(gzip.decompress((PUBLIC / f"hadith/{volume['id']}.bin").read_bytes()))
        tafheem += [row[0] for row in db.execute("SELECT urdu FROM readings ORDER BY rowid")]
    # Ours is "place text [1] ...", then each note after its number. The numbers and places are left out on both sides.
    def ours(text):
        head, *notes = text.split("\n\n")
        return re.sub(r"^\d+:\d+", " ", re.sub(r"\[\d+\]", " ", head)) + " " + " ".join(re.sub(r"^\d+(\s|$)", " ", note) for note in notes)
    def theirs(row):
        order = re.findall(r'<sup foot_note="?(\d+)"?>', row["text"])
        return re.sub(r"<[^>]*>", " ", re.sub(r"<sup.*?</sup>", " ", row["text"]) + " " + " ".join((row.get("foot_notes") or {}).get(i, "") for i in order))
    # The e-book leaves out some spaces beside brackets and full stops, so spaces do not count. Note 1 of 38:43 is empty at the source.
    joined = lambda text: "".join(words(text))
    compare("Tafheem ul Quran, Urdu, against Quran.com", ((p, joined(ours(a)), joined(theirs(b))) for p, a, b in zip(at, tafheem, json.loads((folder / "tafheem.json").read_text())["translations"], strict=True)))

    study = [pack(f"study/{n}.bin") for n in range(1, 115)]
    notes = pack("study/word-notes.bin")
    checks = {"arabic": [], "english": [], "urdu": []}
    for i in range(114):
        assert len(meanings["en"][i]) == len(study[i]) == len(notes[i])
        for j, (en, ur) in enumerate(zip(meanings["en"][i], meanings["ur"][i])):
            en, ur = ([w for w in verse["words"] if w["char_type_name"] == "word"] for verse in (en, ur))
            assert len(en) == len(ur) == len(study[i][j][1]) == len(notes[i][j]), (i + 1, j + 1)
            for k, (e, u) in enumerate(zip(en, ur)):
                place = f"{i + 1}:{j + 1}:{k + 1}"
                checks["arabic"].append((place, study[i][j][1][k][0], e["text_uthmani"]))
                checks["english"].append((place, study[i][j][1][k][1], e["translation"]["text"]))
                checks["urdu"].append((place, notes[i][j][k][0], u["translation"]["text"]))
    for field, name in (("arabic", "Word by word, Arabic"), ("english", "Word by word, English"), ("urdu", "Word by word, Urdu")):
        compare(name, checks[field], [p for p, fix in LIST["words"].items() if field in fix])
    # The words of the study, put together, must be the ayah of the reader.
    compare("Word by word Arabic, against the ayah", ((f"{i + 1}:{j + 1}", letters("".join(w[0] for w in study[i][j][1])), letters(quran[i][j][0])) for i in range(114) for j in range(len(study[i]))))
    taj = {r["verse_key"]: r["text_uthmani_tajweed"] for r in json.loads((folder / "taj.json").read_text())["verses"]}
    plain = lambda t: re.sub("<[^>]*>", "", t.split("<span")[0]).strip()
    compare("Tajweed text", ((p, "".join(t for _, t in ayah[0]), plain(taj[p])) for p, ayah in zip(at, (a for c in study for a in c)) if ayah[0]), LIST["tajweed"])
    empty = [p for p, ayah in zip(at, (a for c in study for a in c)) if not ayah[0]]
    print("     Ayahs without Tajweed colours:", empty or "none")
    print("Everything matches." if not problems else f"{problems} differences to read.")
    return 1 if problems else 0

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(Path(sys.argv[1])))
