// Deterministic seeded RNG (mulberry32). A battle created from the same
// seed always rolls the same hits, so screenshots and simulations repeat
// exactly and no wall clock ever leaks into game state.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(lo, hi) {
      return lo + Math.floor(this.next() * (hi - lo + 1));
    },
    chance(percent) {
      return this.next() * 100 < percent;
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}

export function seedFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 20261213;
}
