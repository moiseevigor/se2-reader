# SE(2) reader

An interactive reader of three manuscripts about the SE(2) endpoint map. Each statement stands beside the compiled Lean results linked to it, down to single steps of the proof terms.

- **The edition** contains the three articles and their guides. The installed Proof Atlas package supplies the shared reader.
- **What it holds:** 3 manuscripts, 116 numbered statements, 23 further passages and 1,903 Lean results.
- **What the links mean:** Lean checked the results. That a sentence of the article says what the Lean result says is a person's judgment, and no machine has checked it.

## Run it

```sh
python3 -m pip install -r requirements.txt
python3 -B se2/pyramid/serve.py
```

Then open <http://127.0.0.1:8766/>. Use this server and not `python3 -m http.server`, which drops connections under the reader's parallel loads. Python 3.10 or later.

## One reader, many atlases

The package CLI serves a fresh snapshot of the edition in se2/pyramid/public. Use proof-atlas build . site to make an independent static site. Run python3 se2/pyramid/prepare_reader.py before running the Node audits. This writes ignored runtime files and a manifest for the legacy tests. The scientific guides and manuscripts remain versioned here. Edit the shared reader and styles in [Proof Atlas](https://github.com/moiseevigor/proof-atlas).

## Explore the proof pyramid

**Explore** shows the tree, the current branch in words, and the article, which moves at every click. On a phone it is under **Geometry**.

- **One click** on a node shows it and leaves the tree open. **Close** keeps the choice in the article and the evidence.
- The tree opens **from above**, as rings: ideas inside, Lean results outside. Drag moves it. Press **From above** to tilt it into a pyramid, which a drag then turns.
- **The right side** says what the chosen Lean result proves, whether anyone has judged that it says the same as the text, and which other results the statement has. The rest is under **Technical details**.
- **Rests on / Supports** name the kind of each link: *cited in the paper*, *through Lean*, or *assumed, not proved*.
- **Named in its wording** lists results that a statement only mentions. They are not followed, because some only point ahead.
- **Keys:** arrows move along the branch and its siblings, Shift with an arrow turns the tree, Esc closes the view.

## Review copies

`se2/pyramid/public/review/` holds one PDF per article: the ideas on the left, the article in the centre and its Lean statements on the right. **Review copy** in the reader opens it. After changing an article or its links, make them again with [Tectonic](https://tectonic-typesetting.github.io) installed, where `FIGURES` is a folder with the articles' figures:

```sh
proof-atlas review-pdf se2/pyramid/public build --add --folder FIGURES --link "https://bistroresearch.com/p/se2-conjugate-locus/atlas?at="
```

## Check it

```sh
python3 -B se2/pyramid/check.py
```

This compares every file the reader shows with the pinned ledger in `web/public/research/se2/article-occurrences.json`: articles, proof packets, Lean excerpts and links. It does not run Lean.

The browser tests need [Playwright](https://playwright.dev) and the running reader. `CHROME=1` uses the installed Chrome:

```sh
CHROME=1 node se2/pyramid/explorer-test.cjs
```

`reading-path-test.cjs` currently fails at line 105, where focus should return to a citation after three steps back.

## Change it

- References between statements, and the status of the open conjecture: `python3 -B se2/pyramid/statement_refs.py`.
- The article pages and proof packets come from the author's Lean project, which is not part of this repository.

## Licence

The code is under the [MIT licence](LICENSE). The manuscripts, the Lean sources and the proof packets are all rights reserved. [NOTICE.md](NOTICE.md) lists them, and the third-party parts with their licences.
