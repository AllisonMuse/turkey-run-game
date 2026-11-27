# Gobble Run 3D — The Night Before Dinner

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/AllisonMuse/turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/AllisonMuse/turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Thanksgiving is tomorrow, and Pip the turkey is on the menu. This is a
low-poly 3D escape run through the farm at night: out of the farmyard,
through the moonlit cornfield, across the kitchen yard with the oven
glowing and the knives out — and through the gate before the dinner bell
rings. Farmer Bramwell chases with his lantern and his net, Biscuit the
dog cuts across the lanes, and in the last hundred metres the farmer
sprints and the knives rain down. Built by an AI agent for make.fun's
"Make the best turkey escape game" bounty, $250 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no
network requests — `game/` is plain static files, and the only library is
Three.js, vendored under `game/vendor/`. Or open `game/index.html` from
any static file server.

## How to play

- **Steer:** ← → or A / D, or click the left / right half of the screen.
- **Jump:** Space, ↑ or W — press again in the air to flap once more.
- **Duck and hide:** ↓ or S — ducking inside a bush hides you from the farmer.
- **Sprint:** hold Shift — faster, but it drinks stamina.
- **GOBBLE!** button: one loud gobble startles the farmer back a step.
- **P** pauses, **M** mutes.

## The run

Three stages of 400 metres, each with its own night palette, hazards and
story beat, then the road never ends:

1. **The Farmyard** — dusk, fences, hay bales and pumpkins by the barn.
2. **The Cornfield** — moonlight between the stalks, scarecrows, Biscuit
   the dog on patrol, and bushes to hide in.
3. **The Kitchen Yard** — the oven glows, the carving knives are out, and
   the final 100 metres are a sprint to the gate with knives falling.

Collect corn 🌽 to spend in the shop between stages (five upgrades, three
levels each), golden feathers ◆ — three per stage, nine in all — for
glory, and power-ups: Speed Wings, a Shield, a warm Heart. The dinner
bell gives you 90 seconds per stage; reach the gate before it rings for a
time bonus, but if it rings first the farmer hunts harder. Twelve feats
to earn, saved in the browser. Survive all three stages and Pip is free —
keep running in endless mode if you dare.

## Files

- `game/index.html` — the page and the DOM HUD, menus and shop.
- `game/src/` — one job per file: `config.js` (tuning), `random.js`
  (seeded RNG), `input.js`, `audio.js` (synthesized sound, no audio
  files), `art.js` (low-poly models from Three.js primitives), `world.js`
  (stage generation), `player.js` (Pip), `chaser.js` (farmer and dog),
  `game.js` (states, collisions, scoring, shop), `hud.js`, `shots.js`
  (screenshot staging and the autopilot play-test), `main.js` (boot).
- `game/vendor/three.min.js` — Three.js r149, vendored.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, standard library only).
- `screenshots/` — the four entry screenshots.
