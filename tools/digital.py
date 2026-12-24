"""Build a separately attributed, verse-based Ibn Kathir reader."""

import concurrent.futures
import gzip
import json
import random
import subprocess
import time
from pathlib import Path

root = Path("library/tafsir/digital")
root.mkdir(exist_ok=True, parents=True)
base = "https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir/en-tafisr-ibn-kathir/"


def fetch(n):
    path = root / f"{n}.json"
    if not path.exists():
        tmp = path.with_suffix(".part")
        command = [
            "curl", "--fail", "--silent", "--show-error", "--location",
            "--retry", "8", "--retry-all-errors", "--retry-delay", "10",
            "--retry-max-time", "300", "--connect-timeout", "30",
            "--max-time", "180", base + path.name, "--output", str(tmp),
        ]
        for attempt in range(1, 9):
            try:
                subprocess.run(command, check=True)
                json.loads(tmp.read_bytes())
                tmp.replace(path)
                break
            except (subprocess.CalledProcessError, json.JSONDecodeError) as error:
                tmp.unlink(missing_ok=True)
                if attempt == 8:
                    raise RuntimeError(f"Could not download Tafsir chapter {n} after {attempt} attempts") from error
                time.sleep(min(60, attempt * 5 + random.uniform(0, 3)))
    return json.loads(path.read_bytes())


def build():
    out = Path("public/tafsir/text")
    out.mkdir(parents=True, exist_ok=True)
    reading = Path("library/tafsir/reading")
    reading.mkdir(parents=True, exist_ok=True)
    counts = []
    total = 0
    with (
        concurrent.futures.ThreadPoolExecutor(1) as pool,
        (reading / "Ibn-Kathir.txt").open("w") as file,
    ):
        file.write(
            "TAFSIR IBN KATHIR (ABRIDGED)\nEnglish and Arabic · Digital reading edition\nSource: https://github.com/spa5k/tafsir_api/tree/main/tafsir/en-tafisr-ibn-kathir\nGrouped by verse. Pagination, wording and notes differ from the printed edition.\n\n"
        )
        for n, chapter in enumerate(pool.map(fetch, range(1, 115)), 1):
            groups = []
            for i, r in enumerate(chapter, 1):
                assert (
                    int(r["surah"]) == n and int(r["ayah"]) == i and r["text"].strip()
                )
                text = r["text"].strip()
                if groups and groups[-1]["text"] == text:
                    groups[-1]["last"] = i
                else:
                    groups.append(dict(first=i, last=i, text=text))
            for g in groups:
                label = str(g["first"]) + (
                    "–" + str(g["last"]) if g["last"] != g["first"] else ""
                )
                file.write(f"\nSurah {n} · Ayah {label}\n\n{g['text']}\n\n")
            counts.append(len(chapter))
            total += len(groups)
            (out / f"{n}.bin").write_bytes(
                gzip.compress(json.dumps(groups, ensure_ascii=False).encode(), mtime=0)
            )
    assert len(counts) == 114 and sum(counts) == 6236
    (out / "counts.json").write_text(json.dumps(counts))
    (reading / "Page-6472.txt").write_bytes(Path("tools/6472.txt").read_bytes())
    print(len(counts), sum(counts), total)


if __name__ == "__main__":
    build()
