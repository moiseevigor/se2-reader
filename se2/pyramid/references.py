"""What the articles take from outside: public/references.json, read by the pyramid when "References" is on.

Two kinds of outside fact, never mixed:
  source   a theorem, equation or section the article cites inside a statement or its proof. Reported by its source; nothing here checked it.
  library  a named theorem of Lean's library that occurs in the compiled proof term of a linked Lean result. The compiler checked that use.
A link is only ever read from the article's LaTeX or from a compiled term. The words under `says` are our own restatements, kept in
references/restatements.tsv with who read what; a fact without one stays without one. Citations in running prose belong to no statement:
they are counted in `loose` and drawn nowhere.

Run `python3 -B references.py` to rewrite the file, `python3 -B references.py --check` to compare it with a fresh build."""
import csv
import gzip
import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PUBLIC = HERE / 'public'
CITE = re.compile(r'\\cite(?:\[([^\]]*)\])?\{([^}]*)\}')
OWN = {'SE2FirstConjugate': 0, 'CT': 0, 'SE2FirstCaustic': 1, 'SE2Counts': 2}      # the three articles citing each other: a link between articles, not an outside fact
SAME = {'SC': 'Sachkov2010Conjugate', 'SS': 'Sachkov2011CutLocus', 'MS': 'MoiseevSachkov2010Maxwell', 'ABB': 'AgrachevBarilariBoscain2020', 'SUY': 'SajiUmeharaYamada2008',
        'WKB': 'WangKuBravoDoddoli2026', 'VDM': 'VanDenDriesMiller1996Geometric', 'Milnor': 'Milnor1965', 'DBRS': 'Duits2014Association', 'LR': 'LerarioRizzi2017',
        'SajiUmeharaYamada2008Recognition': 'SajiUmeharaYamada2008', 'AgrachevBarilariBoscain2019Draft': 'AgrachevBarilariBoscain2020'}
# Editorial: which library names are which textbook theorem. That the name occurs in the compiled term is read, not judged.
LIBRARY = [
    ('ivt', 'Intermediate value theorem', 'A continuous real function on an interval takes every value between two of its values.', r'(^|\.)intermediate_value_|\.intermediate_value$'),
    ('ift', 'Implicit function theorem', 'Where the derivative in one variable is invertible, an equation determines that variable locally as a differentiable function of the others.', r'implicitFunction'),
    ('inverse', 'Inverse function theorem', 'A map with an invertible derivative at a point has a differentiable local inverse there.', r'localInverse|toOpenPartialHomeomorph'),
    ('mvt', 'Mean value theorem', 'Between two points, a differentiable function has the slope of its chord as a derivative somewhere, so a bound on the derivative bounds the change.', r'^exists_(hasDerivAt|deriv)_eq_slope|norm_image_sub_le_of_norm_deriv'),
    ('rolle', "Rolle's theorem", 'A differentiable function with equal values at two points has a zero derivative between them.', r'^exists_(hasDerivAt|deriv)_eq_zero'),
    ('monotone', 'Sign of the derivative gives monotonicity', 'A function whose derivative keeps one sign on an interval is monotone there, strictly if the sign is strict.', r'(strictMono|strictAnti|monotone|antitone)(On)?_of_deriv_'),
    ('extreme', 'Extreme value theorem', 'A continuous real function on a nonempty compact set attains its minimum and its maximum.', r'IsCompact\.exists_isM(in|ax)On'),
    ('fermat', "Fermat's rule for extrema", 'At an interior local extremum of a differentiable function the derivative is zero.', r'IsLocalM(in|ax)\.(deriv|fderiv|hasFDerivAt)_eq_zero'),
    ('second', 'Second derivative test', 'At a stationary point, the sign of the second derivative decides between a local minimum and a local maximum.', r'^isLocalM(in|ax)_of_deriv_deriv'),
    ('ftc', 'Fundamental theorem of calculus', 'The integral of a derivative is the difference of end values, and an integral has the integrand as derivative in its upper end.', r'intervalIntegral\.(integral_eq_sub_of_hasDeriv|integral_hasDerivAt_right)'),
    ('underintegral', 'Differentiation under the integral sign', 'With an integrable bound on the derivative, the derivative of an integral over a parameter is the integral of the derivative.', r'hasDerivAt_integral_of_dominated'),
    ('lhopital', "L'Hôpital's rule", 'A 0/0 limit of a quotient equals the limit of the quotient of derivatives, when that exists.', r'lhopital'),
    ('lifting', 'Unique lifting for covering maps', 'A continuous map from a simply connected space lifts through a covering map, uniquely once one value is fixed.', r'IsCoveringMap\.existsUnique_continuousMap_lifts|IsCoveringMap\.eq_of_comp_eq'),
]


def plain(text):
    return re.sub(r'\s+', ' ', text.replace('~', ' ').replace(r'\S', '§').replace('--', '–').replace('Sections ', '§§').replace('Section ', '§')).strip()


def places(work, locator):
    """The separate places a locator names. 'Theorems 2.1, 2.4' is two facts; '(2.10)–(2.14)' is one passage; every DLMF place is kept by its section."""
    text = plain(locator)
    if not text:
        return ['']
    if work == 'DLMF':
        return sorted({'§' + m for m in re.findall(r'\d+\.\d+', text)}, key=lambda s: [int(x) for x in s[1:].split('.')])
    if m := re.match(r'(Theorem|Lemma|Proposition)s (.+)', text):
        numbers = re.findall(r'[\d.]*\d', m[2])
        if '–' in m[2] and m[1] == 'Theorem':      # 'Theorems 3.1–3.2': consecutive in every case here
            assert len(numbers) == 2 and int(numbers[1].split('.')[1]) == int(numbers[0].split('.')[1]) + 1, text
        return [f'{m[1]} {n}' for n in numbers] if '–' not in m[2] or m[1] == 'Theorem' else [text]
    if re.fullmatch(r'\([\d.]+\)–\([\d.]+\)', text) or text.startswith('Ch.'):
        return [text]
    return [p.strip() for p in text.split(',')]


def sentence(lines, number):
    """The article's own sentence around a citation, as LaTeX: at most the lines of its paragraph, cut at sentence ends."""
    lo = hi = number - 1
    while lo > 0 and lines[lo - 1].strip() and number - lo < 6: lo -= 1
    while hi + 1 < len(lines) and lines[hi + 1].strip() and hi - number < 5: hi += 1
    before = ' '.join(lines[lo:number - 1]); here = lines[number - 1]; after = ' '.join(lines[number:hi + 1])
    text = before + ' ' + here + ' ' + after; at = len(before) + 1 + here.index(r'\cite')
    ends = [m.end() for m in re.finditer(r'[.:;](?=\s+(?:[A-Z]|\$|\\\[|\\begin))', text) if not re.search(r'\b(Ch|eq|eqs|pp|p|Lem|Th|cf)\.$', text[:m.end()])]
    shown = [m.span() for m in re.finditer(r'\\\[.*?\\\]|\\begin\{(equation|align|gather|multline)\*?\}.*?\\end\{\1\*?\}|\$[^$]*\$', text)]
    ends = [x for x in ends if not any(a < x < b for a, b in shown)]
    start = max([x for x in ends if x <= at], default=0); stop = min([x for x in ends if x > at], default=len(text))
    piece = re.sub(r'\s+', ' ', re.sub(r'\\label\{[^}]*\}', '', text[start:stop])).strip()
    # A display cut by the window is dropped whole, and the cut is shown.
    opening, closing = r'(?:\\\[|\\begin\{(?:equation|align|gather|multline)\*?\})', r'(?:\\\]|\\end\{(?:equation|align|gather|multline)\*?\})'
    if (m := re.search(closing, piece)) and not re.search(opening, piece[:m.start()]): piece = '… ' + piece[m.end():].strip()
    last = [m for m in re.finditer(opening, piece)][-1:]
    if last and not re.search(closing, piece[last[0].end():]): piece = piece[:last[0].start()].strip() + ' …'
    return piece


def show(quotes, books):
    """LaTeX sentences as small HTML with MathML, by the KaTeX the reader already builds with."""
    macros, numbers = {}, {}
    for book in books:
        text = (PUBLIC / book['file']).read_text()
        macros |= dict(re.findall(r'\\newcommand\{(\\\w+)\}\{(.*)\}', text))
        numbers |= {c['id']: c['number'] for c in book['claims'] + book['passages'] if 'id' in c}
    done = subprocess.run(['node', HERE / 'references/tex.cjs'], input=json.dumps({'quotes': quotes, 'macros': macros, 'numbers': numbers}), capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def spans(book, lines):
    for j, claim in enumerate(book['claims'] + book['passages']):
        yield j, 'statement', claim['line'], claim['end']
        if claim.get('proof'):
            first = claim['proof'][0]
            last = next(i for i in range(first - 1, len(lines)) if r'\end{proof}' in lines[i]) + 1
            yield j, 'proof', first, last


def build():
    books, terms = (json.loads((PUBLIC / name).read_text()) for name in ('books.json', 'atlas.json'))
    with open(HERE / 'references/works.json', encoding='utf-8') as f: works = json.load(f)
    with open(HERE / 'references/restatements.tsv', encoding='utf-8') as f:
        said = {(r['work'], r['place']): r for r in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE)}
    facts, between, loose, total, used = {}, [], 0, 0, set()
    for b, book in enumerate(books):
        text = (PUBLIC / book['file']).read_text(); lines = text.split('\n'); inside = list(spans(book, lines))
        for m in CITE.finditer(text):
            number = text.count('\n', 0, m.start()) + 1
            homes = {}      # a passage and a proof can overlap: each statement counts once, its proof before its wording
            for j, part, first, last in inside:
                if first <= number <= last: homes[j] = part
            for key in (k.strip() for k in m[2].split(',')):
                total += 1
                if not homes: loose += 1; continue
                quote = sentence(lines, number)
                if key in OWN:
                    to = re.search(r'\d+\.\d+', m[1] or '')
                    target = next((j for j, c in enumerate(books[OWN[key]]['claims']) if to and c['number'] == to[0]), None)
                    between += [{'from': [b, j], 'to': [OWN[key], target], 'place': plain(m[1] or ''), 'line': number, 'quote': quote} for j in homes]
                    continue
                work = SAME.get(key, key); assert work in works, f'{key}: add it to references/works.json'
                for place in places(work, m[1] or ''):
                    slug = re.sub(r'[^\w.]+', '-', place.replace('§', 's')).strip('-').lower()
                    fact = facts.setdefault((work, place), {'id': work + ('.' + slug if slug else ''), 'kind': 'source', 'work': work, 'place': place, 'uses': []})
                    if (work, place) in said and (work, place) not in used:
                        r = said[work, place]; used.add((work, place)); fact |= {k: r[k] for k in ('says', 'read', 'note') if r[k]}
                    fact['uses'] += [{'book': b, 'claim': j, 'part': part, 'line': number, 'quote': quote, 'cited': plain(m[1] or '')} for j, part in homes.items()]
    assert not set(said) - used, f'restatements of facts nobody cites: {set(said) - used}'
    names = {}
    for i in range(len(terms)):
        packet = json.loads(gzip.decompress((PUBLIC / f'terms/{i}.gz').read_bytes()))
        for name in {p['name'] for p, kind in zip(packet['payloads'], packet['kind']) if kind == 4}: names.setdefault(name, []).append(i)
    own = {t['name'].split('.')[0] for t in terms}
    library = []
    for key, title, says, pattern in LIBRARY:
        hits = {n: ids for n, ids in names.items() if re.search(pattern, n) and n.split('.')[0] not in own and not n.startswith('_private')}
        assert hits, key
        by = {}
        for n, ids in sorted(hits.items()):
            for i in ids: by.setdefault(i, []).append(n)
        library.append({'id': 'Mathlib.' + key, 'kind': 'library', 'title': title, 'says': says, 'uses': [{'term': i, 'names': n} for i, n in sorted(by.items())]})
    uses = [u for f in facts.values() for u in f['uses']] + between
    for use, html in zip(uses, show([u['quote'] for u in uses], books), strict=True): use['quote'] = html
    order = sorted(facts.values(), key=lambda f: (-len(f['uses']), f['id']))
    assert len({f['id'] for f in order}) == len(order), 'two places share an id'
    return {'works': {k: works[k] for k in sorted({f['work'] for f in order})}, 'facts': order + library, 'between': between,
            'count': {'citations': total, 'loose': loose, 'between': len(between)}}


if __name__ == '__main__':
    made = json.dumps(build(), ensure_ascii=False, indent=1) + '\n'; path = PUBLIC / 'references.json'
    if '--check' in sys.argv: sys.exit(None if path.read_text() == made else 'references.json is out of date: run references.py')
    path.write_text(made); d = json.loads(made); src = [f for f in d['facts'] if f['kind'] == 'source']
    print(d['count'], len(d['works']), 'works,', len(src), 'cited facts,', sum('says' in f for f in src), 'restated,', sum(not f['place'] for f in src), 'without a place;',
          len(d['facts']) - len(src), 'library theorems,', sum(len(f['uses']) for f in src), 'links to statements')
