# best-kart-racer-game-20261222-1600

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/hannanfen4157/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/hannanfen4157/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Prism Pier Kart** — eight karts, three laps, one lantern-lit harbour circuit.

You start 4th on the grid in the yellow kart, against seven AI rivals (Miso,
Pico, Juno, Bram, Sable, Otto and Wren) around a hand-drawn island track with
red-and-white kerbs, a checkered start line under the Prism Pier gantry, a
bouncing grandstand crowd, lanterns and harbour water on every side.

## How it plays

- **Race**: 3 laps, live position (1st–8th), lap counter, race clock, best
  lap, speedometer, a live order strip and a minimap with every kart on it.
- **Item crates**: rainbow "?" crates sit in rows across the track and respawn
  after a few seconds. Driving through one deals you an item, weighted by
  your position — leaders get defensive gear, stragglers get speed:
  - **Comet Boost** — a burst of flame-tailed speed.
  - **Soap Bubble** — drop a shimmering bubble trap behind you; whoever
    touches it spins out (unless shielded).
  - **Star Shield** — a few seconds of bubble-proof protection.
- **Drifting**: hold Shift through a bend to slide with smoke and skid marks;
  release after a long drift for a mini-boost.
- **Boost pads**: orange chevron pads on the racing line fire you forward.
- **Off track**: grass and sand slow you down, and a soft island-edge barrier
  keeps everyone in the race. Kart-on-kart bumps are physical.
- **Finish**: cross the line after lap 3 for confetti, full standings with
  times, your lap-by-lap splits, and a Race Again button. Your best total
  time is remembered between visits.

## Controls

| Input | Action |
| --- | --- |
| W A S D / Arrow keys | Drive |
| Shift | Drift (release for boost) |
| Space / E | Use item (also starts the race) |
| Mouse hold | Steer toward the pointer + accelerate |
| Click | Start / resume / restart buttons |
| P or Esc | Pause |
| R | Restart race |
| M | Mute |

## Running it

The game is plain static files with no build step and no network requests:
open `game/index.html` in a desktop browser, or serve it locally with
`node serve.ts` and visit http://localhost:8080. Everything is drawn on a
single canvas in `game/src/main.js` — no image or audio assets.

Deterministic screenshot states are available at
`game/index.html?shot=start&seed=1`, `?shot=play&seed=1` and
`?shot=end&seed=1` (see `shots.json`).
