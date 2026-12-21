import json, subprocess, concurrent.futures
from pathlib import Path


def get(job):
    n, lang = job
    prefix = "words" if lang == "en" else "urdu-words"
    page = 1
    while True:
        p = Path(f"library/{prefix}-{n}-{page}")
        if not p.exists():
            subprocess.run(
                [
                    "curl",
                    "-fsSL",
                    "--retry",
                    "3",
                    "--max-time",
                    "45",
                    f"https://api.quran.com/api/v4/verses/by_chapter/{n}?language={lang}&words=true&word_fields=text_uthmani&per_page=300&page={page}",
                    "-o",
                    str(p),
                ],
                check=True,
            )
        page = json.loads(p.read_bytes())["pagination"]["next_page"]
        if not page:
            break


with concurrent.futures.ThreadPoolExecutor(4) as t:
    list(t.map(get, [(n, lang) for n in range(1, 115) for lang in ("en", "ur")]))
import gzip, re
from collections import defaultdict

out = Path("public/study")
out.mkdir(exist_ok=True)
for name, url in [
    ("taj", "https://api.quran.com/api/v4/quran/verses/uthmani_tajweed"),
    (
        "morph",
        "https://raw.githubusercontent.com/bnjasim/quranic-corpus/master/quranic-corpus-morphology-0.4.txt",
    ),
]:
    if not Path("library", name).exists():
        subprocess.run(["curl", "-fsSL", url, "-o", "library/" + name], check=True)
morph = Path("library/morph").read_text()
(out / "copyright.txt").write_text(morph.split("LOCATION")[0])
grammar = defaultdict(lambda: defaultdict(list))
details = defaultdict(dict)
# Quranic Arabic Corpus Buckwalter root alphabet
letters = dict(zip("AbtvjHxd*rzs$SDTZEgfqklmnhwy", "ابتثجحخدذرزسشصضطظعغفقكلمنهوي"))
# https://corpus.quran.com/java/buckwalter.jsp
letters.update(dict(zip("'>&<}p_YFNKaiu~o^#", "ءأؤإئةـىًٌٍَُِّْٓٔ")))
letters.update(dict(zip('`{:@"[;,.!-+%] ', "ٰٱۣۜ۟۠ۢۥۦ۪ۭۨ۫۬ ")))
def arabic(text):
    return "".join(letters[c] for c in text)

analysis = defaultdict(lambda: defaultdict(list))
for line in morph.splitlines():
    if not line.startswith("("):
        continue
    loc, form, tag, features = line.split("\t")
    s, v, w, i = loc.strip("()").split(":")
    grammar[s + ":" + v][int(w)].append(tag)
    fields = features.split("|")
    lemma = next((f[4:] for f in fields if f.startswith("LEM:")), "")
    traits = []
    for field in fields[1:]:
        if field.startswith(("MOOD:", "PRON:")):
            traits.append(field.split(":")[1])
        elif field.startswith("SP:"):
            traits.append(arabic(field[3:]))
        elif fields[0] == "STEM" and ":" not in field:
            traits.append(field)
    analysis[s + ":" + v][int(w)].append(
        [arabic(form), fields[0], arabic(lemma.rstrip("2")), traits]
    )
    if features.startswith("STEM"):
        root = re.search(r"ROOT:([^|]+)", features)
        details[s + ":" + v][int(w)] = [
            "".join(letters[c] for c in root[1]) if root else "",
            [part for part in features.split("|")[1:] if ":" not in part],
        ]
taj = {
    r["verse_key"]: r["text_uthmani_tajweed"]
    for r in json.load(open("library/taj"))["verses"]
}
total = skips = 0
study = []
for n in range(1, 115):
    rows = []
    chapter = []
    for f in sorted(Path("library").glob(f"words-{n}-*")):
        english = json.loads(f.read_bytes())["verses"]
        urdu = json.loads(f.with_name("urdu-" + f.name).read_bytes())["verses"]
        assert len(english) == len(urdu)
        for verse, translation in zip(english, urdu):
            key = verse["verse_key"]
            assert key == f"{n}:{len(rows) + 1}"
            words = [w for w in verse["words"] if w["char_type_name"] == "word"]
            tags = grammar[key]
            aligned = len(tags) == len(words)
            if not aligned:
                skips += 1
            assert translation["verse_key"] == key
            glosses = [w for w in translation["words"] if w["char_type_name"] == "word"]
            assert len(glosses) == len(words)
            notes = []
            for i, (word, gloss) in enumerate(zip(words, glosses), 1):
                assert word["position"] == gloss["position"] == i, key
                assert word["text_uthmani"] == gloss["text_uthmani"], key
                assert gloss["translation"]["language_name"] == "urdu"
                root, traits = details[key].get(i, ("", [])) if aligned else ("", [])
                # Retain vowel marks and attached particles, omit pause signs.
                form = re.sub(r"[\s\u06d6-\u06dc]", "", word["text_uthmani"])
                notes.append([gloss["translation"]["text"].strip(), root, traits, form])
            chapter.append(notes)
            text = taj[key].split("<span")[0].strip()
            segments = []
            stack = [""]
            valid = True
            for token in re.findall("<[^>]*>|[^<>]+", text):
                if token.startswith("<tajweed"):
                    stack.append(token.split("=")[1][:-1])
                elif token == "</tajweed>":
                    if len(stack) > 1:
                        stack.pop()
                    else:
                        valid = False
                else:
                    segments.append((stack[-1], token))
            if not valid or len(stack) != 1 or "".join(part for rule, part in segments) != re.sub("<[^>]*>", "", text):
                print("Malformed tajweed", key)
                segments = []
            rows.append(
                [
                    segments,
                    [
                        [
                            w["text_uthmani"],
                            w["translation"]["text"],
                            tags[i] if aligned else [],
                            analysis[key][i] if aligned else [],
                        ]
                        for i, w in enumerate(words, 1)
                    ],
                ]
            )
            total += 1
    study.append(chapter)
    (out / f"{n}.bin").write_bytes(
        gzip.compress(json.dumps(rows, ensure_ascii=False).encode(), mtime=0)
    )
print(total, skips)
assert total == 6236
(out / "word-notes.bin").write_bytes(
    gzip.compress(json.dumps(study, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0)
)
