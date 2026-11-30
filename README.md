# Emberfall Vale

An original 2D survival game for the desktop browser: you are the last wick-keeper on a cold
moor, and you have one day to gather the smoky reeds and pale stones the vale gives before the
Gloam walks in at dusk and the dark comes looking for your light. Gather, craft, build fire-rings to stand in,
eat what you harvest before hunger hollows your health, and outlast the night on
your feet.

[![competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/aww17/survival-game-01/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/aww17/survival-game-01/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

## How to play

Open `game/index.html` in a desktop browser (Chrome), or serve it on any static server and go to
`http://localhost:8080`. No build step, no network request; everything runs from the files under
`game/`.

- **Move**: WASD or arrow keys. **Sprint**: hold Shift (it burns hunger faster).
- **Gather (E)**: stand by a plot; smoky reeds give fuel, ember-berries give fuel and a little
  hunger back, pale stones are the frame of a fire.
- **Strike (click / left mouse)**: a short windmill swing around the keeper, in front.
- **Build a Warder Pyre (F)**: 5 smoky reeds and 1 pale stone. A ring of warm light; the dark
  will not walk into it, and creatures caught inside are turned back.
- **Raise a Gloam Wardstone (G)**: 5 reeds and 4 stones, or craft one; a cold ring that holds the
  Gloam at bay and is the safest ground in the vale.
- **Craft (1 torch, 2 knife, 3 poultice, 4 wardstone)**: a torch is short light in hand, a knife
  sharpens each blow, a poultice mends some health and sates a little hunger; the wardstone gives
  a ring to raise.
- **Eat (Space)**: eat a warm poultice to answer hunger and mend health, buying yourself a
  breath. It costs what you gathered; that is the choice the vale keeps asking.
- **Beacon (centre)**: the wick beacon holds a little hunger back and a little warmth against the
  dark while you stand in its ring; leave it and the Gloam crowds closer.

Day turns to dusk, dust-heavy, and threatens; dusk to a cold night where a pack walks in from
the tree line; and dawn burns the pack off and heals a little of what the dark took. Keep your
health and hunger bars from emptying, keep a fire between you and the dark, and reach the far
side of the night.

## Files

- `game/index.html`, and `game/src/`: `config.js` (all tuning), `random.js` (seeded RNG),
  `input.js` (keyboard and pointer), `world.js` (state and the vale's records), `simulation.js`
  (one fixed tick: the keeper, hunger, the clock, feeding, contacts), `creatures.js` (the pack
  and its minds), `craft.js` (recipes, structures, blows), `render.js` (all drawing, the HUD in
  the world's art), `shots.js` (deterministic `?shot=` scenes), `main.js` (boot and the loop).
- `main.ts`: hands the game in; copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/`: 4 real renders of the game's own code: day cover, night, crafting/building,
  gathering.

Screenshots come from the deterministic scenes: serve `game/` and open
`game/index.html?shot=day&seed=1`, `?shot=night&seed=3`, `?shot=craft&seed=5`,
`?shot=gather&seed=7`. Each plays the real rules forward from a fixed seed and paints the frame.

## Hand in

```sh
serve: any static server at game/  # e.g. python3 -m http.server 8080 --directory game
build: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT. See `LICENSE`.
