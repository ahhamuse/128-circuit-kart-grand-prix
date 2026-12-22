# 128-circuit-kart-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ahhamuse/128-circuit-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ahhamuse/128-circuit-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**128-Circuit Kart Grand Prix** is a kart racer with 128 circuits: 8 cups
(Meadow, Dune, Harbor, Ember, Frost, Neon, Canyon, Aurora) of 16 seeded
tracks each, every one a different closed spline with its own corners, item
rows, boost pads and scenery. Pick any circuit from the track wall, or run a
4-race Grand Prix for points.

You start 6th on a 12-kart grid against 11 named rivals who brake for
corners, fight for lanes, grab items and use them. Three laps, a live lap
counter, position tower and minimap, and a chequered finish line to cross
first. Item boxes deal Turbo Berries, Triple Berries, Bubble Shields,
Homing Comets and Slick Peels — the further back you are, the better the
draw. Drift with Shift, hit the orange pads, stay off the grass: off-road
caps your speed. Synthesised engine hum, countdown beeps and fanfare, no
audio files.

## Run it

```sh
node serve.ts        # then open http://localhost:8123
```

Controls: arrows / WASD drive, Shift drift, Space (or click) use item,
P pause, M mute, Esc back to the circuit wall.

`node test.mjs` proves all 128 circuits generate with unique layouts and
that full 3-lap races finish headlessly. `node main.ts` writes the entry
dossier to `/output` (or `$MAKEFUN_OUTPUT_DIR`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
