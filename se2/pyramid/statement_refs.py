"""Add to books.json what each statement names in its own wording, and the status of the two results around the open conjecture.

`cites` records citations inside proofs only. `named` maps a statement to the line where this one's wording refers to it.
Naming is not depending: some references only point ahead. `assumes` lists the results a conditional statement takes as hypotheses.
Run `python3 -B statement_refs.py` to rewrite public/books.json; books.py and check.py import `annotate`."""
import json
import re
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent / 'public'
# Editorial, from the manuscripts: a conjecture without a proof, and the corollary stated under it.
STATUS = {'conj:two-maxima': ('open', []), 'cor:incidence': ('conditional', ['conj:two-maxima'])}


def annotate(claims, lines):
    known = {claim['id']: i for i, claim in enumerate(claims)}
    for claim in claims:
        for key in ('named', 'status', 'assumes'):
            claim.pop(key, None)
        named = {}
        for number, line in enumerate(lines[claim['line'] - 1:claim['end']], claim['line']):
            for group in re.findall(r'\\(?:[cC]|auto)?ref\{([^}]+)\}', line):
                for name in group.split(','):
                    if name in known and name != claim['id']:
                        named.setdefault(str(known[name]), number)
        claim['named'] = named
        if claim['id'] in STATUS:
            claim['status'], assumed = STATUS[claim['id']]
            claim['assumes'] = [known[name] for name in assumed]
            assert all(str(i) in named for i in claim['assumes']), claim['id']


if __name__ == '__main__':
    path = PUBLIC / 'books.json'
    books = json.loads(path.read_text())
    for book in books:
        annotate(book['claims'], (PUBLIC / book['file']).read_text().splitlines())
        print(book['file'], sum(len(c['named']) for c in book['claims']), 'references in statements')
    path.write_text(json.dumps(books, ensure_ascii=False))
