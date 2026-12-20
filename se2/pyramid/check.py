"""Run with Python 3.10+ from a checkout. Does not require Lean or the build cache."""
import gzip
import json
from hashlib import sha256
from pathlib import Path
from citations import verify as check_citations
from editions import verify as check_editions
from statement_refs import annotate

assert __debug__
check_editions()
root = Path(__file__).resolve().parent
web = root / 'public'
ledger_path = root.parents[1] / 'web/public/research/se2/article-occurrences.json'
ledger = json.loads(ledger_path.read_bytes())
terms = json.loads((web / 'atlas.json').read_text())
books = json.loads((web / 'books.json').read_text())
assert len(terms) == len(ledger['reverse']) == len({t['name'] for t in terms})
raw_report = (web / 'axioms.json').read_bytes()
assert sha256(raw_report).hexdigest() == 'efc0e73464bbb70896381071336421d180e483be7590f55b8254dafaeeb215c5'
report = json.loads(raw_report)
assert report['ledger'] == sha256(ledger_path.read_bytes()).hexdigest()
assert report['index'] == sha256((web / 'atlas.json').read_bytes()).hexdigest()
assert set(report['axioms']) == {term['name'] for term in terms}
assert all('sorryAx' not in names for names in report['axioms'].values())
ports = [[], [], [], [], [], ['fn','arg'], ['domain','body'], ['domain','body'],
         ['type','value','body'], [], ['expr'], ['expr']]


def check_route(packet, path, target):
    side, *fields = path.split('/')
    node = packet[side]
    for field in fields:
        node = packet['children'][node][ports[packet['kind'][node]].index(field)]
    assert packet['kind'][node] == 4 and packet['payloads'][node]['name'] == target, target


lines = {}
reachable = set()
for i, book in enumerate(books):
    raw = (web / book['file']).read_bytes()
    edition = next(a for a in ledger['articles'] if a['source'] == book['file'])
    assert sha256(raw).hexdigest() == book['sha'] == edition['sha256']
    lines[book['file']] = raw.decode().splitlines()
    again = json.loads(json.dumps(book['claims']))
    annotate(again, lines[book['file']])
    assert again == book['claims'], 'run statement_refs.py'
    for j, claim in enumerate(book['claims'] + book['passages']):
        assert claim['ids']
        reachable.update(claim['ids'])
        if j < len(book['claims']):
            assert claim['id'] in (web / f'read/{i}-{j}.html').read_text()
            for ref in claim['cites']:
                assert j in book['claims'][int(ref)]['used']
assert reachable == set(range(len(terms)))
counts = {'value': 0, 'type': 0}
for i, term in enumerate(terms):
    raw = gzip.decompress((web / f'terms/{i}.gz').read_bytes())
    assert sha256(raw).hexdigest() == term['sha']
    packet = json.loads(raw)
    assert packet['name'] == term['name']
    record = ledger['reverse'][term['name']]
    assert record['path'] == term['path'] and record['dependency'] == term['dep']
    assert record['module'] == term['module']
    assert ledger['modules'][term['module']] == term['hash']
    source = (web / 'lean' / (term['module'].split('.')[-1] + '.lean')).read_text()
    assert '\n'.join(source.splitlines()[term['line']-1:]).strip().startswith(packet['lean'])
    start = term['at'] - 1
    assert '\n'.join(lines[term['source']][start:start+102]).strip().startswith(term['quote'].strip())
    check_route(packet, term['path'], term['dep'])
    for side, links in term['links'].items():
        for other, path in links.items():
            check_route(packet, side + path, terms[int(other)]['name'])
            counts[side] += 1
print(sum(len(b['claims']) for b in books), 'statements,', len(terms), 'packets, references', counts)


check_citations()
