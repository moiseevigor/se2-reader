"""Bind rendered statements to the archived source and ordered declaration links."""
from hashlib import sha256
import json
from pathlib import Path
import sys
from citations import verify as check_citations

PUBLIC = Path(__file__).parent / 'public'


def verify(write=False):
    index = PUBLIC / 'read/editions.json'
    editions = {}
    for i, book in enumerate(json.loads((PUBLIC / 'books.json').read_text())):
        digest = sha256((PUBLIC / book['file']).read_bytes()).hexdigest()
        if digest != book['sha']:
            raise ValueError(book['file'])
        pdf = (PUBLIC / book['file']).with_suffix('.pdf')
        editions[book['file']] = dict(source=digest, pdf=sha256(pdf.read_bytes()).hexdigest())
        for j, claim in enumerate(book['claims']):
            key = f'{i}-{j}'
            html = (PUBLIC / f'read/{key}.html').read_bytes()
            if claim['id'] not in html.decode():
                raise ValueError(key)
            editions[key] = dict(source=digest, claim=claim['id'], links=claim['ids'],
                                 lines=[claim['line'],claim['end']],
                                 html=sha256(html).hexdigest())
    if write:
        check_citations()
        rows = [json.dumps(key)+': '+json.dumps(value) for key, value in editions.items()]
        index.write_text('{\n'+',\n'.join(rows)+'\n}\n')
    elif json.loads(index.read_text()) != editions:
        raise ValueError('Rendered editions differ from the frozen reading index')
    statements = sum('html' in row for row in editions.values())
    print(f'{statements} rendered statements and {len(editions)-statements} PDFs matched to the reading index')


if __name__ == '__main__':
    verify(sys.argv[1:] == ['--write'])
