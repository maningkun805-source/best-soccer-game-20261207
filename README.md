# Comet Cup Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/maningkun805-source/best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/maningkun805-source/best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original 5-a-side soccer game that plays offline in a desktop
browser from static files — no build step, no network requests, no libraries.

## The match

Crimson Comets (red) meet Azure Arrows (blue) in a 90-minute cup tie, played
in about two real minutes. Score more than the other side before the final
whistle.

## How to play

- **WASD / arrow keys** move your player; **Shift** sprints (drains stamina).
- **X** or **mouse click** passes to a teammate.
- **Space** shoots — shots rise and curl, and the goalkeeper dives to save.
- The AI presses, marks, chases loose balls, builds attacks and shoots.
- A goal brings a crowd roar and a GOAL! banner; the match ends at full time.

All sound is synthesised live with WebAudio — there are no audio files.

## Play it

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). Everything the game loads lives under `game/`.

## Layout

- `game/index.html` + `game/src/main.js` — page shell, game loop and state machine
- `game/src/config.js` — pitch, teams and tuning in one place
- `game/src/players.js` — teams, AI, stamina and goalkeeping
- `game/src/ball.js` — ball physics, lofted shots and goal detection
- `game/src/pitch.js` — pitch, crowd, players and ball drawing
- `game/src/scoreboard.js` — scoreboard, clock and banners
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound effects
- `main.ts` — the hand-in program; copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with `buildDossier`
- `vendor/makefun-game.ts` — the kit's library, unchanged

## License

MIT — see `LICENSE`.
