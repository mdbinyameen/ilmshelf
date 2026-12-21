import json, subprocess, concurrent.futures
from pathlib import Path


def get(n):
    page = 1
    while True:
        p = Path(f"library/words-{n}-{page}")
        if not p.exists():
            subprocess.run(
                [
                    "curl",
                    "-fsSL",
                    "--retry",
                    "3",
                    "--max-time",
                    "45",
                    f"https://api.quran.com/api/v4/verses/by_chapter/{n}?words=true&word_fields=text_uthmani&per_page=300&page={page}",
                    "-o",
                    str(p),
                ],
                check=True,
            )
        page = json.loads(p.read_bytes())["pagination"]["next_page"]
        if not page:
            break


with concurrent.futures.ThreadPoolExecutor(4) as t:
    list(t.map(get, range(1, 115)))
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
for line in morph.splitlines():
    if not line.startswith("("):
        continue
    loc, form, tag, features = line.split("\t")
    s, v, w, i = loc.strip("()").split(":")
    grammar[s + ":" + v][int(w)].append(tag)
taj = {
    r["verse_key"]: r["text_uthmani_tajweed"]
    for r in json.load(open("library/taj"))["verses"]
}
total = skips = 0
for n in range(1, 115):
    rows = []
    for f in sorted(Path("library").glob(f"words-{n}-*")):
        for verse in json.loads(f.read_bytes())["verses"]:
            key = verse["verse_key"]
            assert key == f"{n}:{len(rows) + 1}"
            words = [w for w in verse["words"] if w["char_type_name"] == "word"]
            tags = grammar[key]
            aligned = len(tags) == len(words)
            if not aligned:
                skips += 1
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
                        ]
                        for i, w in enumerate(words, 1)
                    ],
                ]
            )
            total += 1
    (out / f"{n}.bin").write_bytes(
        gzip.compress(json.dumps(rows, ensure_ascii=False).encode(), mtime=0)
    )
print(total, skips)
assert total == 6236
