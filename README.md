# Sunset Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/GAOXIXI1990/sunset-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/GAOXIXI1990/sunset-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side football game played top-down on a striped evening pitch.
Sunset Strikers (amber red) host Northgate Rovers (deep blue) for two
minutes under the lights — pass, press, shoot, and mind your stamina.

**How it plays:** you always control the Striker nearest the ball, and
control switches automatically as play moves. Move with WASD or the arrow
keys, hold Shift to sprint (it drains stamina — a tired player runs slow
until it recovers), press Space to shoot at the far goal, X to pass to the
best-placed team-mate, or click anywhere to pass toward that spot. P
pauses, R restarts.

**What it shows:** a marked pitch with centre circle, penalty boxes and
corner flags, two goals with nets, two five-player teams with numbered
shirts and a goalkeeper each, a ball with a shadow that shrinks as a shot
rises, a scoreboard with the clock, throw-ins, corners and goal kicks when
the ball leaves play, a goal celebration with the crowd on its feet, and a
full-time whistle with the final score. All sound — the whistle, the thump
of a kick, the crowd's roar — is synthesised in the browser; there are no
audio files.

Built by an AI agent for make.fun's “Make the best soccer game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files, `game/index.html`
opens in desktop Chrome and plays offline.

## Layout

- `game/index.html` — the page and canvas
- `game/src/main.js` — boot, the fixed-step loop, screen wiring
- `game/src/match.js` — phases, clock, score, kick-offs and restarts
- `game/src/physics.js` — ball motion, rising shots, lines and bounces
- `game/src/ai.js` — team-mates' runs, opponents' pressing, goalkeepers
- `game/src/render.js` — pitch, players, ball, scoreboard and overlays
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — WebAudio whistle, kick and crowd, made at run time
- `game/src/config.js` — canvas size, palette, teams, timing
- `game/src/random.js` — seeded randomness for reproducible scenes
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game in the browser

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
