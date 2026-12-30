"""Pack who graded each hadith, as the Hadith API gives it. Bukhari and Muslim come without gradings."""
import json
from pathlib import Path

from research_packets import pack

for book in ("abudawud", "tirmidhi", "nasai", "ibnmajah"):
    hadiths = json.loads(Path(f"library/research/eng-{book}.json").read_bytes())["hadiths"]
    grades = {str(h["hadithnumber"]): " · ".join(f"{g['name']} — {g['grade']}" for g in h["grades"]) for h in hadiths if h["grades"]}
    assert len(grades) > 0.98 * len(hadiths), (book, len(grades), len(hadiths))
    pack(Path("public/research"), f"grades-{book}.bin", grades)
    print(book, len(grades), "graded")
