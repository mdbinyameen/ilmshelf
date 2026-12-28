"""Packs the selected hadith of HadeethEnc.com, word for word as published.

A title or text that tools/text-corrections.json lists as wrong is left empty.

public/hadith/selected/<language>.bin is compressed JSON: the version, and a row for every report
[id, title, text, explanation, lessons, grade, reference, Arabic only where it differs from ar.bin].
topics.bin holds the reports of every topic, the topic names, and the reports that suit Today.
"""
import csv, gzip, html, json, re, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from corrections import hide_selected

root = Path("library/hadeethenc")
out = Path("public/hadith/selected")
site = "https://hadeethenc.com/"
# Arabic is first because every other language is compared with it.
languages = ["ar", *dict.fromkeys(row["lang"] for row in json.loads(Path("tools/translations.json").read_text()))]
# The same words as NEEDS_CONTEXT in endless-feed.js, looked up in the English text.
needs_context = re.compile(re.search(r"NEEDS_CONTEXT = /(.+)/i;", Path("endless-feed.js").read_text())[1], re.I)

def download(url, dest):
    if not dest.exists():
        part = dest.with_suffix(dest.suffix + ".part")
        subprocess.run(["curl", "--retry", "5", "--retry-all-errors", "-m", "180", "-fsSL", url, "-o", part], check=True)
        part.replace(dest)
    return dest

def read(language):
    with download(f"{site}en/browse/download/{language}/csv", root / f"{language}.csv").open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.reader(file))
    start = next(i for i, row in enumerate(rows) if row[0] == "id")
    version = re.search(r"\((v[\d.]+)\)", rows[0][0])[1]
    # A few texts hold &lt; and &apos; where the publisher means the sign itself.
    return version, [{name: html.unescape(text).replace("\r\n", "\n").strip() for name, text in zip(rows[start], row)} for row in rows[start + 1:]]

def roots(language):
    return json.loads(download(f"{site}api/v1/categories/roots/?language={language}", root / f"topics-{language}.json").read_text())

def members(topic):
    page = json.loads(download(f"{site}api/v1/hadeeths/list/?language=ar&category_id={topic}&page=1&per_page=5000", root / f"topic-{topic}.json").read_text())
    assert len(page["data"]) == int(page["meta"]["total_items"]), topic
    return [int(row["id"]) for row in page["data"]]

def write(name, value):
    data = gzip.compress(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0)
    (out / f"{name}.bin").write_bytes(data)
    print(f"{name}: {len(data) // 1024} KB")

if __name__ == "__main__":
    root.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    csv.field_size_limit(10**9)
    with ThreadPoolExecutor(3) as pool:
        editions = dict(zip(languages, pool.map(read, languages)))
        names = dict(zip(languages, pool.map(roots, languages)))
        topics = [row["id"] for row in names["ar"]]
        reports = dict(zip(topics, pool.map(members, topics)))
    arabic = {row["id"]: row for row in editions["ar"][1]}
    for language, (version, rows) in editions.items():
        assert len({row["id"] for row in rows}) == len(rows) > 200, language
        for row in rows:
            assert row["hadith_text"] and row["title"] and row["grade"] and row["id"] in arabic, (language, row["id"])
        packed = []
        for row in hide_selected(language, rows):
            own = row.get("hadith_text_ar", "")
            packed.append([int(row["id"]), *(row[name] for name in ("title", "hadith_text", "explanation", "benefits", "grade", "takhrij")),
                           *([own] if own and own != arabic[row["id"]]["hadith_text"] else [])])
        write(language, {"version": version, "rows": packed})
    # Today shows short reports without their explanation: sound or good, on virtues and manners, and clear on their own.
    feed = [int(row["id"]) for row in editions["en"][1] if arabic[row["id"]]["grade"] in ("صحيح", "حسن")
            and int(row["id"]) in set(reports["5"]) and len(row["hadith_text"]) <= 420 and not needs_context.search(row["hadith_text"])]
    write("topics", {"reports": reports, "names": {language: {row["id"]: row["title"] for row in rows} for language, rows in names.items()}, "feed": feed})
    print(len(feed), "for Today")
