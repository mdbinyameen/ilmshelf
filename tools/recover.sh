#!/bin/sh
set -eu
mkdir -p .tools
python3 tools/commentary.py --missing
if [ ! -x .tools/ocr/bin/python ]; then
  uv venv .tools/ocr --python 3.12
fi
uv pip install --python .tools/ocr/bin/python tesserocr pillow
for lang in eng urd; do
  if [ ! -s ".tools/$lang.traineddata" ]; then
    curl -fsSL --retry 3 "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/$lang.traineddata" -o ".tools/$lang.part"
    mv ".tools/$lang.part" ".tools/$lang.traineddata"
  fi
done
.tools/ocr/bin/python tools/recover.py
