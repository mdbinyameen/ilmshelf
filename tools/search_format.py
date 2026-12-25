"""Read and write the compact word lists of the search index. hybrid-format.js reads the same files.

A shard is gzip over: two little-endian u32 sizes (words, then numbers), the sorted
words split by newlines, for each word its passage count and the steps between
passage ids, and last the places where a word occurs more than once in a passage,
as steps with the count. Numbers are little-endian base-128 (varints).
"""
import gzip
import struct


def _number(out, value):
    while value > 127:
        out.append(value & 127 | 128)
        value >>= 7
    out.append(value)


def write_terms(path, terms):
    """`terms` maps a word to [passage id, frequency, id, frequency, ...] in id order."""
    words = sorted(terms)
    if any("\n" in word for word in words):
        raise ValueError("A search word contains a line break")
    ids, repeats = bytearray(), bytearray()
    slot = last = 0
    for word in words:
        posting = terms[word]
        _number(ids, len(posting) // 2)
        previous = 0
        for i in range(0, len(posting), 2):
            _number(ids, posting[i] - previous)
            previous = posting[i]
            if posting[i + 1] != 1:
                _number(repeats, slot - last)
                _number(repeats, posting[i + 1])
                last = slot
            slot += 1
    text = "\n".join(words).encode()
    path.write_bytes(gzip.compress(struct.pack("<II", len(text), len(ids)) + text + ids + repeats,
                                   compresslevel=9, mtime=0))


def read_terms(path):
    data = gzip.decompress(path.read_bytes())
    text, size = struct.unpack_from("<II", data)
    words = data[8:8 + text].decode().split("\n") if text else []
    at, end = 8 + text, 8 + text + size

    def number():
        nonlocal at
        value = shift = 0
        while True:
            byte = data[at]
            at += 1
            value |= (byte & 127) << shift
            if byte < 128:
                return value
            shift += 7

    postings = []
    for _ in words:
        posting, previous = [], 0
        for _ in range(number()):
            previous += number()
            posting.append([previous, 1])
        postings.append(posting)
    if at != end:
        raise ValueError(f"Damaged search shard: {path.name}")
    every = [entry for posting in postings for entry in posting]
    slot = 0
    while at < len(data):
        slot += number()
        every[slot][1] = number()
    return {word: [n for entry in posting for n in entry] for word, posting in zip(words, postings)}
