"""Build IlmShelf's offline search index.

The index holds no book text. It says where each passage starts, and passage-text.js
reads the words from the book itself.
"""
from collections import Counter, defaultdict
import gzip
import json
from pathlib import Path
import re
import sqlite3
import unicodedata
import numpy as np
from tokenizers import Tokenizer
from search_format import write_terms

PUBLIC = Path("public")
CACHE = Path("library/hybrid")
OUT = PUBLIC / "hybrid"
DIM = 96
SHARDS = 512
BLOCK = 256
STEP = 92
LENGTH = 105

def json_file(path):
    return json.loads(path.read_bytes())

def zip_json(path, value):
    path.write_bytes(gzip.compress(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), compresslevel=4, mtime=0))

def fold(text):
    text = unicodedata.normalize("NFKD", text)
    text = re.sub("[\u0640\u064b-\u065f\u0670\u200b-\u200f]", "", text)
    text = text.translate(str.maketrans("ٱيىكه۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "اییکہ01234567890123456789"))
    return " ".join(text.lower().split())

def terms(text):
    return re.findall(r"[^\W_]+", fold(text))

def bucket(token):
    value = 0
    for c in token.encode("utf-8"):
        value = (31 * value + c) % SHARDS
    return value

def passages(text):
    words = text.split()
    for start in range(0, len(words), STEP):
        yield " ".join(words[start:start + LENGTH])

def write_refs():
    """Link hadith passages to research records, so meaning can find them too."""
    start = json.loads(gzip.decompress((PUBLIC / "research/bounds.bin").read_bytes()))["Hadith"][0]
    end = json.loads(gzip.decompress((PUBLIC / "research/bounds.bin").read_bytes()))["Hadith"][1]
    refs = {}
    for packet in range(start // 64, end // 64 + 1):
        rows = json.loads(gzip.decompress((PUBLIC / f"research/{packet}.bin").read_bytes()))
        for slot, row in enumerate(rows):
            if row[0] == "Hadith" and " · §" not in row[1]:
                title, number = row[1].rsplit(" · ", 1)
                refs.setdefault(title, []).append([packet * 64 + slot, number])
    books = json_file(PUBLIC / "books/catalog.json")
    titles = {book["title"]: book["id"] for book in books if book["kind"] == "numbered"}
    zip_json(OUT / "refs.bin", {titles[t]: rows for t, rows in refs.items() if t in titles})

def records(books):
    quran = json_file(PUBLIC / "quran/verses.json")
    for b, book in enumerate(books):
        kind = book["kind"]
        book_id = book["id"]
        if kind in ("quran", "digital"):
            for n, chapter in enumerate(quran, 1):
                if kind == "quran":
                    for a, translations in enumerate(chapter, 1):
                        for part, translation in enumerate(translations):
                            yield b, 0, n, a, f"{n}:{a}", translation, False, part
                else:
                    path = PUBLIC / "tafsir/text" / f"{n}.bin"
                    for group in json.loads(gzip.decompress(path.read_bytes())):
                        a = group["first"]
                        vi = next((i for i, vol in enumerate(book["vols"])
                                   if any(c[1] == n and (c[2] if len(c) > 2 else 1) <= a <= (c[3] if len(c) > 3 else 999)
                                          for c in vol["chapters"])), None)
                        if vi is not None:
                            yield b, vi, n, a, f"{n}:{a}", group["text"], False, 0
            continue
        if kind == "facsimile":
            path = PUBLIC / "books" / (book_id + ".bin")
            for p, text in enumerate(json.loads(gzip.decompress(path.read_bytes())), 1):
                yield b, 0, p, 0, f"PDF page {p}", text, True, 0
            continue
        english_path = PUBLIC / "research" / f"eng-{book_id}.bin"
        english = json.loads(gzip.decompress(english_path.read_bytes())) if english_path.exists() else {}
        for vi, vol in enumerate(book["vols"]):
            folder = {"imported":"books", "tafsir":"tafsir"}.get(kind, "hadith")
            path = PUBLIC / folder / (vol["id"] + ".bin")
            db = sqlite3.connect(":memory:")
            try:
                db.deserialize(gzip.decompress(path.read_bytes()))
                if kind in ("imported", "tafsir"):
                    columns = {col[1] for col in db.execute("pragma table_info(readings)")}
                    method = "method" if "method" in columns else "ocr" if "ocr" in columns else "''"
                    for page, text, provenance in db.execute(f"SELECT page,text,{method} FROM readings"):
                        scanned = "ocr" in str(provenance).lower() or (kind == "tafsir" and vol.get("lang") == "ur")
                        label = f"Flipbook p. {page}" if vol.get("onlinePages") else f"PDF page {page}"
                        yield b, vi, page, 0, label, text, scanned, 0
                else:
                    for page, ref, ur, ar in db.execute("SELECT rowid,number,urdu,arabic FROM readings"):
                        label = f"Hadith {ref}" if kind == "numbered" and not book.get("original") else                                 f"Section {ref}" if kind == "numbered" else f"PDF page {ref}"
                        for part, text in enumerate((english.get(str(ref)), ar, ur)):
                            if text:
                                yield b, vi, page, 0, label, text, kind == "scan", part
            finally:
                db.close()

def weights():
    file = CACHE / "model.safetensors"
    with file.open("rb") as f:
        size = int.from_bytes(f.read(8), "little")
        header = json.loads(f.read(size))["embeddings"]
    full = np.memmap(file, dtype="<f4", mode="r", offset=8 + size + header["data_offsets"][0],
                     shape=tuple(header["shape"]))
    raw = np.ascontiguousarray(full[:, :DIM])
    ceiling = np.max(np.abs(raw), axis=1)
    scale = np.maximum(ceiling, 1e-10) / 127
    return np.rint(raw / scale[:, None]).clip(-127, 127).astype(np.int8), scale.astype("<f4")

def write_model(model, scale, used):
    """Keep the word pieces that this library or a question in English, Urdu or Arabic can need."""
    tokenizer = json_file(CACHE / "tokenizer.json")
    vocabulary = tokenizer["model"]["vocab"]
    common = set(Path("tools/english-words.txt").read_text().split())
    arabic = re.compile("[\u0600-\u06ff\u0750-\u077f]")
    latin = re.compile("[!-~]*")

    def wanted(i, piece):
        word = piece.removeprefix("\u2581").lower()
        return (i < 2 or used[i] or bool(arabic.search(piece))
                or bool(latin.fullmatch(word)) and (len(word) < 5 or word in common))

    kept = [i for i, (piece, _) in enumerate(vocabulary) if wanted(i, piece)]
    tokenizer["model"]["vocab"] = [vocabulary[i] for i in kept]
    (OUT / "tokenizer.json").write_text(json.dumps(tokenizer, ensure_ascii=False, separators=(",", ":")))
    model[kept].tofile(OUT / "tokens.i8")
    scale[kept].tofile(OUT / "scales.f32")
    return len(kept)

def pack_vectors(vectors):
    """Four bits for each number: 0 to 14 stand for -7 to 7 steps, two numbers to a byte."""
    steps = np.maximum(np.quantile(np.abs(vectors[::7]), 0.995, axis=0) / 7, 1e-9).astype("<f4")
    levels = (np.rint(vectors / steps).clip(-7, 7) + 7).astype(np.uint8)
    (levels[:, ::2] | levels[:, 1::2] << 4).tofile(OUT / "passages.i4")
    return [float(step) for step in steps]

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for stale in OUT.iterdir():
        if stale.name not in ("MODEL-CARD.md", "MODEL2VEC-LICENSE.txt"):
            stale.unlink()
    books = []
    for name in ("catalog", "editions", "kalamullah"):
        path = PUBLIC / "books" / (name + ".json")
        if path.exists():
            books.extend(json_file(path))
    excluded = set(json_file(Path("excluded-editions.json")))
    books = [book for book in books if book["id"] not in excluded]
    model, scale = weights()
    used = np.zeros(len(scale), dtype=bool)
    tokenizer = Tokenizer.from_file(str(CACHE / "tokenizer.json"))
    postings = [defaultdict(list) for _ in range(SHARDS)]
    locations, lengths, parts, block, vectors = [], [], [], [], []
    unique, count = set(), 0

    def flush():
        for encoded in tokenizer.encode_batch(block, add_special_tokens=False):
            ids = np.asarray([n for n in encoded.ids[:512] if n > 1], dtype=np.int32)
            used[ids] = True
            vector = (model[ids] * scale[ids, None]).sum(axis=0)
            norm = np.linalg.norm(vector)
            vectors.append((vector / norm if norm else vector).astype(np.float32))
        block.clear()

    for b, vi, page, ayah, label, text, scanned, part in records(books):
        if not text or not str(text).strip():
            continue
        for number, chunk in enumerate(passages(str(text))):
            normalized = fold(chunk)
            identity = (b, vi, page, ayah, normalized)
            if not normalized or identity in unique:
                continue
            unique.add(identity)
            token_counts = Counter(terms(chunk))
            if not token_counts:
                continue
            for token, tf in token_counts.items():
                postings[bucket(token)][token].extend((count, min(tf, 255)))
            lengths.append(sum(token_counts.values()))
            locations.append([b, vi, page, ayah, label, scanned])
            parts.append(number << 2 | part)
            block.append(chunk)
            count += 1
            if len(block) == BLOCK:
                flush()
    if block:
        flush()

    for i, shard in enumerate(postings):
        write_terms(OUT / f"terms-{i}.bin", shard)
    zip_json(OUT / "locations.bin", locations)
    if max(parts) > 65535:
        raise ValueError("A page is too long for the index")
    np.asarray(parts, dtype="<u2").tofile(OUT / "parts.u16")
    np.asarray(lengths, dtype="<u2").tofile(OUT / "lengths.u16")
    steps = pack_vectors(np.stack(vectors))
    kept = write_model(model, scale, used)
    metadata = {"model": "minishlab/potion-multilingual-128M", "format": 2, "dim": DIM, "steps": steps,
                "step": STEP, "length": LENGTH, "shards": SHARDS, "count": count, "tokens": kept,
                "average": float(np.mean(lengths)), "books": [book["id"] for book in books]}
    (OUT / "index.json").write_text(json.dumps(metadata))
    write_refs()
    print(f"{count:,} indexed passages across {len(books)} book entries", flush=True)

if __name__ == "__main__":
    main()
