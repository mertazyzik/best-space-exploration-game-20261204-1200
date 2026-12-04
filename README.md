# Starfall Survey

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mertazyzik/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mertazyzik/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original 2D space exploration game, made for the [make.fun space exploration bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

Pilot the survey ship **KESTREL** through the Veyr sector. Scan all **7 planets** and **3 hidden anomalies** — derelict, beacon, comet — and chart 100% of the sector before the 10-minute mission clock runs out.

- **Newtonian flight** — thrust, drift, brake, and a click-to-fly autopilot. Fuel burns when you thrust, so every route is a decision.
- **Scanning** — hold **E** near a body to survey it. Closer scans faster. Each survey pays data and a research grant, and writes a line in the discovery log.
- **Home base** — dock at **HAVEN RING** (fly in slow) to refuel, repair hull and sell data for credits.
- **Hazards** — two asteroid belts, a star that scorches, and a rescue tug that tows you home for 20 CR when you run dry.
- **Win / lose** — chart everything for a 1–3 star rating, or run out of time or hull trying.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Main engine |
| A / D / ← / → | Turn |
| S / ↓ | Brake |
| E (hold) | Scan the nearest body |
| Click | Set autopilot course |
| 1 / 2 / 3 (docked) | Refuel / repair / sell data |
| Enter | Launch / undock / restart |
| M | Sector map view |
| P | Pause · R restart · N sound on/off |

## Play it

No build step — static files under `game/`:

```sh
node serve.ts
# open http://localhost:8080
```

## Files

- `game/` — the game: `index.html` plus `src/` modules, one job each (`config`, `world`, `ship`, `scan`, `render`, `log`, `audio`, `input`, `main`, `shots`).
- `game/src/shots.js` — the staged scenes behind `?shot=cover|title|scan|map`, used for the screenshots.
- `screenshots/` — 4 screenshots of the game running (cover first).
- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` + `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
