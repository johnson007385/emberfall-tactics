# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/johnson007385/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/johnson007385/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Five banner-bearers. Three burning maps. Every tile a decision.

**Emberfall Tactics** is a complete, original turn-based tactics game that runs
offline in a desktop browser from static files — no build step, no network, no
image or audio assets (every sprite is painted in code, every sound is
synthesised with WebAudio).

![Emberfall Tactics cover](screenshots/1-cover.jpg)

## The game

- **Grid tactics with real positioning** — 12×9 maps, Dijkstra movement ranges,
  attack-range rings, and a damage preview (hit %, damage band, crit %,
  counterattack warning, and *why*: cover, high ground, long shot, hex).
- **Terrain that changes the plan** — thornwood and ruins give cover + guard,
  cinder hills raise hit and damage, blackwater blocks feet but not arrows,
  ember vents burn whoever ends a phase on them, the banner stone does both.
- **Five hero classes, five foe kinds** — Knight (Shield Bash stun + shove),
  Archer (Arrow Volley 3×3), Pyromancer (Fireball splash + burn), Cleric
  (Mend heal + cleanse), Rogue (Venom Edge poison, flanking crits) against
  brutes, skirmishers, ember spitters, a hexer and the Ember Warden boss.
- **Flanking, status effects, cooldowns** — poison, burn, hex and stun tick at
  phase start; a melee hit with an ally on the far side crits far more.
- **An enemy AI that plays the board** — it scores every reachable tile against
  every action (expected damage, kills, healing, cover, high ground, not
  standing in a vent), keeps ranged units at range and focuses the wounded.
- **A three-map campaign** — The Ashen Ford, Thornwood Ruins, The Ember
  Throne. Heroes rest (+10 HP) between maps; score carries across.
- **Feel** — animated movement along the path, projectiles, slash arcs,
  particles, floating combat text that names the reason for a miss, phase
  banners, screen shake, synthesised SFX + ember-pad ambience, mute with M.
- **Turn order strip** — every living unit as a chip, spent units ticked.

## Controls

| Input | Action |
|---|---|
| Click hero / blue tile / foe | Select / move / attack |
| Attack, ★ Ability, Wait, Undo, END TURN | Action buttons in the side panel |
| Tab | Cycle heroes who have not acted |
| Arrows / WASD + Enter | Move cursor, confirm |
| E / U / H / M / R | End turn / undo move / help / mute / restart map |
| 1 / 2 | Attack mode / ability mode |
| Esc | Cancel targeting |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

Hand-in (make.fun): `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json` via
`vendor/makefun-game.ts`.

## Layout

- `game/src/config.js` — terrain, classes, abilities, the three maps
- `game/src/world.js` — pure battle rules (pathfinding, previews, resolution)
- `game/src/ai.js` — the foe brain: tile × action scoring
- `game/src/render.js` — board, terrain, unit silhouettes, effects
- `game/src/hud.js` — turn order, unit card, preview, buttons, overlays
- `game/src/audio.js` — WebAudio synthesis, no audio files
- `game/src/input.js` — mouse/keyboard → intents
- `game/src/shots.js` — staged screenshot scenes
- `game/src/main.js` — canvas shell and phase machine

MIT licensed. An entry for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
