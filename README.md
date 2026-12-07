# soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sonarinp0-bot/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sonarinp0-bot/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunset Strikers — a 90-second 5v5 soccer cup final in the browser: dribble, pass,
shoot, sprint on stamina, beat the keeper to the far corner, and lift the cup
before the clock runs out.

## Run it

```sh
node serve.ts
# open http://localhost:8080 — WASD/arrows to move, Shift to sprint,
# Space to shoot, X to pass, click the pitch to shoot there, P to pause.
```

## Files

- `main.ts` — the entry program (copies `game/` and `screenshots/` to the output dir and writes `dossier.json`)
- `game/` — the playable game as static files: `index.html` plus `src/` (world, render, input, sound, shots)
- `screenshots/` — 4 real renders of the game: title, play, goal, full time
- `shots.json` — the screenshot scenes (`?shot=start|play|goal|end&seed=1`)
- `serve.ts` — a tiny static server for local play-testing
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `LICENSE` — MIT

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
