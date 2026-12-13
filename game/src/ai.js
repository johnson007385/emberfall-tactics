// Emberfall Tactics — the foe brain (and, in simulation, the hero brain
// too). For one unit it scores every reachable tile against every action
// available from that tile and returns the best plan: where to stand and
// what to do there. Scoring values expected damage, kills, healing,
// cover, high ground, flanking, and not standing in an ember vent.

import { ABILITIES, CLASSES } from './config.js';
import {
  attackPreview, canHitFrom, isFlanking, living, manhattan,
  reachableTiles, terrainAt,
} from './world.js';

function expectedDamage(state, attacker, defender, scale = 1) {
  const preview = attackPreview(state, attacker, defender, scale);
  const mid = (preview.dmgLo + preview.dmgHi) / 2;
  const critBonus = 1 + (preview.crit / 100) * 0.6;
  let value = (preview.hit / 100) * mid * critBonus;
  if (mid >= defender.hp) value += 26; // finishing a unit is worth a lot
  else value += (mid / defender.maxHp) * 6; // focus the already-hurt
  if (preview.counter && defender.hp > mid) {
    const back = attackPreview(state, defender, attacker, 0.7);
    value -= ((back.hit / 100) * (back.dmgLo + back.dmgHi)) / 2 * 0.55;
  }
  return value;
}

function tileScore(state, unit, x, y) {
  const ground = terrainAt(state, x, y);
  let score = ground.cover * 0.07 + ground.guard * 1.1 + ground.height * 2.0;
  score -= ground.hazard * 3.2;
  // Prefer standing near allies (formations) but not stacked in a clump
  // that begs for a fireball.
  let neighbours = 0;
  for (const ally of living(state, unit.side)) {
    if (ally.id === unit.id) continue;
    const d = Math.abs(ally.x - x) + Math.abs(ally.y - y);
    if (d === 1) neighbours += 1;
    if (d <= 3) score += 0.35;
  }
  if (neighbours >= 3) score -= 2.5;
  // Ranged units keep their distance; melee units close it.
  const foes = living(state, unit.side === 'hero' ? 'foe' : 'hero');
  const nearest = Math.min(...foes.map((f) => Math.abs(f.x - x) + Math.abs(f.y - y)));
  const [, maxRange] = CLASSES[unit.cls].range;
  if (maxRange > 1) {
    // Ranged units hold their band: punished for standing in melee reach
    // and for drifting so far back they cannot shoot next phase either.
    score -= Math.max(0, 3 - nearest) * 2.4;
    score -= Math.max(0, nearest - maxRange) * 1.35;
  } else {
    // Melee units advance. This term must outweigh cover camping, or a
    // brute will happily sit in ruins forever while the battle stalls.
    score -= nearest * 1.55;
  }
  return score;
}

// Ability value from a hypothetical tile. The unit is temporarily placed
// there so previews (cover, height, flanking) read the real board.
function abilityPlans(state, unit, x, y) {
  if (unit.cooldown > 0) return [];
  const abilityId = CLASSES[unit.cls].ability;
  const ability = ABILITIES[abilityId];
  const plans = [];
  const foes = living(state, unit.side === 'hero' ? 'foe' : 'hero');
  const allies = living(state, unit.side);
  const inRange = (t) => {
    const d = Math.abs(t.x - x) + Math.abs(t.y - y);
    return d >= ability.range[0] && d <= ability.range[1];
  };
  if (abilityId === 'mend') {
    for (const ally of allies) {
      if (!inRange(ally)) continue;
      const missing = ally.maxHp - ally.hp;
      if (missing < 5 && !ally.poison && !ally.burn && !ally.hexed) continue;
      plans.push({
        kind: 'ability', target: ally,
        value: Math.min(14, missing) * 1.15 + (ally.hp <= 8 ? 18 : 0),
      });
    }
  } else if (abilityId === 'hex') {
    for (const foe of foes) {
      if (!inRange(foe) || foe.hexed > 0) continue;
      plans.push({ kind: 'ability', target: foe, value: 9 + CLASSES[foe.cls].atk * 0.5 });
    }
  } else if (abilityId === 'shieldBash' || abilityId === 'venom') {
    for (const foe of foes) {
      if (!inRange(foe)) continue;
      const scale = abilityId === 'shieldBash' ? 0.6 : 0.8;
      let value = expectedDamage(state, unit, foe, scale);
      value += abilityId === 'shieldBash' ? 11 : 8; // stun / poison rider
      plans.push({ kind: 'ability', target: foe, value });
    }
  } else if (abilityId === 'volley' || abilityId === 'fireball') {
    const scale = abilityId === 'volley' ? 0.7 : 0.85;
    for (const foe of foes) {
      if (!inRange(foe)) continue;
      let value = 0;
      let caught = 0;
      for (const other of foes) {
        if (manhattan(other, foe) <= 1) {
          value += expectedDamage(state, unit, other, scale);
          caught += 1;
        }
      }
      if (abilityId === 'fireball') value += caught * 3; // burn rider
      plans.push({ kind: 'ability', target: { x: foe.x, y: foe.y }, value });
    }
  } else if (abilityId === 'slam') {
    let value = 0;
    let caught = 0;
    for (const foe of foes) {
      if (Math.abs(foe.x - x) + Math.abs(foe.y - y) <= 1) {
        value += expectedDamage(state, unit, foe, 0.8);
        caught += 1;
      }
    }
    if (caught >= 2) plans.push({ kind: 'ability', target: { x, y }, value: value + 4 });
  }
  return plans;
}

// Plan one unit's whole activation. Returns { moveTo, action } where
// action is { kind: 'attack'|'ability'|'wait', target, value }.
export function planActivation(state, unit) {
  const foes = living(state, unit.side === 'hero' ? 'foe' : 'hero');
  if (!foes.length || unit.acted) return { moveTo: null, action: { kind: 'wait', value: 0 } };
  const reach = unit.moved
    ? new Map([[unit.x + ',' + unit.y, { x: unit.x, y: unit.y, cost: 0 }]])
    : reachableTiles(state, unit);
  const homeX = unit.x;
  const homeY = unit.y;
  let best = null;
  for (const tile of reach.values()) {
    unit.x = tile.x;
    unit.y = tile.y;
    const ground = tileScore(state, unit, tile.x, tile.y);
    const candidates = [{ kind: 'wait', value: 0 }];
    for (const foe of foes) {
      if (canHitFrom(unit, tile.x, tile.y, foe)) {
        let value = expectedDamage(state, unit, foe, 1);
        if (isFlanking(state, unit, foe)) value += 4;
        candidates.push({ kind: 'attack', target: foe, value });
      }
    }
    candidates.push(...abilityPlans(state, unit, tile.x, tile.y));
    for (const action of candidates) {
      // Ground is a tiebreaker, not a reason to skip a fight: it is
      // scaled down, and any real action earns a commitment bonus so a
      // unit in good cover still steps out and swings.
      const commitment = action.kind === 'wait' ? 0 : 1.6;
      const total = action.value + commitment + ground * 0.55 - tile.cost * 0.08;
      if (!best || total > best.total) {
        best = { moveTo: { x: tile.x, y: tile.y }, action, total };
      }
    }
  }
  unit.x = homeX;
  unit.y = homeY;
  if (best.moveTo.x === homeX && best.moveTo.y === homeY) best.moveTo = null;
  return best;
}

// Order a side's activations: healers and hexers first (their value
// decays), then ranged, then melee — roughly how a human would play it.
export function activationOrder(state, side) {
  const rank = { cleric: 0, hexer: 1, mage: 2, spitter: 2, archer: 3, rogue: 4, skirmisher: 4, knight: 5, brute: 5, warden: 6 };
  return living(state, side)
    .filter((u) => !u.acted)
    .sort((a, b) => (rank[a.cls] - rank[b.cls]) || a.id.localeCompare(b.id));
}
