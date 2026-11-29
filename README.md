# makefun-best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yafiteesss/makefun-best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/yafiteesss/makefun-best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumble Yard — a 2D physics sandbox**: build towers, bridges, vehicles and catapults from planks, beams, steel balls, bouncy balls, crates, wheels, balloons and powder kegs, weld parts together with rods and ropes, then watch your construction roll, topple, fly — or blow up. Three challenges give free play a goal: bridge the gap between the stone pillars, topple the tower's red crown crate, and launch a crate into the target ring.

Plain static files under `game/`, no build step, no network: open `game/index.html` in desktop Chrome and play.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
```

Or serve `game/` with any static file server and open `index.html`.

## How to play

- **Mouse** — pick a tool in the bottom toolbar, click to place a part; drag any part to throw it around; weld two parts together; erase what you regret
- **1–9 / 0** — pick a tool · **Space** — pause · **G** — gravity Earth / Moon / Jupiter · **F** — fire the catapult · **Q** — quake · **C** — clear the yard · **M** — mute · **R** — reset the starter yard

## The yard

- **Build** — planks, beams, crates, wheels, balloons, powder kegs (2.6 s fuse) and rope chains; weld parts with rods that snap when pulled too hard
- **Break** — kegs explode, rods snap, towers topple; every collapse throws sparks and dust
- **Challenges** — Bridge the Gap (+500), Topple the Tower (+400), Launch the Crate (+600); each one shows in the top bar until you finish it
- **Presets** — Tower, Bridge, Catapult and Domino, one click each, all built from the same parts you place by hand
- **Sound** — every effect is synthesised live with WebAudio: thuds, pops, snaps and booms

## Files

- `game/index.html` + `game/src/` — the whole game, split one job per file: `config` (tuning, parts, challenges), `random` (seeded runs), `physics` (the engine: bodies, collisions, joints), `parts` (spawn catalogue and presets), `world` (state, tools, challenges), `input` (keyboard + mouse), `audio` (synth sound), `render` (all the art and the toolbar), `shots` (deterministic screenshot scenes), `main` (loop and screens).
- `screenshots/` — 4 real renders of the game: the yard in motion, the tower mid-collapse, the bridge build, the catapult mid-flight.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local playtesting.

---

<sub>Entered on [make.fun](https://make.fun/?ref=tgs239he&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
