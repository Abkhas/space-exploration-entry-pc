# space-exploration-entry-pc

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Abkhas/space-exploration-entry-pc/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Abkhas/space-exploration-entry-pc/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

HELIOFALL — a 3D gravity-slingshot space salvage game: fly the SS KESTREL through the collapsing red giant KARTHA, burn fuel to go direct or ride a planet's gravity well for free, scan anomalies, board derelicts, and fit relics — before the star dies.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

---

# HELIOFALL — gravity-slingshot space salvage

**Bounty:** best-space-exploration-game-20261204-1200 ($175, free, top 50 paid).

## The game

Red giant **KARTHA is collapsing — 02:58 left**. Every route is fuel-vs-time: burn fuel to go direct, or ride a planet's gravity well free but slow, skimming the corona. Nine star systems, 42 salvage sites, 24 anomalies, 18 derelicts boarded, 6 relics — outer systems are richer and closer to the fire.

**The live decision:** `[1]` BURN 14 FUEL — direct to the next site, arrive now, hull safe · `[2]` RIDE THE WELL — 0 fuel, +40s, skim the corona. The slingshot is free and forty seconds slower, but it drags the hull through the star's heat.

## Save state (all four shots, identical)

DAY 5, 06:18 ship-time · Ship **SS KESTREL** · FUEL 54/100 · HULL 82% · SALVAGE 2,180 · SITES 38/42 · SCORE 31,400 · BEST 35,900 · COLLAPSE 02:58.

## Play it

Open `game/index.html` in a desktop browser.

- W / S — thrust forward / brake · A / D — turn
- TAB — plot a route (1 direct burn, 2 gravity well)
- E — scan anomaly (2 fuel) · F — board derelict / cast off (4 fuel)
- SHIFT — shield (8 fuel per second) · L — STAR LEDGER · R — new run after the collapse

## Files

- `main.ts` — the entrypoint: hands game/ + screenshots/ to the grader and writes dossier.json. Node-only; it never launches a browser.
- `game/index.html` — canvas + HUD.
- `game/src/` — the game code (state, 3D scene, HUD, shots, bootstrap).
- `game/vendor/` — Three.js, vendored (offline grader).
- `screenshots/` — the four judged shots, live-canvas captures at 1280×720.
