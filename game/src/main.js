// Emberfall Tactics — game shell and turn flow. Owns the canvas, the
// animation queue and the phase machine; rules live in world.js, the
// foe brain in ai.js, painting in render.js + hud.js.

import { ABILITIES, BOARD, CLASSES, VIEW } from './config.js';
import {
  attackPreview, attackTilesFrom, carriedHp, createBattle, endFoePhase,
  endHeroPhase, living, manhattan, pathTo, reachableTiles, resolveAbility,
  resolveAttack, unitAt,
} from './world.js';
import { activationOrder, planActivation } from './ai.js';
import { drawBackdrop, drawBoard, drawEffects, drawUnit, tileCenter } from './render.js';
import { drawBanner, drawEndOverlay, drawHelp, drawHud, drawTitle } from './hud.js';
import { attachInput, CURSOR_KEYS } from './input.js';
import { isMuted, sfx, startAmbience, toggleMute } from './audio.js';
import { seedFromQuery } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const seed = seedFromQuery(window.location.search);
const shotName = new URLSearchParams(window.location.search).get('shot');

const game = {
  state: null,
  screen: 'title',
  showHelp: false,
  showEnd: false,
  selected: null,
  inspected: null,
  reach: null,
  attackRing: null,
  abilityTiles: null,
  pathPreview: null,
  preview: null,
  hover: null,
  cursor: { x: 0, y: 4 },
  mode: 'command',
  effects: [],
  floaters: [],
  banner: null,
  hint: '',
  score: 0,
  scoreAtMapStart: 0,
  muted: false,
  buttons: [],
  canUndo: false,
  undoSnapshot: null,
  titleHeroes: [],
  time: 0,
  shake: 0,
  frozen: false,
};

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = Math.floor(VIEW.width * scale) + 'px';
  canvas.style.height = Math.floor(VIEW.height * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startBattle(mapIndex, carried) {
  game.state = createBattle(mapIndex, seed, carried);
  game.screen = 'battle';
  game.showEnd = false;
  game.selected = null;
  game.inspected = null;
  game.reach = null;
  game.attackRing = null;
  game.abilityTiles = null;
  game.preview = null;
  game.effects = [];
  game.floaters = [];
  game.mode = 'command';
  game.canUndo = false;
  game.undoSnapshot = null;
  game.scoreAtMapStart = game.score;
  game.hint = game.state.map.intro;
  announce(game.state.map.name + '. ' + game.state.map.objective + '.');
  const first = living(game.state, 'hero')[0];
  if (first) selectUnit(first);
}

function refreshOverlays() {
  const unit = game.selected;
  if (!unit || unit.hp <= 0) {
    game.reach = null;
    game.attackRing = null;
    return;
  }
  game.reach = unit.moved ? null : reachableTiles(game.state, unit);
  game.attackRing = unit.acted ? null : attackTilesFrom(unit, unit.x, unit.y);
}

function selectUnit(unit) {
  game.selected = unit;
  game.inspected = unit;
  game.mode = 'command';
  game.abilityTiles = null;
  game.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
  if (unit.side === 'hero' && !unit.acted) {
    game.hint = unit.name + ' — click a blue tile to move, a foe in the red ring to attack, ' +
      'or use ★ ' + ABILITIES[CLASSES[unit.cls].ability].name + '.';
  }
  announce(unit.name + ', ' + CLASSES[unit.cls].title + ', ' + unit.hp + ' HP.');
}

function nextUnactedHero() {
  return living(game.state, 'hero').find((u) => !u.acted) || null;
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
async function wait(ms) {
  const start = performance.now();
  while (performance.now() - start < ms) await frame();
}

function addFloater(unit, text, color, big = false) {
  const c = tileCenter(unit.drawX, unit.drawY);
  game.floaters.push({ x: c.px, y: c.py - 36, text, color, big, t: 0 });
}

function burst(unit, colors, count = 22) {
  const c = tileCenter(unit.drawX, unit.drawY);
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.5 + Math.random() * 1.4;
    particles.push({
      x: c.px, y: c.py - 8,
      vx: Math.cos(angle) * speed * 1.8,
      vy: Math.sin(angle) * speed * 1.2 - 0.8,
      r: 2 + Math.random() * 3,
      color: colors[i % colors.length],
    });
  }
  game.effects.push({ kind: 'burst', t: 0, dur: 0.65, particles });
}

async function animateMove(unit, path) {
  if (path.length < 2) return;
  sfx.move();
  for (const step of path.slice(1)) {
    const fromX = unit.drawX;
    const fromY = unit.drawY;
    unit.facing = step.x >= fromX ? 1 : -1;
    const start = performance.now();
    while (performance.now() - start < 125) {
      const t = Math.min(1, (performance.now() - start) / 125);
      unit.drawX = fromX + (step.x - fromX) * t;
      unit.drawY = fromY + (step.y - fromY) * t;
      await frame();
    }
    unit.drawX = step.x;
    unit.drawY = step.y;
  }
}

async function playEvents(events) {
  for (const event of events) {
    if (event.type === 'strike') {
      const from = tileCenter(event.from.drawX, event.from.drawY);
      const to = tileCenter(event.to.drawX, event.to.drawY);
      if (event.ranged) {
        sfx.bow();
        const dx = to.px - from.px;
        const dy = to.py - from.py;
        const len = Math.hypot(dx, dy) || 1;
        game.effects.push({
          kind: 'projectile', t: 0, dur: 0.34,
          x0: from.px, y0: from.py - 18, x1: to.px, y1: to.py - 14,
          vx: dx / len, vy: dy / len, arc: 42,
          color: event.from.cls === 'mage' || event.from.cls === 'spitter' ? '#ffb347' : '#ffe9b8',
        });
        await wait(340);
      } else {
        sfx.sword();
        game.effects.push({
          kind: 'slash', t: 0, dur: 0.3, x: to.px, y: to.py - 8,
          from: event.from.facing > 0 ? -2.4 : -0.7, color: '#ffffff',
        });
        await wait(240);
      }
      if (event.hit) {
        if (event.crit) sfx.crit(); else sfx.hit();
        game.shake = event.crit ? 7 : 3.5;
        burst(event.to, ['#ffd94d', '#ff7a3c', '#ffffff'], event.crit ? 30 : 18);
        addFloater(event.to,
          (event.counter ? 'COUNTER ' : '') + '-' + event.damage + (event.crit ? ' CRIT!' : ''),
          event.crit ? '#ffd94d' : '#ff9a7a', event.crit);
      } else {
        sfx.miss();
        addFloater(event.to, 'MISS', '#cfe3ff');
        game.hint = 'Missed — ' + event.missReason + '.';
      }
      await wait(330);
    } else if (event.type === 'blast') {
      sfx.fire();
      game.shake = 6;
      const c = tileCenter(event.x, event.y);
      game.effects.push({
        kind: 'ring', t: 0, dur: 0.55, x: c.px, y: c.py + 16,
        radius: 92, color: event.kind === 'volley' ? '#ffe9b8' : '#ffb347',
      });
      const fake = { drawX: event.x, drawY: event.y };
      burst(fake, ['#ffb347', '#ff7a3c', '#ffe27a'], 36);
      await wait(300);
    } else if (event.type === 'heal') {
      sfx.heal();
      burst(event.to, ['#b8ffc4', '#fff3c4', '#62d96b'], 24);
      addFloater(event.to, '+' + event.amount + ' MEND', '#7dff8a', true);
      await wait(420);
    } else if (event.type === 'hex') {
      sfx.hex();
      burst(event.to, ['#c9a7ff', '#8a5fd6'], 20);
      addFloater(event.to, 'HEXED -4 ATK', '#c9a7ff', true);
      await wait(420);
    } else if (event.type === 'status') {
      addFloater(event.unit, event.text, event.color, true);
      await wait(300);
    } else if (event.type === 'death') {
      sfx.death();
      burst(event.unit, ['#ffffff', '#ffb347', '#8d8296'], 30);
      addFloater(event.unit, event.unit.name.toUpperCase() + ' FALLS', '#ffffff', true);
      const unit = event.unit;
      unit.deathFade = 1;
      const start = performance.now();
      while (performance.now() - start < 550) {
        unit.deathFade = 1 - (performance.now() - start) / 550;
        await frame();
      }
      unit.deathFade = 0;
    }
  }
}

async function showBanner(title, sub, color) {
  game.banner = { title, sub, color, t: 0 };
  await wait(1050);
  game.banner = null;
}

async function finishIfOver() {
  if (!game.state.over) return false;
  game.mode = 'command';
  game.reach = null;
  game.attackRing = null;
  game.abilityTiles = null;
  game.preview = null;
  game.score = game.scoreAtMapStart + game.state.score +
    (game.state.over === 'won' ? living(game.state, 'hero').length * 50 : 0);
  if (game.state.over === 'won') sfx.victory(); else sfx.defeat();
  await showBanner(
    game.state.over === 'won' ? 'VICTORY' : 'DEFEAT',
    game.state.over === 'won' ? game.state.map.name + ' is yours.' : 'The banner falls…',
    game.state.over === 'won' ? '#ffd94d' : '#ff7a5c',
  );
  game.showEnd = true;
  announce(game.state.over === 'won' ? 'Victory.' : 'Defeat.');
  return true;
}

async function afterHeroAction() {
  refreshOverlays();
  if (await finishIfOver()) return;
  const next = nextUnactedHero();
  if (next) {
    selectUnit(next);
  } else {
    game.hint = 'Every hero has acted — the foes answer.';
    await wait(450);
    await endTurn();
  }
}

async function heroMove(unit, tile) {
  const reach = reachableTiles(game.state, unit);
  const path = pathTo(reach, tile.x, tile.y);
  if (path.length < 2) return;
  game.mode = 'animating';
  game.undoSnapshot = { unit, x: unit.x, y: unit.y };
  game.canUndo = true;
  unit.x = tile.x;
  unit.y = tile.y;
  unit.moved = true;
  await animateMove(unit, path);
  game.mode = 'command';
  selectUnit(unit);
  game.canUndo = true;
  const targets = living(game.state, 'foe')
    .filter((foe) => attackTilesFrom(unit, unit.x, unit.y)
      .some((t) => t.x === foe.x && t.y === foe.y));
  game.hint = targets.length
    ? unit.name + ' moved. ' + targets.length + ' foe(s) in range — attack, use ★ ability, or Wait.'
    : unit.name + ' moved. No foe in range — Wait, or Undo (U) to reposition.';
}

async function heroAttack(unit, foe) {
  game.mode = 'animating';
  game.canUndo = false;
  game.preview = null;
  const events = resolveAttack(game.state, unit, foe);
  await playEvents(events);
  game.mode = 'command';
  await afterHeroAction();
}

async function heroAbility(unit, target) {
  game.mode = 'animating';
  game.canUndo = false;
  game.preview = null;
  game.abilityTiles = null;
  const events = resolveAbility(game.state, unit, target);
  await playEvents(events);
  game.mode = 'command';
  await afterHeroAction();
}

async function endTurn() {
  if (game.state.phase !== 'hero' || game.state.over) return;
  game.mode = 'animating';
  game.selected = null;
  game.reach = null;
  game.attackRing = null;
  game.abilityTiles = null;
  game.preview = null;
  game.canUndo = false;
  sfx.enemyTurn();
  await showBanner('ENEMY PHASE', 'The ash-born move…', '#ff7a5c');
  await playEvents(endHeroPhase(game.state));
  if (await finishIfOver()) return;
  for (const foe of activationOrder(game.state, 'foe')) {
    if (game.state.over) break;
    if (foe.hp <= 0 || foe.acted) continue;
    game.inspected = foe;
    const plan = planActivation(game.state, foe);
    if (plan.moveTo) {
      const reach = reachableTiles(game.state, foe);
      const path = pathTo(reach, plan.moveTo.x, plan.moveTo.y);
      foe.x = plan.moveTo.x;
      foe.y = plan.moveTo.y;
      foe.moved = true;
      await animateMove(foe, path);
    }
    if (plan.action.kind === 'attack' && plan.action.target.hp > 0) {
      await playEvents(resolveAttack(game.state, foe, plan.action.target));
    } else if (plan.action.kind === 'ability') {
      const target = plan.action.target;
      if (!target.hp || target.hp > 0) {
        await playEvents(resolveAbility(game.state, foe, target));
      } else {
        foe.acted = true;
      }
    } else {
      foe.acted = true;
    }
    await wait(160);
  }
  if (await finishIfOver()) return;
  sfx.turn();
  await showBanner('YOUR PHASE', 'Round ' + (game.state.round + 1) + ' — command the banner.', '#62d96b');
  await playEvents(endFoePhase(game.state));
  game.mode = 'command';
  if (await finishIfOver()) return;
  const first = nextUnactedHero();
  if (first) selectUnit(first);
}

function abilityTargetTiles(unit) {
  const ability = ABILITIES[CLASSES[unit.cls].ability];
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= ability.range[0] && d <= ability.range[1]) tiles.push({ x, y });
    }
  }
  return tiles;
}

function updatePreview(tile) {
  game.preview = null;
  game.pathPreview = null;
  const unit = game.selected;
  if (!tile || !unit || unit.side !== 'hero' || unit.acted ||
      game.state.phase !== 'hero' || game.mode === 'animating') return;
  const foe = unitAt(game.state, tile.x, tile.y);
  if (foe && foe.side === 'foe' && game.attackRing &&
      game.attackRing.some((t) => t.x === tile.x && t.y === tile.y)) {
    const p = attackPreview(game.state, unit, foe);
    game.preview = {
      ...p,
      title: unit.name + ' → ' + foe.name + ' (' + CLASSES[foe.cls].title + ')',
    };
  }
  if (game.reach && game.reach.has(tile.x + ',' + tile.y) && !foe) {
    game.pathPreview = pathTo(game.reach, tile.x, tile.y);
  }
}

function onTileClick(tile) {
  if (game.screen !== 'battle' || game.showHelp || game.showEnd) return;
  if (game.mode === 'animating' || game.state.phase !== 'hero' || game.state.over) return;
  const clicked = unitAt(game.state, tile.x, tile.y);
  const unit = game.selected;
  game.cursor = tile;

  if (game.mode === 'ability' && unit) {
    const abilityId = CLASSES[unit.cls].ability;
    const ability = ABILITIES[abilityId];
    const inRange = abilityTargetTiles(unit).some((t) => t.x === tile.x && t.y === tile.y);
    if (!inRange) {
      game.hint = ability.name + ' cannot reach that tile.';
      sfx.cancel();
      return;
    }
    if (ability.target === 'enemy' && clicked && clicked.side === 'foe') {
      heroAbility(unit, clicked);
    } else if (ability.target === 'ally' && clicked && clicked.side === 'hero') {
      heroAbility(unit, clicked);
    } else if (ability.target === 'tile') {
      heroAbility(unit, { x: tile.x, y: tile.y });
    } else {
      game.hint = ability.name + ' needs a ' + ability.target + ' target.';
      sfx.cancel();
    }
    return;
  }

  if (clicked && clicked.side === 'hero') {
    sfx.select();
    selectUnit(clicked);
    return;
  }
  if (!unit || unit.side !== 'hero' || unit.acted) {
    if (clicked) {
      game.inspected = clicked;
      game.hint = clicked.name + ' — ' + CLASSES[clicked.cls].blurb;
    }
    return;
  }
  if (clicked && clicked.side === 'foe') {
    if (game.attackRing && game.attackRing.some((t) => t.x === tile.x && t.y === tile.y)) {
      heroAttack(unit, clicked);
    } else {
      game.inspected = clicked;
      const d = manhattan(unit, clicked);
      game.hint = clicked.name + ' is ' + d + ' tiles away — ' + unit.name +
        ' reaches ' + CLASSES[unit.cls].range[0] + '–' + CLASSES[unit.cls].range[1] + '. Move closer.';
      sfx.cancel();
    }
    return;
  }
  if (!unit.moved && game.reach && game.reach.has(tile.x + ',' + tile.y)) {
    heroMove(unit, tile);
  }
}

function onButton(id) {
  startAmbience();
  if (id === 'mute') {
    game.muted = toggleMute();
    return;
  }
  if (id === 'help') { game.showHelp = true; sfx.select(); return; }
  if (id === 'closeHelp') { game.showHelp = false; sfx.confirm(); return; }
  if (id === 'start') {
    sfx.confirm();
    game.score = 0;
    startBattle(0);
    showBanner(game.state.map.name.toUpperCase(), game.state.map.objective, '#ffb347');
    return;
  }
  if (id === 'nextMap') {
    const carried = carriedHp(game.state);
    const next = game.state.mapIndex + 1;
    sfx.confirm();
    startBattle(next, carried);
    showBanner(game.state.map.name.toUpperCase(), game.state.map.objective, '#ffb347');
    return;
  }
  if (id === 'retry') {
    game.score = game.scoreAtMapStart;
    startBattle(game.state.mapIndex);
    return;
  }
  if (id === 'restart') {
    game.score = 0;
    startBattle(0);
    return;
  }
  const unit = game.selected;
  if (id === 'endTurn') { endTurn(); return; }
  if (!unit || game.mode === 'animating') return;
  if (id === 'attack') {
    game.mode = game.mode === 'attack' ? 'command' : 'attack';
    game.abilityTiles = null;
    game.hint = 'Attack: click a foe inside the red ring. The preview shows hit, damage, crit and counter.';
    sfx.select();
  } else if (id === 'ability') {
    const abilityId = CLASSES[unit.cls].ability;
    if (abilityId === 'slam') {
      heroAbility(unit, { x: unit.x, y: unit.y });
      return;
    }
    game.mode = game.mode === 'ability' ? 'command' : 'ability';
    game.abilityTiles = game.mode === 'ability' ? abilityTargetTiles(unit) : null;
    game.hint = ABILITIES[abilityId].name + ': ' + ABILITIES[abilityId].text + ' Click a highlighted tile.';
    sfx.select();
  } else if (id === 'wait') {
    unit.acted = true;
    game.canUndo = false;
    sfx.confirm();
    afterHeroAction();
  } else if (id === 'undo' && game.canUndo && game.undoSnapshot) {
    const snap = game.undoSnapshot;
    snap.unit.x = snap.x;
    snap.unit.y = snap.y;
    snap.unit.drawX = snap.x;
    snap.unit.drawY = snap.y;
    snap.unit.moved = false;
    game.canUndo = false;
    game.undoSnapshot = null;
    sfx.cancel();
    selectUnit(snap.unit);
    game.hint = 'Move taken back. ' + snap.unit.name + ' may move again.';
  }
}

function onKey(key) {
  if (key === 'm') { game.muted = toggleMute(); return; }
  if (key === 'h') { game.showHelp = !game.showHelp; return; }
  if (game.showHelp) {
    if (key === 'escape' || key === 'enter') game.showHelp = false;
    return;
  }
  if (game.screen === 'title') {
    if (key === 'enter' || key === ' ') onButton('start');
    return;
  }
  if (game.showEnd) {
    if (key === 'enter') {
      onButton(game.state.over === 'won'
        ? (game.state.mapIndex === 2 ? 'restart' : 'nextMap')
        : 'retry');
    }
    return;
  }
  if (CURSOR_KEYS[key]) {
    const [dx, dy] = CURSOR_KEYS[key];
    game.cursor = {
      x: Math.max(0, Math.min(BOARD.cols - 1, game.cursor.x + dx)),
      y: Math.max(0, Math.min(BOARD.rows - 1, game.cursor.y + dy)),
    };
    game.hover = game.cursor;
    const unit = unitAt(game.state, game.cursor.x, game.cursor.y);
    if (unit) game.inspected = unit;
    updatePreview(game.cursor);
    return;
  }
  if (key === 'enter' || key === ' ') { onTileClick(game.cursor); return; }
  if (key === 'tab') {
    const heroes = living(game.state, 'hero').filter((u) => !u.acted);
    if (heroes.length) {
      const idx = heroes.findIndex((u) => game.selected && u.id === game.selected.id);
      selectUnit(heroes[(idx + 1) % heroes.length]);
      sfx.select();
    }
    return;
  }
  if (key === 'escape') {
    game.mode = 'command';
    game.abilityTiles = null;
    if (game.selected) selectUnit(game.selected);
    return;
  }
  if (key === 'e') { endTurn(); return; }
  if (key === 'u') { onButton('undo'); return; }
  if (key === '1') { onButton('attack'); return; }
  if (key === '2') { onButton('ability'); return; }
  if (key === 'r' && game.mode !== 'animating') {
    game.score = game.scoreAtMapStart;
    startBattle(game.state.mapIndex);
  }
}

attachInput(canvas, {
  buttons: () => game.buttons,
  onGesture: () => startAmbience(),
  onHover: (tile) => {
    game.hover = tile;
    if (tile) {
      const unit = unitAt(game.state, tile.x, tile.y);
      if (unit && game.mode !== 'ability') game.inspected = unit;
      else if (game.selected) game.inspected = game.selected;
    }
    updatePreview(tile);
  },
  onTileClick,
  onButton,
  onKey,
});

// Boot: a battle behind the title so the first paint is already the game.
startBattle(0);
game.screen = 'title';
game.titleHeroes = living(game.state, 'hero');
game.muted = isMuted();
if (shotName) {
  game.screen = 'battle';
  stageShot(game, shotName, (mapIndex) => startBattle(mapIndex));
}

let lastNow = performance.now();
function render(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (!game.frozen) {
    game.time += dt;
    for (const fx of game.effects) fx.t += dt / (fx.dur || 0.6);
    game.effects = game.effects.filter((fx) => fx.t < 1);
    for (const floater of game.floaters) floater.t += dt / 1.15;
    game.floaters = game.floaters.filter((f) => f.t < 1);
    if (game.banner) game.banner.t += dt / 1.05;
    for (const unit of game.state.units) {
      if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 2.4);
    }
    game.shake = Math.max(0, game.shake - dt * 26);
  }
  ctx.save();
  if (game.shake > 0 && !game.frozen) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawBackdrop(ctx, game.time);
  drawBoard(ctx, game);
  const sorted = [...game.state.units].sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    if (unit.hp > 0 || (unit.deathFade ?? 0) > 0) drawUnit(ctx, game, unit);
  }
  drawEffects(ctx, game);
  ctx.restore();
  game.buttons = drawHud(ctx, game);
  drawBanner(ctx, game);
  if (game.screen === 'title') game.buttons = [...game.buttons, ...drawTitle(ctx, game)];
  if (game.showEnd) game.buttons = [...game.buttons, ...drawEndOverlay(ctx, game)];
  if (game.showHelp) game.buttons = [...game.buttons, ...drawHelp(ctx)];
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
