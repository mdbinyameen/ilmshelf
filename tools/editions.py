from pathlib import Path
import json, re, gzip, sqlite3, subprocess
from zipfile import ZipFile
from xml.etree import ElementTree as ET

root = Path("library/research")
root.mkdir(parents=True, exist_ok=True)
dest = Path("public/books")


def fetch(url, filename=None):
    f = root / (filename or url.split("/")[-1])
    if not f.exists():
        tmp = root / (f.name + ".part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", url, "-o", tmp], check=True)
        tmp.replace(f)
    return f


sources = {
    "archive0": ("Musnad Ahmad", "0250", "0241IbnHanbal.Musnad.Shamela0025794-ara1.mARkdown"),
    "archive2": ("Al-Mustadrak", "0425", "0405HakimNaysaburi.Mustadrak.Shamela0002266-ara1"),
    "archive4": ("Mishkat al-Masabih", "0750", "0741KhatibTabrizi.MishkatMasabih.Shamela0008360-ara1"),
    "archive5": ("Musannaf Ibn Abi Shaybah", "0250", "0235IbnAbiShayba.Musannaf.Shamela0009944-ara1"),
}
editions = []


def volume(id, name, chapters, rows):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE readings(number TEXT, urdu TEXT, arabic TEXT)")
    db.executemany(
        "INSERT INTO readings VALUES (?,?,?)",
        [(str(i), ur, ar) for i, (ur, ar) in enumerate(rows, 1)],
    )
    db.commit()
    (Path("public/hadith") / (id + ".bin")).write_bytes(
        gzip.compress(db.serialize(), mtime=0)
    )
    db.close()
    print(name, len(rows), len(chapters))
    return dict(id=id, name=name, count=len(rows), chapters=chapters)


for key, (title, year, code) in sources.items():
    author, work, *_ = code.split(".")
    url = f"https://raw.githubusercontent.com/OpenITI/{year}AH/master/data/{author}/{author}.{work}/{code}"
    s = fetch(url).read_text().split("#META#Header#End#")[1]
    s = re.sub(r"PageV\d+P\d+|ms\d{4,}|@(?:TAG|[A-Z]+)\d*|</?[a-z]+[^<>]*>", "", s)
    rows = []
    chapters = []
    current = []

    def finish():
        if current:
            rows.append(("", "\n\n".join(current)))
            current.clear()

    for line in s.replace("\n~~", " ").splitlines():
        text = re.sub(r"^[#| $]+", "", line).strip()
        if not text or re.fullmatch(r"\[ص: \d+\]", text):
            continue
        # This Musannaf marks books with $, and topics and single reports with |.
        heading = bool(re.match(r"### \$ \d+ - كتاب ", line)) if key == "archive5" else line.startswith("### | ") and (
            key == "archive0" or text.startswith(("كتاب ", "مقدمة ", "باب "))
        )
        if heading:
            finish()
            chapters.append((text[:130], len(rows) + 1))
        elif sum(map(len, current)) > 1800 and not current[-1].endswith("-") and (key != "archive5" or line.startswith("###")):
            finish()
        current.append(text)
    finish()
    if not chapters or chapters[0][1] > 1:
        chapters.insert(0, ("Opening", 1))
    id = "text-" + key
    editions.append(
        dict(
            id=id,
            title=title,
            kind="numbered",
            original=key,
            desc="Arabic · OpenITI · digital sections",
            credit=url,
            vols=[volume(id, "Digital text", chapters, rows)],
        )
    )

epub = fetch(
    "https://github.com/zeeyado/quran-ebook/releases/download/v0.10.0/quran_hafs_kfgqpc_bilin_ar-ur-maududi.epub",
    "tafheem.epub",
)
z = ZipFile(epub)


def xml(name):
    return ET.fromstring(z.read(f"OEBPS/{name}.xhtml"))


notes = {}
for a in xml("endnotes").findall(".//{*}aside"):
    notes[a.attrib["id"]] = "".join(a.itertext()).strip()
assert len(notes) == 6080
q = json.load(open("public/quran/verses.json"))
used = set()
vols = []
names = json.loads(Path("tools/surah-names.json").read_text())
# The first surah of each volume, and one past the last.
volumes = [1, 7, 18, 31, 47, 66, 115]
for vi, (first, end) in enumerate(zip(volumes, volumes[1:]), 1):
    rows = []
    chapters = []
    for n in range(first, end):
        chapters.append((f"{n}. {names[n - 1]}", len(rows) + 1))
        translations = xml(f"chapter-{n}").findall('.//{*}p[@class="translation"]')
        assert len(translations) == len(q[n - 1]), n
        for i, p in enumerate(translations):
            refs = []
            for link in p.findall(".//{*}a"):
                key = link.attrib["href"].split("#")[1]
                refs.append(notes[key])
                used.add(key)
                link.text = " [" + link.text + "] "
            body = "".join(p.itertext()).strip()
            assert body.startswith(f"{n}:{i + 1}")
            rows.append(("\n\n".join([body, *refs]), q[n - 1][i][0]))
    vols.append(volume("text-ur" + str(vi), f"Volume {vi}", chapters, rows))
print("notes", len(used))
assert sum(v["count"] for v in vols) == 6236
editions.insert(
    0,
    dict(
        id="text-tafheem",
        title="Tafheem ul Quran",
        kind="numbered",
        original="tafheem",
        desc="Urdu · 6 volumes · Maududi with notes",
        credit="https://github.com/zeeyado/quran-ebook/releases/tag/v0.10.0",
        vols=vols,
    ),
)
(dest / "editions.json").write_text(json.dumps(editions, ensure_ascii=False))
