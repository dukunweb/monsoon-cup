# monsoon-cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/dukunweb/monsoon-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/dukunweb/monsoon-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Monsoon Cup** is a six-a-side football game played under floodlights in the monsoon rain: the drops glow as they fall through the floodlight beams, water stands in puddles that ring with every drop, and the soaked turf mirrors each player. Pick one of four invented clubs (Harbor Herons, Volcano Vipers, Tea Hill Monks, Night Market Kites), then play a friendly or the **Monsoon Cup** (semi-final and final against the other clubs, level ties settled by a **penalty shoot-out** where you take the kicks and pick your keeper's dive, the other semi played out by the engine itself), each match with two halves, a clock, throw-ins, corners, goal kicks, diving keepers, slide tackles that the referee judges (free kicks, penalties and yellow cards), team tactics you switch mid-match, a crowd of thousands that roars and throws confetti when you score, a slow-motion **goal replay** with the ball's path drawn on the grass, and a full-time report with the stats.

It runs in a desktop browser from plain static files: a 2D canvas with a broadcast-style perspective camera, no libraries, and every sound synthesised with Web Audio.

**Controls:** WASD or the arrow keys move · Shift sprints (uses stamina) · the mouse aims · left click or J passes (hold for a lofted ball) · right click, Space or K charges a shot (release to strike, overcharge and it flies high) or slide-tackles when you don't have the ball · Q switches player · 1, 2, 3 pick the team tactic (defend, balanced, high press) · C toggles the zoom · M mutes · O or the gear opens settings (sound, rain, camera, difficulty, length) · P pauses · any key skips a replay · in a shoot-out, ↑/↓ picks your keeper's dive.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshot scenes: `?shot=cover|goal|replay|pens|attack|end|title|cup&seed=1`.

## Tests

```sh
node --test tests/
```

Seventeen tests on the ball physics, the camera, whole computer-vs-computer matches (they end, the score matches the goals, a seed always replays the same match), the shoot-out rules, the cup from the semi-finals to a champion, and goal replays leaving the live match untouched.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
