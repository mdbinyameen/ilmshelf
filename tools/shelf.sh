#!/bin/sh
set -eu
python3 tools/quran_sources.py
python3 tools/digital.py
uv pip install --python .tools/ocr/bin/python pymupdf Pillow
.tools/ocr/bin/python tools/qpages.py en
.tools/ocr/bin/python tools/qpages.py ur
.tools/ocr/bin/python tools/books.py

python3 tools/editions.py
python3 tools/research.py
python3 tools/reading.py
