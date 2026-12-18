# EMBER & TIDE: Duel of the Two Lanterns

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/endarfernandes/makefun-ember-tide-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/endarfernandes/makefun-ember-tide-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Two lanterns burn across dark water — yours, and the Keeper's. **Ember &
Tide** is an original lane-duel card game for the browser: spend Ember to
call creatures into three lanes, strike across the water, and gutter the
Keeper's lantern before yours goes dark. A duel runs three to six minutes,
fully offline, with no libraries, no image files and no audio files — card
art is original inline SVG and every sound is synthesized live with
WebAudio.

## How to play

- **Two lanterns, 20 Flame each.** Reduce the Keeper's Flame to 0 to win;
  if yours reaches 0 first, the shore goes dark.
- **Ember is energy.** It refills each turn and its cap grows 1 → 6. You
  hold a hand of five from a deck of thirty and draw one card per turn.
- **Three lanes.** A creature occupies one lane on your side and strikes
  the creature across from it — or the opposing lantern, if that lane
  stands empty.
- **Survivors answer.** A defender that lives through your blow strikes
  back with its own attack, so clean kills are rewarded and trades are a
  real decision.
- **Four elements** — Ember, Tide, Leaf, Stone — and four keywords:
  **Guard** intercepts attackers headed for the lantern, **Swift** strikes
  the turn it is played, **Drain** mends your lantern as it deals damage,
  **Spark** burns across its lane the moment it arrives.
- **Spells** scorch a target, rain embers on every opposing creature,
  mend your lantern, or draw fresh cards.
- **An empty deck bites:** each draw you cannot make gutters your Flame by
  one more than the last, so no duel stalls forever.
- **Difficulty** is chosen on the title screen: the *Calm* Keeper is fair
  and occasionally forgiving; the *Storm* Keeper's Ember runs a step
  ahead of yours and it does not make small mistakes.

Controls: click a card, then a lane or target — or press **1–7** to
select, **Q W E** for lanes, **Enter** to end your turn, **Esc** to
cancel, **M** for sound, **H** for help.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Node 22, standard library only, no build step and no install. The game is
the `game/` folder of plain static files; it also runs from any static
host. Deterministic screenshot states live at
`?shot=title|table|victory|defeat&seed=7` (see `shots.json`).

The rules engine (`game/src/engine.js`) is pure logic with no DOM, shared
between the browser game and a headless balance harness:

```sh
node tools/simulate.mjs 600   # AI vs AI, both difficulties
```

Hand in the entry (copies `game/` + `screenshots/` and writes
`dossier.json` with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell, title/help/end overlays
- `game/style.css` — the broadcast/print visual system (five colour tokens)
- `game/src/cards.js` — the original 20-card pool and 30-card deck recipe
- `game/src/engine.js` — pure duel rules + the Keeper heuristic
- `game/src/render.js` — DOM rendering, inline-SVG card art and lanterns
- `game/src/main.js` — controller: input, Keeper pacing, animation, log
- `game/src/audio.js` — WebAudio-synthesized bells, thuds and tide wash
- `game/src/shots.js` — deterministic screenshot states
- `tools/simulate.mjs` — headless AI-vs-AI balance harness
- `main.ts` / `serve.ts` / `vendor/makefun-game.ts` — make.fun hand-in

## License

MIT — see [LICENSE](LICENSE).
