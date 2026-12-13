// Emberfall Tactics — all drawing. Terrain, unit silhouettes, overlays
// and effects are painted in code on one canvas; there are no image
// assets. The board must read at a glance even shrunk: bold terrain,
// distinct class silhouettes, and overlays that tint rather than hide.

import { BOARD, CLASSES, VIEW } from './config.js';

export function tileCenter(x, y) {
  return {
    px: BOARD.x + (x + 0.5) * BOARD.tile,
    py: BOARD.y + (y + 0.5) * BOARD.tile,
  };
}

export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}

// Small deterministic hash so terrain decoration is stable per tile and
// never flickers between frames.
function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#241a2e');
  grad.addColorStop(0.55, '#1c1426');
  grad.addColorStop(1, '#140e1c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifting embers behind everything.
  for (let i = 0; i < 42; i++) {
    const ex = (hash(i, 7, 1) * VIEW.width + time * (6 + hash(i, 7, 2) * 14)) % VIEW.width;
    const ey = VIEW.height - ((hash(i, 7, 3) * VIEW.height + time * (10 + hash(i, 7, 4) * 22)) % VIEW.height);
    const r = 1 + hash(i, 7, 5) * 2.2;
    ctx.fillStyle = 'rgba(255,' + Math.floor(120 + hash(i, 7, 6) * 90) + ',60,' +
      (0.16 + 0.3 * Math.abs(Math.sin(time * 1.7 + i))) + ')';
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant broken skyline along the top.
  ctx.fillStyle = 'rgba(10,6,16,0.55)';
  for (let i = 0; i < 16; i++) {
    const w = 60 + hash(i, 3, 1) * 90;
    const h = 26 + hash(i, 3, 2) * 54;
    ctx.fillRect(i * 84 - 10, 84 - h, w, h);
  }
}

function drawTerrainTile(ctx, glyph, x, y, time) {
  const px = BOARD.x + x * BOARD.tile;
  const py = BOARD.y + y * BOARD.tile;
  const t = BOARD.tile;
  const checker = (x + y) % 2 === 0;
  const bases = {
    '.': checker ? '#4a3b2c' : '#443627',
    F: checker ? '#2e4630' : '#2a402c',
    H: checker ? '#5d4a30' : '#55432c',
    R: checker ? '#4c4653' : '#453f4c',
    W: checker ? '#1d3550' : '#1a3049',
    B: '#6b5136',
    E: checker ? '#3d2420' : '#38201c',
    S: checker ? '#54486a' : '#4d4262',
  };
  ctx.fillStyle = bases[glyph] || bases['.'];
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);

  if (glyph === '.') {
    // Ash drifts, dry grass tufts and the odd cracked stone.
    ctx.fillStyle = 'rgba(255,220,170,0.10)';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(px + 8 + hash(x, y, i) * 44, py + 10 + hash(x, y, i + 9) * 40, 5, 2);
    }
    ctx.strokeStyle = 'rgba(190,160,90,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 2; i++) {
      const gx = px + 12 + hash(x, y, i + 20) * 38;
      const gy = py + 44 + hash(x, y, i + 30) * 10;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 3, gy);
      ctx.lineTo(gx + 4, gy - 10);
      ctx.moveTo(gx + 6, gy);
      ctx.lineTo(gx + 10, gy - 7);
      ctx.stroke();
    }
    if (hash(x, y, 40) > 0.72) {
      ctx.fillStyle = 'rgba(140,130,140,0.55)';
      ctx.beginPath();
      ctx.ellipse(px + 16 + hash(x, y, 41) * 30, py + 16 + hash(x, y, 42) * 26, 6, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (glyph === 'F') {
    drawTree(ctx, px + 18 + hash(x, y, 1) * 8, py + 40, 1);
    drawTree(ctx, px + 40 + hash(x, y, 2) * 8, py + 46, 0.8);
    drawTree(ctx, px + 30, py + 26, 0.62);
  } else if (glyph === 'H') {
    ctx.fillStyle = 'rgba(255,205,140,0.20)';
    ctx.beginPath();
    ctx.ellipse(px + t / 2, py + t - 14, 24, 13, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,225,180,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 18, py + 30);
    ctx.lineTo(px + 31, py + 16);
    ctx.lineTo(px + 44, py + 30);
    ctx.stroke();
  } else if (glyph === 'R') {
    ctx.fillStyle = '#8d8698';
    ctx.fillRect(px + 10, py + 18, 8, 30);
    ctx.fillRect(px + 42, py + 12, 8, 36);
    ctx.fillStyle = '#a49db2';
    ctx.fillRect(px + 7, py + 14, 14, 6);
    ctx.fillRect(px + 39, py + 8, 14, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 24, py + 44, 16, 6);
  } else if (glyph === 'W') {
    ctx.strokeStyle = 'rgba(140,200,255,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 16 + Math.sin(time * 2 + x + i) * 1.6;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 22, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 46, wy + 5, px + 55, wy);
      ctx.stroke();
    }
  } else if (glyph === 'B') {
    ctx.fillStyle = '#7d5f3e';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 14, t - 6, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(px + 8, py, 4, t);
    ctx.fillRect(px + t - 12, py, 4, t);
  } else if (glyph === 'E') {
    const glow = 0.55 + 0.45 * Math.sin(time * 3 + x * 1.7 + y);
    ctx.strokeStyle = 'rgba(255,' + Math.floor(90 + glow * 90) + ',40,' + (0.55 + glow * 0.4) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 48);
    ctx.lineTo(px + 26, py + 30);
    ctx.lineTo(px + 36, py + 40);
    ctx.lineTo(px + 52, py + 18);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,50,' + (0.25 + glow * 0.3) + ')';
    ctx.beginPath();
    ctx.arc(px + 31, py + 32, 9 + glow * 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (glyph === 'S') {
    ctx.fillStyle = '#cfc4e8';
    ctx.beginPath();
    ctx.moveTo(px + 31, py + 8);
    ctx.lineTo(px + 44, py + 50);
    ctx.lineTo(px + 18, py + 50);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px + 31, py + 26, 6 + Math.sin(time * 4) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, cx, baseY, scale) {
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(cx - 2.5 * scale, baseY - 8 * scale, 5 * scale, 9 * scale);
  const layers = ['#1f3d26', '#28512f', '#33663a'];
  layers.forEach((color, i) => {
    const w = (30 - i * 7) * scale;
    const top = baseY - (16 + i * 13) * scale;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx + w / 2, top + 20 * scale);
    ctx.lineTo(cx - w / 2, top + 20 * scale);
    ctx.closePath();
    ctx.fill();
  });
}

export function drawBoard(ctx, view) {
  const { state, time } = view;
  // Board frame with a warm rim.
  ctx.fillStyle = '#120c18';
  ctx.fillRect(BOARD.x - 8, BOARD.y - 8, BOARD.cols * BOARD.tile + 16, BOARD.rows * BOARD.tile + 16);
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD.x - 8, BOARD.y - 8, BOARD.cols * BOARD.tile + 16, BOARD.rows * BOARD.tile + 16);
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      drawTerrainTile(ctx, state.rows[y][x], x, y, time);
    }
  }
  drawOverlays(ctx, view);
}

function tintTile(ctx, x, y, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(BOARD.x + x * BOARD.tile + 2, BOARD.y + y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
}

function ringTile(ctx, x, y, color, width = 3, inset = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.strokeRect(
    BOARD.x + x * BOARD.tile + inset, BOARD.y + y * BOARD.tile + inset,
    BOARD.tile - inset * 2, BOARD.tile - inset * 2,
  );
}

function drawOverlays(ctx, view) {
  const { selected, reach, attackRing, abilityTiles, hover, cursor, pathPreview, mode } = view;
  if (reach && selected && !selected.moved) {
    for (const tile of reach.values()) {
      if (tile.x === selected.x && tile.y === selected.y) continue;
      tintTile(ctx, tile.x, tile.y, 'rgba(70,150,255,0.34)');
      ringTile(ctx, tile.x, tile.y, 'rgba(140,200,255,0.55)', 1.5, 2);
    }
  }
  if (attackRing) {
    for (const tile of attackRing) {
      ringTile(ctx, tile.x, tile.y, 'rgba(255,84,60,0.75)', 2.5, 5);
    }
  }
  if (abilityTiles) {
    for (const tile of abilityTiles) {
      tintTile(ctx, tile.x, tile.y, 'rgba(255,170,40,0.36)');
      ringTile(ctx, tile.x, tile.y, 'rgba(255,205,90,0.9)', 2.5, 3);
    }
  }
  if (pathPreview && pathPreview.length > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const step of pathPreview.slice(1)) {
      const c = tileCenter(step.x, step.y);
      ctx.beginPath();
      ctx.arc(c.px, c.py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (hover && mode !== 'animating') {
    ringTile(ctx, hover.x, hover.y, 'rgba(255,255,255,0.85)', 2.5, 1.5);
  }
  if (cursor) {
    const c = tileCenter(cursor.x, cursor.y);
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3;
    const s = BOARD.tile / 2 - 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(c.px + sx * s, c.py + sy * s - sy * 13);
      ctx.lineTo(c.px + sx * s, c.py + sy * s);
      ctx.lineTo(c.px + sx * s - sx * 13, c.py + sy * s);
      ctx.stroke();
    }
  }
}

// One painter per class: silhouette first (hood, helm, horns, halo...),
// then the weapon, so classes separate even at contact-sheet size.
const PAINTERS = {
  knight(ctx, u, c) { body(ctx, c, u, 17); shield(ctx, c, u); helm(ctx, c, u, true); sword(ctx, c, u); },
  archer(ctx, u, c) { body(ctx, c, u, 14); hood(ctx, c, u); bow(ctx, c, u); },
  mage(ctx, u, c) { robe(ctx, c, u); pointedHat(ctx, c, u); staff(ctx, c, u, '#ffb347'); },
  cleric(ctx, u, c) { robe(ctx, c, u); halo(ctx, c); staff(ctx, c, u, '#fff3c4'); },
  rogue(ctx, u, c) { body(ctx, c, u, 13); hood(ctx, c, u); daggers(ctx, c, u); },
  brute(ctx, u, c) { body(ctx, c, u, 20); horns(ctx, c, u); club(ctx, c, u); },
  skirmisher(ctx, u, c) { body(ctx, c, u, 13); hood(ctx, c, u); daggers(ctx, c, u); },
  spitter(ctx, u, c) { body(ctx, c, u, 15); sac(ctx, c, u); },
  hexer(ctx, u, c) { robe(ctx, c, u); pointedHat(ctx, c, u); staff(ctx, c, u, '#c9a7ff'); },
  warden(ctx, u, c) { body(ctx, c, u, 22); crown(ctx, c, u); club(ctx, c, u); },
};

function body(ctx, c, u, halfWidth) {
  const cls = CLASSES[u.cls];
  ctx.fillStyle = cls.dark;
  ctx.beginPath();
  ctx.moveTo(c.px - halfWidth, c.py + 22);
  ctx.quadraticCurveTo(c.px - halfWidth - 2, c.py - 4, c.px - 8, c.py - 12);
  ctx.lineTo(c.px + 8, c.py - 12);
  ctx.quadraticCurveTo(c.px + halfWidth + 2, c.py - 4, c.px + halfWidth, c.py + 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.moveTo(c.px - halfWidth + 4, c.py + 20);
  ctx.quadraticCurveTo(c.px, c.py - 8, c.px + halfWidth - 4, c.py + 20);
  ctx.closePath();
  ctx.fill();
  head(ctx, c, u);
}

function robe(ctx, c, u) {
  const cls = CLASSES[u.cls];
  ctx.fillStyle = cls.dark;
  ctx.beginPath();
  ctx.moveTo(c.px, c.py - 14);
  ctx.lineTo(c.px + 17, c.py + 23);
  ctx.lineTo(c.px - 17, c.py + 23);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.moveTo(c.px, c.py - 10);
  ctx.lineTo(c.px + 11, c.py + 21);
  ctx.lineTo(c.px - 11, c.py + 21);
  ctx.closePath();
  ctx.fill();
  head(ctx, c, u);
}

function head(ctx, c, u) {
  ctx.fillStyle = u.side === 'hero' ? '#f0c8a0' : '#c9a189';
  ctx.beginPath();
  ctx.arc(c.px, c.py - 16, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a20';
  const look = u.facing * 2.4;
  ctx.beginPath();
  ctx.arc(c.px - 3 + look, c.py - 16, 1.5, 0, Math.PI * 2);
  ctx.arc(c.px + 3 + look, c.py - 16, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function helm(ctx, c, u, plume) {
  ctx.fillStyle = '#d9dee8';
  ctx.beginPath();
  ctx.arc(c.px, c.py - 18, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(c.px - 10, c.py - 18, 20, 4);
  if (plume) {
    ctx.fillStyle = '#e8483c';
    ctx.beginPath();
    ctx.moveTo(c.px - 2, c.py - 28);
    ctx.quadraticCurveTo(c.px - u.facing * 16, c.py - 30, c.px - u.facing * 15, c.py - 18);
    ctx.quadraticCurveTo(c.px - u.facing * 6, c.py - 24, c.px + 3, c.py - 26);
    ctx.closePath();
    ctx.fill();
  }
}

function hood(ctx, c, u) {
  const cls = CLASSES[u.cls];
  ctx.fillStyle = cls.dark;
  ctx.beginPath();
  ctx.moveTo(c.px, c.py - 30);
  ctx.quadraticCurveTo(c.px + 13, c.py - 22, c.px + 11, c.py - 8);
  ctx.lineTo(c.px - 11, c.py - 8);
  ctx.quadraticCurveTo(c.px - 13, c.py - 22, c.px, c.py - 30);
  ctx.fill();
  head(ctx, c, u);
}

function pointedHat(ctx, c, u) {
  const cls = CLASSES[u.cls];
  ctx.fillStyle = cls.dark;
  ctx.beginPath();
  ctx.moveTo(c.px - 13, c.py - 20);
  ctx.lineTo(c.px + 13, c.py - 20);
  ctx.lineTo(c.px + u.facing * 4, c.py - 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cls.color;
  ctx.fillRect(c.px - 14, c.py - 22, 28, 4.5);
}

function halo(ctx, c) {
  ctx.strokeStyle = '#ffe98a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(c.px, c.py - 30, 10, 3.6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function horns(ctx, c, u) {
  ctx.strokeStyle = '#e8dcc4';
  ctx.lineWidth = 4.5;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(c.px + s * 7, c.py - 22);
    ctx.quadraticCurveTo(c.px + s * 19, c.py - 26, c.px + s * 18, c.py - 36);
    ctx.stroke();
  }
  void u;
}

function crown(ctx, c, u) {
  ctx.fillStyle = '#ffb347';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(c.px + i * 9 - 4, c.py - 24);
    ctx.lineTo(c.px + i * 9, c.py - 40 - (i === 0 ? 5 : 0));
    ctx.lineTo(c.px + i * 9 + 4, c.py - 24);
    ctx.closePath();
    ctx.fill();
  }
  void u;
}

function shield(ctx, c, u) {
  const sx = c.px - u.facing * 15;
  ctx.fillStyle = '#b8c2d4';
  ctx.beginPath();
  ctx.moveTo(sx - 8, c.py - 10);
  ctx.lineTo(sx + 8, c.py - 10);
  ctx.lineTo(sx + 8, c.py + 8);
  ctx.quadraticCurveTo(sx, c.py + 18, sx - 8, c.py + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  ctx.arc(sx, c.py, 4, 0, Math.PI * 2);
  ctx.fill();
}

function sword(ctx, c, u) {
  const hx = c.px + u.facing * 15;
  ctx.strokeStyle = '#e8edf5';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hx, c.py + 4);
  ctx.lineTo(hx + u.facing * 9, c.py - 16);
  ctx.stroke();
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - u.facing * 3, c.py + 1);
  ctx.lineTo(hx + u.facing * 4, c.py + 6);
  ctx.stroke();
}

function bow(ctx, c, u) {
  const bx = c.px + u.facing * 15;
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(bx, c.py - 4, 16, -Math.PI * 0.62, Math.PI * 0.62, u.facing < 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  const topX = bx + Math.cos(-Math.PI * 0.62) * 16 * u.facing;
  const botX = bx + Math.cos(Math.PI * 0.62) * 16 * u.facing;
  ctx.beginPath();
  ctx.moveTo(topX, c.py - 4 - 14);
  ctx.lineTo(botX, c.py - 4 + 14);
  ctx.stroke();
}

function staff(ctx, c, u, orbColor) {
  const sx = c.px + u.facing * 16;
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(sx, c.py + 20);
  ctx.lineTo(sx, c.py - 22);
  ctx.stroke();
  ctx.fillStyle = orbColor;
  ctx.beginPath();
  ctx.arc(sx, c.py - 27, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(sx - 2, c.py - 29, 2, 0, Math.PI * 2);
  ctx.fill();
}

function daggers(ctx, c, u) {
  ctx.strokeStyle = '#dfe6f2';
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(c.px + s * 13, c.py + 8);
    ctx.lineTo(c.px + s * 19 + u.facing * 2, c.py - 4);
    ctx.stroke();
  }
}

function club(ctx, c, u) {
  const hx = c.px + u.facing * 18;
  ctx.strokeStyle = '#5d4026';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hx, c.py + 10);
  ctx.lineTo(hx + u.facing * 6, c.py - 18);
  ctx.stroke();
  ctx.fillStyle = '#7a5a38';
  ctx.beginPath();
  ctx.arc(hx + u.facing * 7, c.py - 20, 7, 0, Math.PI * 2);
  ctx.fill();
}

function sac(ctx, c, u) {
  ctx.fillStyle = '#ff8a5c';
  ctx.beginPath();
  ctx.arc(c.px - u.facing * 13, c.py + 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffc46b';
  ctx.beginPath();
  ctx.arc(c.px - u.facing * 15, c.py - 1, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawUnit(ctx, view, unit) {
  const { time, selected } = view;
  const bob = unit.hp > 0 ? Math.sin(time * 2.4 + unit.x * 1.3 + unit.y) * 1.6 : 0;
  const c = tileCenter(unit.drawX, unit.drawY);
  c.py += bob;
  const spent = unit.side === view.state.phase && unit.acted;
  ctx.save();
  if (unit.hp <= 0) ctx.globalAlpha = Math.max(0, unit.deathFade ?? 0);
  else if (spent) ctx.globalAlpha = 0.55;
  // Ground shadow + side ring: blue heroes, red foes, gold when selected.
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(c.px, c.py + 24, 19, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const ringColor = selected && selected.id === unit.id
    ? '#ffd94d'
    : unit.side === 'hero' ? '#4da3ff' : '#ff5a4d';
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = selected && selected.id === unit.id ? 4 : 3;
  ctx.beginPath();
  ctx.ellipse(c.px, c.py + 23, 21, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (unit.flash > 0) {
    ctx.fillStyle = 'rgba(255,80,60,' + unit.flash * 0.5 + ')';
    ctx.beginPath();
    ctx.arc(c.px, c.py, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  (PAINTERS[unit.cls] || PAINTERS.brute)(ctx, unit, c);
  ctx.restore();
  if (unit.hp > 0) drawUnitBars(ctx, unit, c);
}

function drawUnitBars(ctx, unit, c) {
  const w = 46;
  const x = c.px - w / 2;
  const y = c.py + 30;
  ctx.fillStyle = 'rgba(8,6,12,0.82)';
  ctx.fillRect(x - 1, y - 1, w + 2, 9);
  const frac = unit.hp / unit.maxHp;
  ctx.fillStyle = frac > 0.55 ? '#62d96b' : frac > 0.28 ? '#ffb347' : '#ff5a4d';
  ctx.fillRect(x, y, w * frac, 7);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, c.px, y + 7.5);
  // Status pips above the head.
  const pips = [];
  if (unit.poison > 0) pips.push(['PSN', '#9fe870']);
  if (unit.burn > 0) pips.push(['BRN', '#ff9a3c']);
  if (unit.hexed > 0) pips.push(['HEX', '#c9a7ff']);
  if (unit.stunned) pips.push(['STN', '#ffd94d']);
  pips.forEach(([label, color], i) => {
    const px = c.px + (i - (pips.length - 1) / 2) * 30;
    ctx.fillStyle = 'rgba(8,6,12,0.85)';
    ctx.fillRect(px - 14, c.py - 52, 28, 13);
    ctx.fillStyle = color;
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText(label, px, c.py - 42);
  });
  ctx.textAlign = 'left';
}

export function drawEffects(ctx, view) {
  for (const fx of view.effects) {
    if (fx.kind === 'projectile') {
      const t = fx.t;
      const x = fx.x0 + (fx.x1 - fx.x0) * t;
      const y = fx.y0 + (fx.y1 - fx.y0) * t - Math.sin(t * Math.PI) * fx.arc;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x - fx.vx * 14, y - fx.vy * 14);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'burst') {
      for (const p of fx.particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - fx.t);
        ctx.beginPath();
        ctx.arc(p.x + p.vx * fx.t * 60, p.y + p.vy * fx.t * 60 + fx.t * fx.t * 46, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'ring') {
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = Math.max(0, 1 - fx.t);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, 10 + fx.t * fx.radius, (10 + fx.t * fx.radius) * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'slash') {
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = Math.max(0, 1 - fx.t);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 24, fx.from + fx.t * 2.2, fx.from + fx.t * 2.2 + 1.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Floating combat text.
  ctx.textAlign = 'center';
  for (const floater of view.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - floater.t * 0.85);
    ctx.font = '900 ' + (floater.big ? 30 : 21) + 'px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,6,14,0.9)';
    ctx.strokeText(floater.text, floater.x, floater.y - floater.t * 44);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, floater.y - floater.t * 44);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
