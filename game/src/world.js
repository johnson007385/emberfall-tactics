// Emberfall Tactics — battle rules. Pure state transitions with no DOM,
// no canvas and no clock: main.js animates what these functions decide,
// and the headless simulation drives the exact same code AI-vs-AI.

import { BOARD, CLASSES, ABILITIES, HEROES, MAPS, TERRAIN } from './config.js';
import { makeRng } from './random.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(state, x, y) {
  return TERRAIN[state.rows[y][x]] || TERRAIN['.'];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function living(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

function makeUnit(spec, side, at) {
  const cls = CLASSES[spec.cls];
  return {
    id: spec.id || spec.name.toLowerCase().replace(/[^a-z]+/g, '-'),
    name: spec.name,
    epithet: spec.epithet || cls.title,
    cls: spec.cls,
    side,
    x: at[0],
    y: at[1],
    hp: cls.hp,
    maxHp: cls.hp,
    moved: false,
    acted: false,
    cooldown: 0,
    poison: 0,
    burn: 0,
    hexed: 0,
    stunned: false,
    facing: side === 'hero' ? 1 : -1,
    flash: 0,
    drawX: at[0],
    drawY: at[1],
  };
}

export function createBattle(mapIndex, seed, carriedHp) {
  const map = MAPS[mapIndex];
  const state = {
    mapIndex,
    map,
    rows: map.rows,
    units: [],
    phase: 'hero',
    round: 1,
    rng: makeRng(seed + mapIndex * 7919),
    log: [],
    over: null,
    score: 0,
  };
  HEROES.forEach((hero, i) => {
    const unit = makeUnit(hero, 'hero', map.heroStarts[i]);
    if (carriedHp && carriedHp[hero.id]) {
      unit.hp = Math.min(unit.maxHp, Math.max(1, carriedHp[hero.id]));
    }
    state.units.push(unit);
  });
  for (const foe of map.foes) state.units.push(makeUnit(foe, 'foe', foe.at));
  pushLog(state, map.name + ' — ' + map.objective + '.');
  return state;
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// Dijkstra over terrain costs. Occupied tiles block passage for everyone
// except the mover's own start tile; the returned map holds the cheapest
// cost and the parent tile for path reconstruction.
export function reachableTiles(state, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, from: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).moveCost;
      if (!Number.isFinite(step)) continue;
      const blocker = unitAt(state, nx, ny);
      if (blocker && blocker.id !== unit.id) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x: nx, y: ny, cost, from: key(cur.x, cur.y) });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.from ? reach.get(node.from) : null;
  }
  return path;
}

// Tiles a unit could attack from a given tile (its own tile by default).
export function attackTilesFrom(unit, fromX, fromY) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d >= lo && d <= hi) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canHitFrom(unit, fromX, fromY, target) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const d = Math.abs(target.x - fromX) + Math.abs(target.y - fromY);
  return d >= lo && d <= hi;
}

// Flanking: a melee attacker with a living ally on the tile directly
// beyond the defender earns a large crit bonus — positioning pays.
export function isFlanking(state, attacker, defender) {
  if (manhattan(attacker, defender) !== 1) return false;
  const beyondX = defender.x + (defender.x - attacker.x);
  const beyondY = defender.y + (defender.y - attacker.y);
  const ally = unitAt(state, beyondX, beyondY);
  return Boolean(ally && ally.side === attacker.side && ally.id !== attacker.id);
}

export function effectiveAtk(unit) {
  return Math.max(1, CLASSES[unit.cls].atk - (unit.hexed > 0 ? 4 : 0));
}

// The full preview the HUD shows before the player commits: hit chance
// with every modifier named, damage band, crit chance, and whether the
// defender can counter from where it stands.
export function attackPreview(state, attacker, defender, scale = 1) {
  const atkCls = CLASSES[attacker.cls];
  const defCls = CLASSES[defender.cls];
  const atkGround = terrainAt(state, attacker.x, attacker.y);
  const defGround = terrainAt(state, defender.x, defender.y);
  const dist = manhattan(attacker, defender);
  const reasons = [];
  let hit = 92;
  if (defGround.cover) {
    hit -= defGround.cover;
    reasons.push(terrainAt(state, defender.x, defender.y).name + ' cover -' + defGround.cover);
  }
  if (atkGround.height) {
    hit += 10;
    reasons.push('high ground +10');
  }
  if (dist >= 4) {
    hit -= 8;
    reasons.push('long shot -8');
  }
  if (attacker.hexed > 0) reasons.push('hexed: -4 attack');
  hit = Math.max(30, Math.min(100, hit));
  const flank = isFlanking(state, attacker, defender);
  const crit = atkCls.crit + (flank ? 30 : 0);
  if (flank) reasons.push('flanking: +30 crit');
  const base = Math.max(
    1,
    Math.round((effectiveAtk(attacker) + atkGround.height * 2 - defCls.def - defGround.guard) * scale),
  );
  const counter = canHitFrom(defender, defender.x, defender.y, attacker) && !defender.stunned;
  return {
    hit,
    crit,
    dmgLo: Math.max(1, base - 1),
    dmgHi: base + 1,
    counter,
    flank,
    reasons,
  };
}

function rollDamage(state, attacker, defender, scale) {
  const preview = attackPreview(state, attacker, defender, scale);
  if (!state.rng.chance(preview.hit)) {
    return { hit: false, damage: 0, crit: false, preview };
  }
  const crit = state.rng.chance(preview.crit);
  let damage = state.rng.int(preview.dmgLo, preview.dmgHi);
  if (crit) damage = Math.round(damage * 1.6);
  return { hit: true, damage, crit, preview };
}

function applyDamage(state, target, damage, events, sourceName) {
  target.hp = Math.max(0, target.hp - damage);
  target.flash = 1;
  if (target.hp === 0) {
    pushLog(state, target.name + ' falls to ' + sourceName + '!');
    events.push({ type: 'death', unit: target });
    if (target.side === 'foe') state.score += 100;
  }
  checkEnd(state);
}

export function checkEnd(state) {
  if (state.over) return state.over;
  if (living(state, 'foe').length === 0) state.over = 'won';
  else if (living(state, 'hero').length === 0) state.over = 'lost';
  return state.over;
}

// One basic attack plus the defender's counter if it survives and can
// reach. Returns animation events for main.js; the state is already final.
export function resolveAttack(state, attacker, defender) {
  const events = [];
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  const roll = rollDamage(state, attacker, defender, 1);
  events.push({
    type: 'strike', from: attacker, to: defender,
    hit: roll.hit, damage: roll.damage, crit: roll.crit,
    ranged: manhattan(attacker, defender) > 1,
    missReason: roll.hit ? '' : missReason(state, defender, roll.preview),
  });
  if (roll.hit) {
    pushLog(state, attacker.name + ' hits ' + defender.name + ' for ' + roll.damage + (roll.crit ? ' (crit!)' : '') + '.');
    applyDamage(state, defender, roll.damage, events, attacker.name);
  } else {
    pushLog(state, attacker.name + ' misses ' + defender.name + ' — ' + events[0].missReason + '.');
  }
  if (!state.over && defender.hp > 0 && roll.preview.counter) {
    const back = rollDamage(state, defender, attacker, 0.7);
    events.push({
      type: 'strike', from: defender, to: attacker, counter: true,
      hit: back.hit, damage: back.damage, crit: back.crit,
      ranged: manhattan(attacker, defender) > 1,
      missReason: back.hit ? '' : missReason(state, attacker, back.preview),
    });
    if (back.hit) {
      pushLog(state, defender.name + ' counters ' + attacker.name + ' for ' + back.damage + '.');
      applyDamage(state, attacker, back.damage, events, defender.name);
    } else {
      pushLog(state, defender.name + "'s counter misses — " + events[events.length - 1].missReason + '.');
    }
  }
  attacker.acted = true;
  return events;
}

export function missReason(state, defender, preview) {
  const ground = terrainAt(state, defender.x, defender.y);
  if (ground.cover >= 20) return ground.name.toLowerCase() + ' cover turned the blow';
  if (preview.hit < 75) return 'a hard shot at that range';
  return 'the defender slipped aside';
}

// Area abilities share one shape: pick a centre tile, everyone of the
// opposing side in the blast takes a scaled roll with no counter.
function blast(state, caster, cx, cy, radius, scale, status) {
  const events = [{ type: 'blast', x: cx, y: cy, radius, kind: status }];
  for (const target of living(state)) {
    if (target.side === caster.side) continue;
    if (Math.abs(target.x - cx) + Math.abs(target.y - cy) > radius) continue;
    const roll = rollDamage(state, caster, target, scale);
    events.push({
      type: 'strike', from: caster, to: target, hit: roll.hit,
      damage: roll.damage, crit: roll.crit, ranged: true,
      missReason: roll.hit ? '' : missReason(state, target, roll.preview),
    });
    if (roll.hit) {
      if (status === 'burn') target.burn = 2;
      pushLog(state, caster.name + "'s blast hits " + target.name + ' for ' + roll.damage + '.');
      applyDamage(state, target, roll.damage, events, caster.name);
    } else {
      pushLog(state, target.name + ' ducks the blast — ' + events[events.length - 1].missReason + '.');
    }
    if (state.over) break;
  }
  return events;
}

// Resolve a class ability. target is a unit for single-target abilities
// or {x, y} for tile abilities. Sets acted + cooldown.
export function resolveAbility(state, caster, target) {
  const abilityId = CLASSES[caster.cls].ability;
  const ability = ABILITIES[abilityId];
  const events = [];
  caster.acted = true;
  caster.cooldown = ability.cooldown;
  if (abilityId === 'mend') {
    const healed = Math.min(14, target.maxHp - target.hp);
    target.hp += healed;
    target.poison = 0;
    target.burn = 0;
    target.hexed = 0;
    pushLog(state, caster.name + ' mends ' + target.name + ' for ' + healed + ' and cleanses them.');
    events.push({ type: 'heal', from: caster, to: target, amount: healed });
  } else if (abilityId === 'hex') {
    target.hexed = 2;
    pushLog(state, caster.name + ' hexes ' + target.name + ': -4 attack for 2 phases.');
    events.push({ type: 'hex', from: caster, to: target });
  } else if (abilityId === 'shieldBash' || abilityId === 'venom') {
    const scale = abilityId === 'shieldBash' ? 0.6 : 0.8;
    const roll = rollDamage(state, caster, target, scale);
    events.push({
      type: 'strike', from: caster, to: target, hit: roll.hit,
      damage: roll.damage, crit: roll.crit, ranged: false,
      missReason: roll.hit ? '' : missReason(state, target, roll.preview),
    });
    if (roll.hit) {
      if (abilityId === 'venom') {
        target.poison = 2;
        pushLog(state, caster.name + ' poisons ' + target.name + ' (' + roll.damage + ' now, 4 a phase).');
      } else {
        target.stunned = true;
        const dx = Math.sign(target.x - caster.x);
        const dy = Math.sign(target.y - caster.y);
        const nx = target.x + dx;
        const ny = target.y + dy;
        if (inBoard(nx, ny) && !unitAt(state, nx, ny) &&
            Number.isFinite(terrainAt(state, nx, ny).moveCost)) {
          target.x = nx;
          target.y = ny;
        }
        pushLog(state, caster.name + ' shield-bashes ' + target.name + ' — stunned and shoved!');
      }
      applyDamage(state, target, roll.damage, events, caster.name);
    } else {
      pushLog(state, caster.name + "'s " + ability.name + ' misses — ' + events[0].missReason + '.');
    }
  } else if (abilityId === 'volley') {
    events.push(...blast(state, caster, target.x, target.y, 1, 0.7, 'volley'));
  } else if (abilityId === 'fireball') {
    events.push(...blast(state, caster, target.x, target.y, 1, 0.85, 'burn'));
  } else if (abilityId === 'slam') {
    events.push(...blast(state, caster, caster.x, caster.y, 1, 0.8, 'slam'));
  }
  checkEnd(state);
  return events;
}

// Phase bookkeeping: status ticks, vent burns, cooldowns, fresh flags.
// Returns events (floating damage numbers) for the animation layer.
export function beginPhase(state, side) {
  state.phase = side;
  const events = [];
  for (const unit of living(state, side)) {
    unit.moved = false;
    unit.acted = false;
    if (unit.cooldown > 0) unit.cooldown -= 1;
    if (unit.stunned) {
      unit.moved = true;
      unit.acted = true;
      unit.stunned = false;
      pushLog(state, unit.name + ' is stunned and loses the phase.');
      events.push({ type: 'status', unit, text: 'STUNNED', color: '#ffd94d' });
    }
    if (unit.poison > 0) {
      unit.poison -= 1;
      pushLog(state, 'Poison bites ' + unit.name + ' for 4.');
      events.push({ type: 'status', unit, text: '-4 POISON', color: '#9fe870' });
      applyDamage(state, unit, 4, events, 'poison');
    }
    if (unit.hp > 0 && unit.burn > 0) {
      unit.burn -= 1;
      pushLog(state, 'Burning wounds sear ' + unit.name + ' for 3.');
      events.push({ type: 'status', unit, text: '-3 BURN', color: '#ff9a3c' });
      applyDamage(state, unit, 3, events, 'burning');
    }
    if (unit.hexed > 0) unit.hexed -= 1;
    const ground = terrainAt(state, unit.x, unit.y);
    if (unit.hp > 0 && ground.hazard > 0) {
      pushLog(state, 'The ember vent scorches ' + unit.name + ' for ' + ground.hazard + '.');
      events.push({ type: 'status', unit, text: '-' + ground.hazard + ' VENT', color: '#ff6a3c' });
      applyDamage(state, unit, ground.hazard, events, 'the ember vent');
    }
    if (state.over) break;
  }
  if (side === 'hero' && !state.over) {
    pushLog(state, '— Round ' + state.round + ': your move. —');
  }
  return events;
}

export function endHeroPhase(state) {
  state.round += 0; // round advances when the foe phase finishes
  return beginPhase(state, 'foe');
}

export function endFoePhase(state) {
  state.round += 1;
  return beginPhase(state, 'hero');
}

export function carriedHp(state) {
  const out = {};
  for (const hero of living(state, 'hero')) {
    out[hero.id] = Math.min(hero.maxHp, hero.hp + 10); // camp rest between maps
  }
  return out;
}
