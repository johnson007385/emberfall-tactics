// Emberfall Tactics — interface chrome: top bar, turn-order strip,
// selected-unit card, damage preview, action buttons, battle log and
// the title / help / victory overlays. Buttons are returned as rects so
// input.js can hit-test exactly what was drawn.

import { ABILITIES, BOARD, CLASSES, PANEL, RULES_TEXT, VIEW } from './config.js';
import { living, terrainAt } from './world.js';
import { drawUnit } from './render.js';

const INK = '#f4ead8';
const DIM = '#b8a888';
const GOLD = '#ffb347';

function panelBox(ctx, x, y, w, h, fill = 'rgba(24,17,34,0.92)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, weight = '600', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = '600 ' + size + 'px system-ui, sans-serif';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, size, color);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) text(ctx, line, x, cy, size, color);
  return cy + lineHeight;
}

function button(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  ctx.fillStyle = !enabled
    ? 'rgba(70,60,80,0.55)'
    : opts.primary
      ? '#c2571f'
      : opts.active
        ? '#7a4a8a'
        : 'rgba(52,40,70,0.95)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = opts.active ? '#e6c8ff' : 'rgba(255,205,140,0.5)';
  ctx.lineWidth = opts.active ? 2.5 : 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, opts.size || 16,
    enabled ? '#fff6e6' : '#8d8296', '800', 'center');
  buttons.push({ id, x, y, w, h, enabled });
}

export function drawTopBar(ctx, view, buttons) {
  const { state } = view;
  text(ctx, 'EMBERFALL', 28, 44, 34, GOLD, '900');
  text(ctx, 'T A C T I C S', 30, 66, 13, DIM, '800');
  text(ctx, 'Map ' + (state.mapIndex + 1) + '/3 — ' + state.map.name, 330, 40, 21, INK, '800');
  text(ctx, state.map.objective, 330, 64, 14.5, DIM);
  const phaseLabel = state.over
    ? (state.over === 'won' ? 'MAP WON' : 'BANNER FALLEN')
    : state.phase === 'hero' ? 'YOUR PHASE' : 'ENEMY PHASE';
  const phaseColor = state.phase === 'hero' && !state.over ? '#62d96b' : '#ff7a5c';
  panelBox(ctx, 872, 14, 196, 62, 'rgba(24,17,34,0.9)');
  text(ctx, phaseLabel, 970, 42, 19, phaseColor, '900', 'center');
  text(ctx, 'Round ' + state.round + '   Score ' + view.score, 970, 64, 14, DIM, '700', 'center');
  button(ctx, buttons, 'help', 1084, 14, 76, 62, 'HELP');
  button(ctx, buttons, 'mute', 1172, 14, 80, 62, view.muted ? 'MUTED' : 'SOUND');
}

// Turn order: every living unit as a chip, heroes then foes, spent units
// dimmed with a tick — the phase structure is visible at a glance.
function drawTurnOrder(ctx, view) {
  const { state } = view;
  text(ctx, 'TURN ORDER', PANEL.x + 16, PANEL.y + 24, 13, GOLD, '900');
  const order = [...living(state, 'hero'), ...living(state, 'foe')];
  order.forEach((unit, i) => {
    const x = PANEL.x + 16 + i * 38;
    const y = PANEL.y + 34;
    const cls = CLASSES[unit.cls];
    const spent = unit.side === state.phase && unit.acted;
    ctx.fillStyle = spent ? 'rgba(60,52,72,0.8)' : cls.dark;
    ctx.beginPath();
    ctx.roundRect(x, y, 34, 34, 8);
    ctx.fill();
    ctx.strokeStyle = view.selected && view.selected.id === unit.id
      ? '#ffd94d'
      : unit.side === 'hero' ? '#4da3ff' : '#ff5a4d';
    ctx.lineWidth = view.selected && view.selected.id === unit.id ? 3 : 2;
    ctx.stroke();
    text(ctx, cls.glyph, x + 17, y + 24, 17, spent ? '#9a8fa8' : '#fff6e6', '900', 'center');
    if (spent) text(ctx, '✓', x + 27, y + 12, 12, '#62d96b', '900', 'center');
    const frac = unit.hp / unit.maxHp;
    ctx.fillStyle = frac > 0.5 ? '#62d96b' : frac > 0.28 ? '#ffb347' : '#ff5a4d';
    ctx.fillRect(x + 3, y + 29, 28 * frac, 3);
  });
}

function statChip(ctx, x, y, label, value) {
  ctx.fillStyle = 'rgba(52,40,70,0.9)';
  ctx.beginPath();
  ctx.roundRect(x, y, 96, 40, 8);
  ctx.fill();
  text(ctx, label, x + 10, y + 16, 10.5, DIM, '800');
  text(ctx, value, x + 10, y + 34, 17, INK, '900');
}

function drawSelectedCard(ctx, view) {
  const unit = view.inspected || view.selected;
  const x = PANEL.x + 16;
  let y = PANEL.y + 92;
  if (!unit) {
    text(ctx, 'Select a hero to command.', x, y + 26, 17, DIM, '700');
    wrapText(ctx, 'Blue tiles are movement. The red ring is attack range. ' +
      'Hover a foe for the full damage preview before you commit.',
      x, y + 56, PANEL.width - 32, 14.5, DIM, 20);
    return;
  }
  const cls = CLASSES[unit.cls];
  const ability = ABILITIES[cls.ability];
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.roundRect(x, y, 14, 58, 5);
  ctx.fill();
  text(ctx, unit.name + '  ' + unit.epithet, x + 24, y + 26, 22, INK, '900');
  const ground = terrainAt(view.state, unit.x, unit.y);
  text(ctx, cls.title + ' · ' + (unit.side === 'hero' ? 'Hero' : 'Enemy') +
    ' · standing on ' + ground.name, x + 24, y + 50, 14.5, DIM, '700');
  y += 70;
  statChip(ctx, x, y, 'HP', unit.hp + ' / ' + unit.maxHp);
  statChip(ctx, x + 104, y, 'MOVE', String(cls.move));
  statChip(ctx, x + 208, y, 'ATTACK', String(cls.atk - (unit.hexed > 0 ? 4 : 0)));
  statChip(ctx, x + 312, y, 'DEFENCE', String(cls.def));
  y += 50;
  const rangeText = cls.range[0] === cls.range[1]
    ? 'Range ' + cls.range[0]
    : 'Range ' + cls.range[0] + '–' + cls.range[1];
  text(ctx, rangeText + '   Crit ' + cls.crit + '%' +
    (unit.moved ? '   · moved' : '') + (unit.acted ? '   · acted' : ''),
    x, y + 16, 14.5, INK, '700');
  y += 28;
  const cd = unit.cooldown > 0 ? ' (ready in ' + unit.cooldown + ')' : ' (ready)';
  text(ctx, '★ ' + ability.name + cd, x, y + 14, 15.5, GOLD, '900');
  wrapText(ctx, ability.text, x, y + 36, PANEL.width - 32, 13.5, DIM, 18);
}

function drawPreview(ctx, view) {
  const p = view.preview;
  if (!p) return;
  const x = PANEL.x + 16;
  const y = PANEL.y + 318;
  panelBox(ctx, x - 6, y - 24, PANEL.width - 20, 104, 'rgba(58,26,22,0.95)');
  text(ctx, p.title, x + 6, y + 2, 16.5, '#ffd9c4', '900');
  text(ctx, 'Hit ' + p.hit + '%    Damage ' + p.dmgLo + '–' + p.dmgHi +
    '    Crit ' + p.crit + '%', x + 6, y + 28, 16, INK, '800');
  text(ctx, p.counter ? '⚠ Defender can counterattack' : 'No counterattack',
    x + 6, y + 52, 14.5, p.counter ? '#ffb347' : '#62d96b', '800');
  if (p.reasons.length) {
    text(ctx, p.reasons.join(' · '), x + 6, y + 74, 13, DIM, '700');
  }
}

function drawActions(ctx, view, buttons) {
  const unit = view.selected;
  const x = PANEL.x + 16;
  const y = PANEL.y + 412;
  const canAct = Boolean(unit && unit.side === 'hero' && !unit.acted &&
    view.state.phase === 'hero' && !view.state.over && view.mode !== 'animating');
  const ability = unit ? ABILITIES[CLASSES[unit.cls].ability] : null;
  button(ctx, buttons, 'attack', x, y, 136, 48, '⚔ Attack',
    { enabled: canAct, active: view.mode === 'attack' });
  button(ctx, buttons, 'ability', x + 144, y, 160, 48,
    ability ? '★ ' + ability.name : '★ Ability',
    { enabled: canAct && unit.cooldown === 0, active: view.mode === 'ability' });
  button(ctx, buttons, 'wait', x + 312, y, 108, 48, 'Wait', { enabled: canAct });
  button(ctx, buttons, 'undo', x, y + 56, 136, 44, '↩ Undo move',
    { enabled: Boolean(view.canUndo) });
  button(ctx, buttons, 'endTurn', x + 144, y + 56, 276, 44, 'END TURN  (E) ▶',
    { primary: true, enabled: view.state.phase === 'hero' && !view.state.over && view.mode !== 'animating' });
}

function drawLog(ctx, view) {
  const x = PANEL.x + 16;
  const y = PANEL.y + PANEL.height - 16;
  const lines = view.state.log.slice(-2);
  lines.forEach((line, i) => {
    text(ctx, line, x, y - (lines.length - 1 - i) * 19, 13.5,
      i === lines.length - 1 ? INK : DIM, '600');
  });
}

export function drawHud(ctx, view) {
  const buttons = [];
  drawTopBar(ctx, view, buttons);
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  drawTurnOrder(ctx, view);
  drawSelectedCard(ctx, view);
  drawPreview(ctx, view);
  drawActions(ctx, view, buttons);
  drawLog(ctx, view);
  // Bottom hint bar under the board.
  text(ctx, view.hint, BOARD.x, VIEW.height - 22, 15, DIM, '700');
  return buttons;
}

export function drawBanner(ctx, view) {
  if (!view.banner) return;
  const t = view.banner.t;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.8 ? (1 - t) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(14,9,20,0.78)';
  ctx.fillRect(0, 300, VIEW.width, 118);
  ctx.fillStyle = view.banner.color || GOLD;
  ctx.fillRect(0, 300, VIEW.width, 3);
  ctx.fillRect(0, 415, VIEW.width, 3);
  text(ctx, view.banner.title, VIEW.width / 2, 362, 52, view.banner.color || GOLD, '900', 'center');
  if (view.banner.sub) text(ctx, view.banner.sub, VIEW.width / 2, 396, 19, INK, '700', 'center');
  ctx.restore();
}

function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(10,6,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panelBox(ctx, x, y, w, h, 'rgba(28,20,40,0.97)');
  return { x, y };
}

export function drawTitle(ctx, view) {
  const buttons = [];
  ctx.fillStyle = 'rgba(12,8,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'EMBERFALL', VIEW.width / 2, 168, 92, GOLD, '900', 'center');
  text(ctx, 'T A C T I C S', VIEW.width / 2, 212, 30, INK, '900', 'center');
  text(ctx, 'Five banner-bearers. Three burning maps. Every tile a decision.',
    VIEW.width / 2, 252, 20, DIM, '700', 'center');
  // The hero line-up, drawn by the same painters as the battle.
  view.titleHeroes.forEach((unit, i) => {
    const fake = { ...view, selected: null, state: view.state };
    const scaled = { ...unit, drawX: 0, drawY: 0 };
    ctx.save();
    ctx.translate(400 + i * 120, 356);
    ctx.scale(1.9, 1.9);
    ctx.translate(-BOARD.x - BOARD.tile / 2, -BOARD.y - BOARD.tile / 2);
    drawUnit(ctx, fake, scaled);
    ctx.restore();
    text(ctx, unit.name, 400 + i * 120, 448, 17, INK, '900', 'center');
    text(ctx, CLASSES[unit.cls].title, 400 + i * 120, 470, 13.5, DIM, '700', 'center');
  });
  button(ctx, buttons, 'start', VIEW.width / 2 - 170, 512, 340, 62,
    '▶  START CAMPAIGN', { primary: true, size: 21 });
  button(ctx, buttons, 'help', VIEW.width / 2 - 170, 588, 340, 50, 'HOW TO PLAY');
  text(ctx, 'Mouse + keyboard · sound on for ember ambience (M mutes)',
    VIEW.width / 2, 682, 14.5, DIM, '600', 'center');
  return buttons;
}

export function drawHelp(ctx) {
  const buttons = [];
  const { x, y } = overlayPanel(ctx, 760, 560);
  text(ctx, 'HOW TO PLAY', x + 380, y + 58, 34, GOLD, '900', 'center');
  let cy = y + 104;
  for (const line of RULES_TEXT) {
    text(ctx, line, x + 48, cy, 16.5, INK, '600');
    cy += 27;
  }
  cy += 14;
  const controls = [
    'Click hero → click blue tile to move → Attack / ★ Ability → click target.',
    'Tab cycles heroes · Arrows/WASD move cursor · Enter confirms · Esc cancels.',
    'E ends the turn · U undoes a move · H help · M mute · R restart map.',
  ];
  for (const line of controls) {
    text(ctx, line, x + 48, cy, 15, DIM, '700');
    cy += 25;
  }
  button(ctx, buttons, 'closeHelp', x + 260, y + 560 - 76, 240, 52, 'CLOSE', { primary: true });
  return buttons;
}

export function drawEndOverlay(ctx, view) {
  const buttons = [];
  const { state } = view;
  const campaignWon = state.over === 'won' && state.mapIndex === 2;
  const { x, y } = overlayPanel(ctx, 680, 420);
  const title = state.over === 'lost'
    ? 'THE BANNER FALLS'
    : campaignWon ? 'THE VALE IS YOURS' : 'MAP TAKEN';
  const sub = state.over === 'lost'
    ? 'The ember takes another banner. Rally and try the map again.'
    : campaignWon
      ? 'The Warden is ash, the throne is cold, and dawn comes to the vale.'
      : state.map.name + ' is yours. The heroes rest (+10 HP) and march on.';
  text(ctx, title, x + 340, y + 92, 44, state.over === 'lost' ? '#ff7a5c' : GOLD, '900', 'center');
  wrapText(ctx, sub, x + 70, y + 136, 540, 17, INK, 24);
  const heroesAlive = living(state, 'hero').length;
  text(ctx, 'Rounds: ' + state.round + '    Heroes standing: ' + heroesAlive + '/5' +
    '    Score: ' + view.score, x + 340, y + 226, 18, DIM, '800', 'center');
  if (state.over === 'won' && !campaignWon) {
    button(ctx, buttons, 'nextMap', x + 170, y + 272, 340, 60,
      '▶  NEXT MAP', { primary: true, size: 20 });
  } else if (state.over === 'lost') {
    button(ctx, buttons, 'retry', x + 170, y + 272, 340, 60,
      '↻  RETRY MAP', { primary: true, size: 20 });
  } else {
    button(ctx, buttons, 'restart', x + 170, y + 272, 340, 60,
      '↻  PLAY AGAIN', { primary: true, size: 20 });
  }
  return buttons;
}
