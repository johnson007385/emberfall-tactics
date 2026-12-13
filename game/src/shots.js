// Emberfall Tactics — staged screenshot scenes (?shot=cover|battle|
// ability|victory&seed=1). Each scene arranges a real battle state and
// lets the normal renderer draw it: real renders of the game's own
// code, frozen at a readable moment, never composited.

import { BOARD } from './config.js';
import { attackPreview, attackTilesFrom, reachableTiles } from './world.js';
import { tileCenter } from './render.js';

function place(state, id, x, y, hp) {
  const unit = state.units.find((u) => u.id === id);
  unit.x = x;
  unit.y = y;
  unit.drawX = x;
  unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function burstAt(game, x, y, colors, count = 26) {
  const c = tileCenter(x, y);
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const speed = 0.6 + ((i * 37) % 10) / 9;
    particles.push({
      x: c.px, y: c.py - 8,
      vx: Math.cos(angle) * speed * 1.7,
      vy: Math.sin(angle) * speed * 1.2 - 0.7,
      r: 2.4 + ((i * 13) % 4),
      color: colors[i % colors.length],
    });
  }
  game.effects.push({ kind: 'burst', t: 0.38, particles });
  game.effects.push({ kind: 'ring', t: 0.3, x: c.px, y: c.py + 18, radius: 58, color: colors[0] });
}

function floater(game, x, y, text, color, big = false) {
  const c = tileCenter(x, y);
  game.floaters.push({ x: c.px, y: c.py - 34, text, color, big, t: 0.22 });
}

function selectWithOverlays(game, unit, showAttackRing = true) {
  game.selected = unit;
  game.inspected = unit;
  game.reach = reachableTiles(game.state, unit);
  game.attackRing = showAttackRing ? attackTilesFrom(unit, unit.x, unit.y) : null;
  game.cursor = { x: unit.x, y: unit.y };
}

function previewFor(game, attacker, defender, title) {
  const p = attackPreview(game.state, attacker, defender);
  game.preview = { ...p, title };
  game.hover = { x: defender.x, y: defender.y };
}

export function stageShot(game, name, startBattle) {
  game.frozen = true;
  game.time = 1.35;
  if (name === 'cover') {
    startBattle(1);
    const s = game.state;
    s.round = 3;
    s.log = [
      'Morvain hexes Bram: -4 attack for 2 phases.',
      'Vex slips through the thornwood, flanking Drog.',
      '— Round 3: your move. —',
    ];
    const bram = place(s, 'bram', 6, 4, 27);
    bram.hexed = 1;
    const sylvi = place(s, 'sylvi', 5, 6, 22);
    place(s, 'odric', 4, 3, 17);
    place(s, 'mira', 4, 5, 24);
    const vex = place(s, 'vex', 7, 5, 19);
    vex.poison = 1;
    place(s, 'morvain', 9, 4, 15);
    const drog = place(s, 'drog', 8, 4, 24);
    place(s, 'ilsa', 7, 2, 22);
    place(s, 'fen', 8, 6, 13);
    place(s, 'karg', 10, 3, 20);
    place(s, 'vess', 10, 6, 9);
    game.score = 300;
    selectWithOverlays(game, sylvi);
    previewFor(game, sylvi, drog, 'Sylvi → Drog (Ash Brute)');
    game.hint = 'Sylvi selected — blue: move · red ring: bow range 2–4 · preview shows cover, crit and counter.';
  } else if (name === 'battle') {
    startBattle(0);
    const s = game.state;
    s.round = 2;
    s.log = [
      "Odric's blast hits Ghor for 11. Ghor is burning!",
      'Pell ducks the blast — thornwood cover turned the blow.',
      '— Round 2: your move. —',
    ];
    const bram = place(s, 'bram', 5, 4, 30);
    place(s, 'sylvi', 3, 3, 22);
    const odric = place(s, 'odric', 4, 5, 20);
    odric.acted = true;
    odric.cooldown = 3;
    place(s, 'mira', 3, 5, 24);
    place(s, 'vex', 5, 6, 21);
    const ghor = place(s, 'ghor', 7, 4, 19);
    ghor.burn = 2;
    ghor.flash = 0.7;
    place(s, 'pell', 8, 3, 22);
    place(s, 'sszra', 9, 5, 14);
    place(s, 'tamm', 8, 6, 22);
    place(s, 'ursa', 10, 4, 38);
    game.score = 100;
    selectWithOverlays(game, bram);
    burstAt(game, 7, 4, ['#ffb347', '#ff7a3c', '#ffe27a', '#ff5a4d'], 34);
    floater(game, 7, 4, '-11 BURNING', '#ffb347', true);
    floater(game, 8, 3, 'MISS — COVER', '#cfe3ff');
    game.hint = 'Fireball splashes and burns. Forest cover really does turn blows aside — the log says why.';
  } else if (name === 'ability') {
    startBattle(1);
    const s = game.state;
    s.round = 4;
    s.log = [
      'Mira mends Vex for 12 and cleanses them.',
      'The foes bunch up by the banner stone…',
      '— Round 4: your move. —',
    ];
    place(s, 'bram', 6, 4, 22);
    const sylvi = place(s, 'sylvi', 5, 5, 20);
    place(s, 'odric', 3, 6, 15);
    const mira = place(s, 'mira', 4, 6, 24);
    mira.acted = true;
    const vex = place(s, 'vex', 6, 5, 18);
    place(s, 'morvain', 9, 4, 12);
    place(s, 'drog', 8, 4, 20);
    place(s, 'ilsa', 8, 3, 16);
    place(s, 'fen', 8, 5, 22);
    place(s, 'karg', 10, 3, 20);
    place(s, 'vess', 10, 6, 20);
    game.score = 400;
    selectWithOverlays(game, sylvi, false);
    game.mode = 'ability';
    game.abilityTiles = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        game.abilityTiles.push({ x: 8 + dx, y: 4 + dy });
      }
    }
    game.hover = { x: 8, y: 4 };
    game.cursor = { x: 8, y: 4 };
    burstAt(game, vex.x, vex.y, ['#b8ffc4', '#fff3c4', '#62d96b'], 18);
    floater(game, vex.x, vex.y, '+12 MEND', '#7dff8a', true);
    game.hint = 'Arrow Volley: pick the centre tile — every foe in the amber 3x3 patch is hit, no counters.';
  } else if (name === 'victory') {
    startBattle(2);
    const s = game.state;
    s.round = 6;
    s.over = 'won';
    s.log = [
      'Vex flanks The Warden — crit for 17!',
      'The Warden falls to Vex!',
      'The Ember Throne is cold at last.',
    ];
    place(s, 'bram', 8, 4, 14);
    place(s, 'sylvi', 7, 2, 18);
    place(s, 'odric', 7, 6, 11);
    place(s, 'mira', 6, 4, 20);
    const vex = place(s, 'vex', 9, 5, 16);
    for (const foe of s.units.filter((u) => u.side === 'foe')) {
      foe.hp = 0;
      foe.deathFade = 0.25;
    }
    game.score = 1700;
    game.selected = vex;
    game.inspected = vex;
    game.reach = null;
    game.attackRing = null;
    game.showEnd = true;
    burstAt(game, 10, 4, ['#ffd94d', '#ffb347', '#fff3c4'], 40);
    floater(game, 10, 4, 'WARDEN FELLED', '#ffd94d', true);
    game.hint = 'Campaign complete — three maps, five heroes, one banner still flying.';
    void BOARD;
  }
}
