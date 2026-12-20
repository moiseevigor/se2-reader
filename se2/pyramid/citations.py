"""Restore Pandoc's empty citation spans from the exact statement and proof."""
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import sys

PUBLIC = Path(__file__).parent / 'public'
CITE = re.compile(r'\\cite(?:\[([^]]*)\])?\{([^}]*)\}')
SPAN = re.compile(r'<span class="citation" data-cites="([^"]*)">[^<]*</span>')
LABEL = {
    'SC': 'Sachkov 2010', 'SS': 'Sachkov 2011', 'MS': 'Moiseev & Sachkov 2010',
    'WKB': 'Wang, Ku & Bravo-Doddoli', 'VDM': 'van den Dries & Miller',
    'ABB': 'Agrachev, Barilari & Boscain', 'SUY': 'Saji, Umehara & Yamada',
    'CT': 'Moiseev, Conjugate times', 'TF': 'Moiseev, Moving terminal angles',
    'Sachkov2010Conjugate': 'Sachkov 2010', 'Sachkov2008Elastic': 'Sachkov 2008',
    'MoiseevSachkov2010Maxwell': 'Moiseev & Sachkov 2010',
    'AgrachevBarilariBoscain2020': 'Agrachev, Barilari & Boscain 2020',
    'ArnoldGivental1990Symplectic': 'Arnold & Givental 1990',
    'ItohKiyohara2021': 'Itoh & Kiyohara 2021', 'SE2FirstConjugate': 'Conjugate times',
    'SE2Counts': 'Geodesic counts', 'Bernstein1915': 'Bernstein 1915',
    'Handelman1988': 'Handelman 1988', 'Farouki2012': 'Farouki 2012',
}


def citations(lines, claim):
    blocks = [lines[claim['line'] - 1:claim['end']]]
    if claim.get('assembled'):
        # Distributed arguments use the same paragraph starts as reflow.cjs.
        prefixes = (['The interior statement', 'The nonhorizontal part', 'To complete Theorem']
                    if claim['id'] == 'thm:directions' else ['The proof distinguishes', 'Adding Propositions'])
        for prefix in prefixes:
            start = next(i for i, line in enumerate(lines) if line.startswith(prefix))
            stop = next(i for i in range(start, len(lines)) if not lines[i].strip())
            blocks.append(lines[start:stop])
    elif claim.get('proof'):
        start = claim['proof'][0] - 1
        stop = next(i for i in range(start, len(lines)) if r'\end{proof}' in lines[i])
        blocks.append(lines[start:stop+1])
    return CITE.findall('\n'.join(line for block in blocks for line in block))


def verify(write=False):
    count = 0
    updates = {}
    for i, book in enumerate(json.loads((PUBLIC / 'books.json').read_text())):
        raw = (PUBLIC / book['file']).read_bytes()
        if sha256(raw).hexdigest() != book['sha']:
            raise ValueError(book['file'])
        for j, claim in enumerate(book['claims']):
            page = PUBLIC / f'read/{i}-{j}.html'
            text = page.read_text()
            refs = citations(raw.decode().splitlines(), claim)
            if [m[1] for m in SPAN.finditer(text)] != [
                    ' '.join(key.replace(',', ' ').split()) for _, key in refs]:
                raise ValueError(f'Citation order mismatch in {page}')
            it = iter(refs)

            def render(m):
                locator, _ = next(it)
                label = ', '.join(LABEL.get(k, k) for k in m[1].split())
                if locator:
                    label += ', ' + locator.replace('~', ' ').replace(r'\S', '§').replace('--', '–')
                return f'<span class="citation" data-cites="{m[1]}">[{escape(label)}]</span>'

            corrected = SPAN.sub(render, text)
            count += len(refs)
            if corrected != text:
                updates[page] = corrected
    if updates and not write:
        raise ValueError(f'{len(updates)} fragments require citation repair')
    for page, corrected in updates.items():
        page.write_text(corrected)
    print(f'{count} citation positions checked, {len(updates)} fragments updated')


if __name__ == '__main__':
    verify(sys.argv[1:] == ['--write'])
