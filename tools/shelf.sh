#!/bin/sh
set -eu
python3 tools/quran_sources.py
python3 tools/digital.py
if [ ! -x .tools/ocr/bin/python ]; then
  uv venv .tools/ocr --python 3.12
fi
uv pip install --python .tools/ocr/bin/python numpy tokenizers==0.21.4
python3 tools/books.py
python3 tools/editions.py
python3 tools/research.py
python3 tools/grades.py
python3 tools/reading.py
python3 tools/translations.py
python3 tools/mokhtasar.py
python3 tools/hadeethenc.py

# The search index must be rebuilt last so it matches the catalog and texts above.
model=https://huggingface.co/minishlab/potion-multilingual-128M/resolve/73908c3438cf03b6a01bcb9611d62b23d0726f08
mkdir -p library/hybrid
for file in model.safetensors tokenizer.json; do
  if [ ! -f "library/hybrid/$file" ]; then
    curl --retry 5 --retry-all-errors -fsSL "$model/$file" -o "library/hybrid/$file.part"
    mv "library/hybrid/$file.part" "library/hybrid/$file"
  fi
done
.tools/ocr/bin/python tools/hybrid-index.py
