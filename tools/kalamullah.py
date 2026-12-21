"""Import PDFs linked by archived Kalamullah shelves into the offline book catalog."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sqlite3
import subprocess
import zipfile
from urllib.parse import quote, unquote, urljoin, urlsplit

import pymupdf


ROOT = Path("library/kalamullah")
OUT = Path("public/books")
BASE = "https://www.kalamullah.com/"
ARCHIVE = "https://web.archive.org/web/20240520000513id_/"
SHELVES = {
    "learning-arabic": "Arabic grammar",
    "al-quran": "Quran studies",
    "hadith": "Hadith studies",
    "fataawaa": "Fatwas",
    "aqeedah": "Aqeedah",
}
NAVIGATION = {
    "index", "quran", "books", "lectures", "videos", "contact", "aqeedah",
    "manhaj", "sects", "innovations", "family", "knowledge", "misc", "current-affairs",
    "brothers", "sisters", "hearts", "personality", "new-muslims", "non-muslims",
    "arabic", "worship", "youth", "quran-explorer", "secrets", "advice-book-allah", "studying-the-quran",
}
HOSTS = {"www.kalamullah.com", "kalamullah.com"}


class Links(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.hrefs = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            href = dict(attrs).get("href")
            if href:
                self.hrefs.append(href)


def fetch(url, path, max_mb):
    if path.is_file():
        return True
    tmp = path.with_suffix(path.suffix + ".part")
    result = subprocess.run(["curl", "-fsSL", "--connect-timeout", "7",
                             "--max-time", "40", "--max-filesize", str(max_mb * 1024**2),
                             url, "-o", str(tmp)], capture_output=True)
    if result.returncode == 0 and tmp.stat().st_size > 0:
        tmp.replace(path)
        return True
    tmp.unlink(missing_ok=True)
    return False


def snapshot(path):
    return fetch(ARCHIVE + BASE + quote(path), ROOT / path, 4)


def normalized(href, page):
    parsed = urlsplit(urljoin(BASE + page, href))
    if parsed.scheme not in ("http", "https") or parsed.username:
        return None
    return parsed._replace(scheme="https", path=quote(unquote(parsed.path)),
                           fragment="").geturl()


def inventory():
    tasks = {}
    missing = []
    for page, category in SHELVES.items():
        filename = page + ".html"
        if not snapshot(filename):
            missing.append(filename)
            continue
        pages = [filename]
        content = (ROOT / filename).read_text(errors="replace").split('id="colNormal"',1)[-1]
        for href in Links(content).hrefs:
            url = normalized(href, filename)
            if not url:
                continue
            parsed = urlsplit(url)
            p = Path(unquote(parsed.path))
            if (parsed.hostname in HOSTS and p.suffix == ".html" and p.stem not in NAVIGATION
                    and p.stem not in SHELVES and len(p.parts) == 2):
                pages.append(p.name)
        with ThreadPoolExecutor(max_workers=6) as pool:
            results = list(pool.map(snapshot, dict.fromkeys(pages)))
        for current, ok in zip(dict.fromkeys(pages), results):
            if not ok:
                missing.append(current)
                continue
            for href in Links((ROOT / current).read_text(errors="replace")).hrefs:
                url = normalized(href, current)
                if not url:
                    continue
                f = Path(unquote(urlsplit(url).path))
                if f.suffix.lower() in (".pdf", ".zip", ".epub", ".rar"):
                    if f.suffix.lower() in (".zip", ".rar") and re.search("audio|video|mp3", str(f), re.I):
                        continue
                    tasks.setdefault(url, (category, filename))
    return tasks, missing


def download(task):
    url, _ = task
    parsed = urlsplit(url)
    suffix = Path(parsed.path).suffix.lower()
    key = hashlib.sha256(url.encode()).hexdigest()[:18]
    path = ROOT / "files" / (key + suffix)
    is_catalog_site = parsed.hostname in HOSTS
    candidates = ([ARCHIVE + url, ARCHIVE + url.replace("https:", "http:", 1)]
                  if is_catalog_site else [url])
    for candidate in candidates:
        if fetch(candidate, path, 300):
            with path.open("rb") as header:
                if suffix != ".pdf" or b"%PDF-" in header.read(1024):
                    return url, path
            path.unlink(missing_ok=True)
    return url, None


def clean(text):
    text = re.sub(r"[\u0000-\u0008\u000e-\u001f]", "", text)
    return text.strip() if text.count("\ufffd") <= len(text) * .05 else ""


def import_pdf(path, url, category, title, key, central):
    with pymupdf.open(path) as doc:
        if not doc.is_pdf or doc.needs_pass or not doc.page_count:
            return None
        try:
            metadata_title = (doc.metadata.get("title") or "").strip()
        except ValueError:
            metadata_title = ""
        if (not re.search(r"vol(?:ume)?[. -]*[0-9IVX]", title, re.I)
                and 15 < len(metadata_title) < 115
                and not re.search(r"pdf|microsoft|\.doc|untitled|scan|kalamullah", metadata_title, re.I)):
            title = metadata_title
        count = doc.page_count
        toc = [["Page 1", 1]]
        for depth, text, page in doc.get_toc():
            if depth <= 2 and 1 <= page <= count and text.strip():
                toc.append([text.strip(), page])
        if len(toc) == 1:
            toc += [[f"Page {n}", n] for n in range(26, count + 1, 25)]
        rows = [(page.number + 1, clean(page.get_text())) for page in doc]

    if url == TIMELINE and not rows[0][1]:
        rows[0] = (1, "Timeline of the Life of the Prophet")
    ocr_path = ROOT / "ocr" / (key + ".jsonl")
    recognized = {}
    if ocr_path.is_file():
        for line in ocr_path.read_text().splitlines():
            entry = json.loads(line)
            recognized[entry["page"]] = clean(entry["text"])
    rows = [(page, ((text + "\n" + recognized[page]).strip() if page in recognized else text))
            for page, text in rows]
    modes = {page for page, text in rows if recognized.get(page)}

    return store_book(rows, modes, url, category, title, key, count, toc, central)


def store_book(rows, modes, url, category, title, key, count, toc, central, label=None):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE readings (page INTEGER PRIMARY KEY, text TEXT NOT NULL, method TEXT NOT NULL)")
    db.executemany("INSERT INTO readings VALUES (?,?,?)",
                   ((p, t, "ocr" if p in modes else "text") for p, t in rows))
    db.commit()
    with (OUT / (key + ".bin")).open("wb") as output:
        output.write(gzip.compress(db.serialize(), compresslevel=5, mtime=0))
    db.close()

    found = sum(bool(re.search(r"[^\W\d_]", text)) for _, text in rows)
    central.execute("INSERT INTO books VALUES (?,?,?,?,?,?)", (key, title, category, url, count, found))
    central.executemany("INSERT INTO pages VALUES (?,?,?)", ((key, page, text) for page, text in rows))
    central.executemany("INSERT INTO lookup VALUES (?,?,?,?)",
                        ((key, title, page, text) for page, text in rows if text))
    rtl = sum(len(re.findall("[\u0600-\u06ff]", text)) for _, text in rows)
    latin = sum(len(re.findall("[A-Za-z]", text)) for _, text in rows)
    return {"id": key, "title": title, "kind": "imported", "collection": category,
            "desc": label or f"{category} · {found} of {count} searchable pages",
            "vols": [{"id": key, "name": category, "first": 1, "count": count,
                      "chapters": sorted(toc, key=lambda row: row[1]),
                      "url": url, "lang": "ar" if rtl > latin else "en"}]}


TIMELINE = "https://islamicbulletin.org/en/ebooks/prophet/time-line.pdf"

def extra_sources():
    return json.loads(Path(__file__).with_name("kalamullah-extra.json").read_text())

def import_flipbook(central, catalog):
    toc_file = ROOT / "aya-by-aya-toc.html"
    if not toc_file.is_file():
        return catalog
    title = "Al-Quran with Tajweed Aya by Aya"
    key = "kl-aya-by-aya"
    base = "https://islamicbulletin.org/en/ebooks/quran/Quran_AyabyAya/"
    source = toc_file.read_text(encoding="utf-8-sig")
    # The publisher provides a contents listing. The actual reader pages stay online.
    import html
    chapters = [[html.unescape(name.strip()), int(page)]
                for page, name in re.findall(r'href="\.\./(\d+)/">([^<>]+)</a>', source)
                if not name.strip().isdigit()]
    chapters = sorted(dict.fromkeys((page, name) for name, page in chapters if 1 <= page <= 640), key=lambda chapter: chapter[0])
    if not chapters:
        return catalog
    names = {}
    for page, name in chapters:
        names.setdefault(page, []).append(name)
    rows = [(i,"\n".join(names.get(i, []))) for i in range(1,641)]
    if any(book["id"] == key for book in catalog):
        for table, column in [("lookup","book"),("pages","book"),("books","id")]:
            central.execute(f"DELETE FROM {table} WHERE {column}=?", (key,))
        catalog = [book for book in catalog if book["id"] != key]
    book = store_book(rows, set(), base + "index.html", "Tajweed", title, key, 640,
                      [[name,page] for page,name in chapters], central,
                      label="Tajweed · Searchable contents · Online edition")
    book["vols"][0]["onlinePages"] = base
    catalog.append(book)
    return catalog


def import_extras(central, catalog):
    tracked = {book["id"] for book in catalog}
    for url, category, title, scans in extra_sources():
        digest = hashlib.sha256(url.encode()).hexdigest()[:18]
        path = ROOT / "files" / (digest + ".pdf")
        key = "kl-" + digest
        if not path.is_file():
            print("Unavailable:", title, flush=True)
            continue
        if key in tracked:
            for table, column in [("lookup","book"),("pages","book"),("books","id")]:
                central.execute(f"DELETE FROM {table} WHERE {column}=?", (key,))
            catalog = [book for book in catalog if book["id"] != key]
        book = import_pdf(path, url, category, title, key, central)
        if not book:
            print("Unable to index:", title, flush=True)
            continue
        book["title"] = title
        central.execute("UPDATE books SET title=? WHERE id=?", (title,key))
        if scans:
            folder = OUT / key
            folder.mkdir(exist_ok=True)
            with pymupdf.open(path) as document:
                for page in document:
                    destination = folder / f"{page.number + 1}.jpg"
                    if not destination.exists():
                        ratio = 1100 / page.rect.width
                        page.get_pixmap(matrix=pymupdf.Matrix(ratio,ratio), colorspace=pymupdf.csGRAY).save(destination, jpg_quality=80)
            book["vols"][0]["scanPath"] = "/books/" + key
        catalog.append(book)
        print(book["title"], book["desc"], flush=True)
    return import_flipbook(central, catalog)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extras-only", action="store_true", help="Update the extra books from cached PDFs")
    parser.add_argument("--aqeedah-only", action="store_true", help="Fetch direct Aqeedah PDF links")
    parser.add_argument("--fatwas-only", action="store_true", help="Fetch files linked directly from the Fataawaa page")
    parser.add_argument("--mirrors-only", action="store_true", help="Fetch known archive mirrors without indexing")
    parser.add_argument("--index-only", action="store_true", help="Use inventoried links and cached downloads")
    args = parser.parse_args()
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT / "files").mkdir(exist_ok=True)
    if args.extras_only:
        catalog_file = OUT / "kalamullah.json"
        with sqlite3.connect(ROOT / "books.sqlite") as central:
            catalog = import_extras(central, json.loads(catalog_file.read_text()))
        catalog_file.write_text(json.dumps(catalog, ensure_ascii=False))
        return
    manifest = ROOT / "inventory.json"
    mirrors = {
        f"https://archive.org/download/{item}/{quote(file)}": (category, "Public mirror")
        for item, file, category in json.loads(Path(__file__).with_name("kalamullah-mirrors.json").read_text())
    }
    fatwa_page = ROOT / "fataawaa.html"
    fatwa_links = {}
    if fatwa_page.exists():
        content = fatwa_page.read_text(errors="replace").split('id="colNormal"', 1)[-1]
        for href in Links(content).hrefs:
            url = normalized(href, fatwa_page.name)
            if url and urlsplit(url).path.lower().endswith(".pdf"):
                fatwa_links[url] = ("Fatwas", fatwa_page.name)
    aqeedah_page = ROOT / "aqeedah.html"
    aqeedah_links = {}
    if aqeedah_page.is_file():
        content = aqeedah_page.read_text(errors="replace").split('id="colNormal"', 1)[-1]
        for href in Links(content).hrefs:
            url = normalized(href, aqeedah_page.name)
            if url and urlsplit(url).path.lower().endswith(".pdf"):
                aqeedah_links[url] = ("Aqeedah", aqeedah_page.name)
    if args.aqeedah_only:
        with ThreadPoolExecutor(max_workers=10) as pool:
            files = dict(pool.map(download, aqeedah_links.items()))
        print(f"{sum(bool(p) for p in files.values())} of {len(files)} linked Aqeedah PDFs recovered.", flush=True)
        return
    if args.fatwas_only:
        with ThreadPoolExecutor(max_workers=5) as pool:
            files = dict(pool.map(download, fatwa_links.items()))
        print(f"{sum(bool(p) for p in files.values())} of {len(files)} linked fatwa PDFs recovered.", flush=True)
        return
    if args.mirrors_only:
        with ThreadPoolExecutor(max_workers=6) as pool:
            files = dict(pool.map(download, mirrors.items()))
        print(f"{sum(bool(p) for p in files.values())} of {len(files)} mirror files downloaded.", flush=True)
        return
    mirrors[TIMELINE] = ("Prophetic history", "Islamic Bulletin")
    if args.index_only:
        tasks, missing = json.loads(manifest.read_text())
        tasks.update(mirrors)
        tasks.update(fatwa_links)
        tasks.update(aqeedah_links)
        missing = [page for page in missing if not (ROOT / page).exists()]
        files = {}
        for url in tasks:
            key = hashlib.sha256(url.encode()).hexdigest()[:18]
            files[url] = next((ROOT / "files").glob(key + ".*"), None)
    else:
        tasks, missing = inventory()
        manifest.write_text(json.dumps([tasks, missing], ensure_ascii=False, indent=2))
        tasks.update(mirrors)
        print(f"{len(tasks)} file links, {len(missing)} unavailable catalog pages", flush=True)
        with ThreadPoolExecutor(max_workers=12) as pool:
            files = dict(pool.map(download, tasks.items()))

    OUT.mkdir(parents=True, exist_ok=True)
    central = sqlite3.connect(ROOT / "books.sqlite")
    central.executescript("""
        DROP TABLE IF EXISTS books;
        DROP TABLE IF EXISTS pages;
        DROP TABLE IF EXISTS lookup;
        CREATE TABLE books(id TEXT PRIMARY KEY,title TEXT,category TEXT,url TEXT,pages INTEGER,searchable INTEGER);
        CREATE TABLE pages(book TEXT,page INTEGER,text TEXT, PRIMARY KEY(book,page));
        CREATE VIRTUAL TABLE lookup USING fts5(book UNINDEXED,title,page UNINDEXED,text);
    """)
    catalog, unavailable, skipped = [], [], []
    seen = set()
    for url, (category, _) in tasks.items():
        path = files.get(url)
        if not path or path.suffix == ".part":
            unavailable.append(url)
            continue
        stem = Path(unquote(urlsplit(url).path)).stem.removesuffix("_text").replace("_", " ")
        if url == TIMELINE:
            stem = "Timeline of the Life of the Prophet"
        try:
            if path.suffix == ".pdf":
                documents = [(path, stem, "kl-" + path.stem)]
            elif path.suffix == ".zip":
                documents = []
                with zipfile.ZipFile(path) as bundle:
                    for entry in bundle.infolist():
                        if not entry.filename.lower().endswith(".pdf") or entry.file_size > 300 * 1024**2:
                            continue
                        name = Path(entry.filename).stem
                        key = hashlib.sha256((url + "|" + entry.filename).encode()).hexdigest()[:18]
                        child = ROOT / "files" / ("extracted-" + key + ".pdf")
                        if not child.exists():
                            child.write_bytes(bundle.read(entry))
                        documents.append((child, name, "kl-" + key))
            else:
                documents = []
            if not documents:
                skipped.append(url)
            for pdf_path, title, key in documents:
                digest = hashlib.sha256(pdf_path.read_bytes()).hexdigest()
                if digest in seen:
                    continue
                seen.add(digest)
                source = ARCHIVE + url if urlsplit(url).hostname in HOSTS else url
                book = import_pdf(pdf_path, source, category, title, key, central)
                if book:
                    if url == TIMELINE:
                        name = "islamic-bulletin-timeline.png"
                        with pymupdf.open(pdf_path) as poster:
                            poster[0].get_pixmap(matrix=pymupdf.Matrix(3,3)).save(OUT / name)
                        book["title"] = stem
                        book["vols"][0]["poster"] = "/books/" + name
                    catalog.append(book)
                else:
                    skipped.append(url)
        except (RuntimeError, ValueError, TypeError, zipfile.BadZipFile):
            skipped.append(url)
    catalog = import_extras(central, catalog)
    central.commit()
    central.close()
    (OUT / "kalamullah.json").write_text(json.dumps(catalog, ensure_ascii=False))
    report = {"linked": len(tasks), "downloaded": sum(bool(p) for p in files.values()),
              "indexed": len(catalog), "unavailable": unavailable,
              "downloaded_not_indexed": skipped, "unavailable_catalog_pages": sorted(set(missing))}
    (ROOT / "coverage.json").write_text(json.dumps(report, indent=2, ensure_ascii=False))
    print({k:v if isinstance(v,int) else len(v) for k,v in report.items()}, flush=True)


if __name__ == "__main__":
    main()
