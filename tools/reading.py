"""Derive small bilingual reading packets from the local research sources."""
import gzip, json, sqlite3
from pathlib import Path

def pack(name, rows):
    Path('public/research/'+name+'.bin').write_bytes(gzip.compress(
        json.dumps(rows,ensure_ascii=False).encode(),compresslevel=4,mtime=0))

db=sqlite3.connect("file:library/research/records.sqlite?mode=ro",uri=True)
notes={}
for source,body in db.execute("select source,body from records where source like 'Tafheem ul Quran · %'"):
    s,v=source.split(' · ')[1].split(':')
    notes.setdefault(s,{})[v]=body.split(source.split(' · ')[1]+' ',1)[-1]
assert sum(map(len,notes.values()))==6236
for s,data in notes.items(): pack('ur-'+s,data)
for path in Path('library/research').glob('eng-*.json'):
    rows=json.loads(path.read_bytes())['hadiths']
    pack(path.stem,{str(h['hadithnumber']):h['text'] for h in rows})
    if path.stem=='eng-bukhari':
        invocations={str(h['hadithnumber']) for h in rows if str(h['reference']['book'])=='80'}
db2=sqlite3.connect(':memory:')
db2.deserialize(gzip.open('public/hadith/bukhari.bin').read())
english=json.load(gzip.open('public/research/eng-bukhari.bin'))
duas=[]
cards={}
for n,ur,ar in db2.execute("select number,urdu,arabic from readings"):
    n=str(n)
    if n in invocations and english.get(n) and ar and ur: duas.append([n,ar,english[n],ur])
    if n in '6114 1 6018 5027 13 69 2989 6011 6464 2363 10 6094 8'.split(): cards[n]=ur
pack('invocations',duas)
# Index titles for ranking without unpacking thousands of long answers on every query.
titles=list(db.execute("select id-1,source,title,url from records where category='Fatwa' and source like 'IslamQA.info%'"))
pack('headings',[[i,t] for i,t in db.execute("select id-1,title from records where category='Fatwa'")])
pack('daily',[cards,[r for r in titles if 28<len(r[2])<130][:500]])
print(len(duas),len(cards))
