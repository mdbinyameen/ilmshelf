"""Match original archive PDFs to the IDs shared by both mobile readers."""
import json
from pathlib import Path
from urllib.parse import unquote

root = Path('library')
files = {}
for b in json.loads(Path('public/books/catalog.json').read_text()):
    if b['kind'] not in ('scan','tafsir'):
        continue
    for v in b['vols']:
        if v.get('lang') == 'en':
            continue
        name = unquote(v['url'].split('/')[-1])+'.pdf'
        path = root / ('tafheem' if b['kind']=='tafsir' else '') / name
        files[v['id']] = path.stat().st_size
        print(v['id'], path, sep='\t')
Path('scan-sizes.json').write_text(json.dumps(files,indent=2)+'\n')
