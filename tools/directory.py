"""Import public council posts and keep directory metadata separate from answers."""

from html.parser import HTMLParser
from pathlib import Path
import gzip, html, json, re, sqlite3, subprocess, time
from urllib.parse import unquote

base = Path("library/research")
base.mkdir(exist_ok=True, parents=True)
out = Path("public/research")
out.mkdir(exist_ok=True, parents=True)


def fetch(url, name):
    f = base / name
    if not f.exists():
        tmp = base / (name + ".part")
        subprocess.run(
            ["curl", "--max-time", "60", "-fsSL", url, "-o", tmp], check=True
        )
        tmp.replace(f)
        time.sleep(1)
    return f.read_text()


def save(name, data):
    (out / (name + ".bin")).write_bytes(
        gzip.compress(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode(),
            mtime=0,
        )
    )


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.value = []
        self.hide = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.hide += 1
        if tag in ("p", "br", "li", "h2", "h3", "div"):
            self.value.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.hide -= 1

    def handle_data(self, text):
        if not self.hide:
            self.value.append(text)


def clean(s):
    parser = Text()
    parser.feed(s)
    return "\n\n".join(
        t.strip() for t in "".join(parser.value).splitlines() if t.strip()
    )


def british():
    seen = set()
    for n in range(1, 6):
        url = f"https://www.britishfatwacouncil.org/wp-json/wp/v2/posts?per_page=100&page={n}&_fields=id,link,title,content,date,categories"
        for post in json.loads(fetch(url, f"british-{n}.json")):
            if post["id"] in seen:
                continue
            seen.add(post["id"])
            assert post["link"].startswith("https://www.britishfatwacouncil.org/")
            yield (
                "British Fatwa Council · " + str(post["id"]),
                clean(post["title"]["rendered"]),
                clean(post["content"]["rendered"]),
                post["date"][:10] + " · Council post",
                post["link"],
            )


def directory():
    home = "https://islamqa.org/"
    s = fetch(home + "scholars/", "scholars.html")
    names = re.findall(
        r'scholar-directory-card__title" href="https://islamqa.org/scholar/([^"/]+)/">([^<]+)',
        s,
    )
    counts = re.findall(r'scholar-directory-card__meta" href="[^"]+">([^<]+)', s)
    assert len(names) == len(counts) and len(names) > 200
    scholars = [
        [slug, html.unescape(title), count]
        for (slug, title), count in zip(names, counts)
    ]
    urls = {}
    for n in range(1, 21):
        s = fetch(
            home + "sitemap-posts.xml" + ("" if n == 1 else "?page=" + str(n)),
            "posts.xml" if n == 1 else f"posts-{n}.xml",
        )
        for url in re.findall(r"<loc>https://islamqa.org/([^<]+)</loc>", s):
            parts = url.strip("/").split("/")
            if len(parts) != 4 or not parts[2].isdigit():
                continue
            school, source, key, slug = parts
            if school not in ("hanafi", "shafii", "hanbali", "maliki"):
                continue
            urls[url] = [school, source, key, slug]
    rows = list(urls.values())
    with sqlite3.connect(base / "directory.sqlite") as db:
        db.executescript(
            "DROP TABLE IF EXISTS scholars; DROP TABLE IF EXISTS listing; CREATE TABLE scholars(slug TEXT PRIMARY KEY,name TEXT,reported TEXT); CREATE TABLE listing(school TEXT,source TEXT,reference TEXT,slug TEXT);"
        )
        db.executemany("INSERT INTO scholars VALUES(?,?,?)", scholars)
        db.executemany("INSERT INTO listing VALUES(?,?,?,?)", rows)
    print("Directory", len(rows), len(scholars))
    save("directory", [scholars, rows])


if __name__ == "__main__":
    directory()
