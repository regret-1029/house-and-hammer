# House & Hammer — Curling

![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/regret-1029/house-and-hammer/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/regret-1029/house-and-hammer/reward.svg)

An original curling game built for the
[make.fun best curling game bounty](https://make.fun/c/best-curling-game-20261228-2125).

Eight stones an end, closest to the button scores. You throw red against
the Frostline skip: draw behind centre guards, freeze on shot rock, peel
the guard, or take out the counting stone and roll behind cover — then
sweep hard to bend the line and steal the end. The sheet is seen from
above with the house, both teams' stones, the brush trail, and the end,
hammer and score always on screen.

## Play

Serve the `game/` folder with any static HTTP server and open it in a
desktop browser — no build step, no network requests, everything local:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

## Controls

| Action | Input |
| --- | --- |
| Aim the broom | Mouse |
| Weight (guard / draw / take-out) | W / S |
| Curl (in-turn / out-turn) | A / D or Q / E |
| Deliver the stone | Space, Enter, or click |
| Sweep (farther + straighter) | Hold mouse and wiggle, or hold S / Space |
| Match length 2 / 4 / 6 / 8 ends | ← → on the title screen |
| Pause / mute | P / M |

## The game

- **Real curling structure** — alternating stones, hammer to the team
  that did not score (blank ends keep it), extra end if tied, hog-line
  removals, and the five-rock free guard rule: early guards cannot be
  removed, and trying restores the guard and burns your stone.
- **Believable ice** — release weight, rotation-driven curl that grows
  as the stone slows, near-elastic take-outs with spin transfer, and
  sweeping that visibly extends and straightens the line, brush trail
  shining behind the stone.
- **A skip that reads the house** — Frostline simulates candidate
  draws, guards, freezes and take-outs on the same physics you use,
  prices counting stones, buried stones and guards, and calls its shot
  on screen before throwing. Its execution noise shrinks as the match
  goes on.
- **Broadcast HUD** — end, hammer badge, score, stones remaining and a
  per-end scoreboard, plus a live "counting" readout over the house and
  gold rings on the stones that are currently scoring.
- **Sound** — stone rumble tied to speed, granite clacks, brush swishes
  and score chimes, all synthesized with WebAudio. Zero assets, zero
  libraries, zero network.

## Layout

- `game/index.html` + `game/src/{config,physics,ai,audio,render,shots,main}.js`
  — the game, native Canvas 2D.
- `main.ts` — the make.fun hand-in program; copies `game/` +
  `screenshots/` to the output directory and writes `dossier.json` via
  `vendor/makefun-game.ts` (kit copy, unchanged).
- `screenshots/` — real renders staged with
  `game/?shot=cover|aim|end|result&seed=7`.

MIT licensed — see `LICENSE`.
