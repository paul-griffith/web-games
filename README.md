# web-games

Small browser games for personal use.

- **No ads, no tracking, no accounts.** Every page sets a strict Content-Security-Policy (`default-src 'self'`) so it can only load its own files. Games that don't need the network also set `connect-src 'none'`, so the browser blocks every outgoing request.
- **Local data only.** Progress lives in `localStorage` in your browser. Each game has an "erase saved data" option.
- **No build step, no dependencies.** Plain HTML, CSS and native ES modules.

## Games

| Game | Path | Notes |
|---|---|---|
| Water Sort | `games/water-sort/` | Tutorial, four seeded difficulty tracks (Easy → Expert), random levels, and a daily challenge. Undo, restart, hints, and one extra tube per level. |
| Sudoku | `games/sudoku/` | Seeded Easy, Medium, and Hard tracks, random puzzles, and a daily challenge. Sure-guess / possibilities toggle, incorrect-guess highlights, undo, hints, and restart. |

## Running locally

ES modules don't load from `file://`, so serve the folder over HTTP:

```sh
npm run serve        # python3 -m http.server 8000
# open http://localhost:8000/
```

## Tests

```sh
npm test             # node --test, no packages to install
node tests/bench.mjs # level-generation timing per difficulty
```

## Deployment

`.github/workflows/pages.yml` runs the tests on every push and PR. Pushes to `main` that pass are deployed to GitHub Pages. One-time setup: **Settings → Pages → Source: GitHub Actions**. Pages needs a public repo or a paid plan.

## Layout

```
index.html                 hub page
shared/                    theme + storage helper used by all games
games/water-sort/js/
  rng.js                   seeded PRNG (cyrb53 hash → mulberry32)
  model.js                 rules: pours, win check, undo/restart/extra tube
  solver.js                weighted A* (validates levels, computes par, gives hints)
  generator.js             seeded level generation
  levels.js                tutorial, difficulty presets, daily seed
  render.js / animate.js   DOM + Web Animations API
  main.js                  UI wiring and persistence
tests/                     node:test unit tests
```

### Level determinism

Levels come from seed strings such as `medium#12` or `daily:2026-11-05`, combined with `GENERATOR_VERSION` in `generator.js`. Changing the generator or solver can change which level a seed produces. Bump the version when you do.

### Adding a game

Create `games/<name>/index.html`, reuse `shared/base.css` and `shared/storage.js` (use a unique `wg.<name>.v1` storage key), copy the CSP meta tag, and add a card to the root `index.html`.
