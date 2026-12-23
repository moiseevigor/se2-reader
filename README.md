# SE(2) reader

An interactive reader of three manuscripts about the SE(2) endpoint map. Each statement stands beside the compiled Lean results linked to it, down to single steps of the proof terms.

- **The reader** is the folder `se2/pyramid/public`. It is static, needs no build and loads nothing from other sites.
- **What it holds:** 3 manuscripts, 116 numbered statements, 23 further passages and 1,903 Lean results.
- **What the links mean:** Lean checked the results. That a sentence of the article says what the Lean result says is a person's judgment, and no machine has checked it.

## Run it

```sh
python3 -B se2/pyramid/serve.py
```

Then open <http://127.0.0.1:8766/>. Use this server and not `python3 -m http.server`, which drops connections under the reader's parallel loads. Python 3.10 or later.

## One reader, many atlases

`se2/pyramid/template.json` lists the files of the reader itself. They hold nothing about these three manuscripts, so the same files show any atlas.

- **Data:** everything else in `public`. `atlas.config.json` holds the atlas's name, its reading order and its words (format `ProofAtlas/2`).
- **Guides:** the interactive explanations written for these manuscripts. The reader loads them through `guides.js` only when the settings say `"guides": true`.
- **Bistro Research** serves the listed files itself, from a pinned commit of this repository, and takes only the data from a project. The data format is described at <https://bistroresearch.com/proof-atlas-data.md>.

`node se2/pyramid/template-test.cjs` opens the listed files with another project's data and fails when they still need a file of this one.

## Explore the proof pyramid

**Explore** shows the tree, the current branch in words, and the article, which moves at every click. On a phone it is under **Geometry**.

- **One click** on a node shows it and leaves the tree open. **Close** keeps the choice in the article and the evidence.
- The tree opens **from above**, as rings: ideas inside, Lean results outside. Drag moves it. Press **From above** to tilt it into a pyramid, which a drag then turns.
- **The right side** says what the chosen Lean result proves, whether anyone has judged that it says the same as the text, and which other results the statement has. The rest is under **Technical details**.
- **Rests on / Supports** name the kind of each link: *cited in the paper*, *through Lean*, or *assumed, not proved*.
- **Named in its wording** lists results that a statement only mentions. They are not followed, because some only point ahead.
- **Keys:** arrows move along the branch and its siblings, Shift with an arrow turns the tree, Esc closes the view.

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

- Styles: edit `se2/pyramid/Atlas.module.scss`, then run `npm ci && npm run build` in `se2/pyramid`. It writes `public/style.css`.
- References between statements, and the status of the open conjecture: `python3 -B se2/pyramid/statement_refs.py`.
- The article pages and proof packets come from the author's Lean project, which is not part of this repository.

## Licence

The code is under the [MIT licence](LICENSE). The manuscripts, the Lean sources and the proof packets are all rights reserved. [NOTICE.md](NOTICE.md) lists them, and the third-party parts with their licences.
