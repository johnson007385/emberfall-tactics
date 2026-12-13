// Emberfall Tactics — static data: board geometry, terrain, unit classes,
// abilities and the three campaign maps. Everything the rules need that
// never changes during a battle lives here, so world.js stays pure logic.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { cols: 12, rows: 9, tile: 62, x: 28, y: 92 };
export const PANEL = { x: 800, y: 92, width: 452, height: 558 };

// Terrain kinds. moveCost Infinity means impassable on foot; ranged units
// can still shoot over water. cover lowers the attacker's hit chance,
// guard lowers incoming damage, height raises the attacker's hit chance
// and damage, hazard burns whoever ends a phase standing on it.
export const TERRAIN = {
  '.': { name: 'Ashen Plain', moveCost: 1, cover: 0, guard: 0, height: 0, hazard: 0 },
  F: { name: 'Thornwood', moveCost: 2, cover: 20, guard: 1, height: 0, hazard: 0 },
  H: { name: 'Cinder Hill', moveCost: 2, cover: 0, guard: 0, height: 1, hazard: 0 },
  R: { name: 'Old Ruins', moveCost: 2, cover: 25, guard: 2, height: 0, hazard: 0 },
  W: { name: 'Blackwater', moveCost: Infinity, cover: 0, guard: 0, height: 0, hazard: 0 },
  B: { name: 'Stone Bridge', moveCost: 1, cover: 0, guard: 0, height: 0, hazard: 0 },
  E: { name: 'Ember Vent', moveCost: 1, cover: 0, guard: 0, height: 0, hazard: 3 },
  S: { name: 'Banner Stone', moveCost: 1, cover: 10, guard: 1, height: 1, hazard: 0 },
};

// Unit classes. range is [min, max] in Manhattan tiles. ability names the
// special action each class carries; cooldown is in that unit's phases.
export const CLASSES = {
  knight: {
    title: 'Knight', glyph: 'K', hp: 34, move: 4, atk: 11, def: 4, range: [1, 1],
    crit: 5, ability: 'shieldBash', color: '#e8b64c', dark: '#8a5a1d',
    blurb: 'Armoured front line. Shield Bash stuns and shoves.',
  },
  archer: {
    title: 'Archer', glyph: 'A', hp: 22, move: 5, atk: 9, def: 1, range: [2, 4],
    crit: 15, ability: 'volley', color: '#7ec850', dark: '#3d6b24',
    blurb: 'Long bow, dead zone up close. Volley rains on a 3x3 patch.',
  },
  mage: {
    title: 'Pyromancer', glyph: 'M', hp: 20, move: 4, atk: 12, def: 0, range: [1, 3],
    crit: 10, ability: 'fireball', color: '#ff7a3c', dark: '#9c3a12',
    blurb: 'Fragile artillery. Fireball splashes and sets foes burning.',
  },
  cleric: {
    title: 'Cleric', glyph: 'C', hp: 24, move: 4, atk: 7, def: 2, range: [1, 2],
    crit: 5, ability: 'mend', color: '#f2e6c9', dark: '#9a8a5a',
    blurb: 'Keeps the banner standing. Mend heals and cleanses.',
  },
  rogue: {
    title: 'Rogue', glyph: 'R', hp: 24, move: 6, atk: 10, def: 1, range: [1, 1],
    crit: 25, ability: 'venom', color: '#b07fe8', dark: '#5d3a8a',
    blurb: 'Fast flanker. Venom Edge poisons; flanking crits harder.',
  },
  brute: {
    title: 'Ash Brute', glyph: 'B', hp: 38, move: 4, atk: 12, def: 3, range: [1, 1],
    crit: 5, ability: 'slam', color: '#c94f4f', dark: '#6e2424',
    blurb: 'A wall of cinder muscle that charges the nearest hero.',
  },
  skirmisher: {
    title: 'Skirmisher', glyph: 'S', hp: 22, move: 6, atk: 8, def: 1, range: [1, 1],
    crit: 20, ability: 'venom', color: '#d97b4f', dark: '#7a3d1e',
    blurb: 'Darts in, cuts the weakest, darts out of reach.',
  },
  spitter: {
    title: 'Ember Spitter', glyph: 'P', hp: 20, move: 4, atk: 9, def: 0, range: [2, 3],
    crit: 10, ability: 'fireball', color: '#e85d75', dark: '#7d2436',
    blurb: 'Lobs burning slag from behind its bigger cousins.',
  },
  hexer: {
    title: 'Hexer', glyph: 'X', hp: 20, move: 4, atk: 8, def: 1, range: [1, 3],
    crit: 5, ability: 'hex', color: '#8a5fd6', dark: '#452a73',
    blurb: 'Curses heroes so their next blows land soft.',
  },
  warden: {
    title: 'Ember Warden', glyph: 'W', hp: 46, move: 3, atk: 12, def: 4, range: [1, 1],
    crit: 10, ability: 'slam', color: '#ff4d2e', dark: '#7a1c0d',
    blurb: 'The throne guardian. Its slam shakes a whole formation.',
  },
};

export const ABILITIES = {
  shieldBash: {
    name: 'Shield Bash', cooldown: 3, range: [1, 1], target: 'enemy',
    text: 'Hit for 60% damage, stun 1 phase and shove 1 tile.',
  },
  volley: {
    name: 'Arrow Volley', cooldown: 3, range: [2, 4], target: 'tile',
    text: 'Rain arrows on a 3x3 patch for 70% damage, no counter.',
  },
  fireball: {
    name: 'Fireball', cooldown: 3, range: [1, 3], target: 'tile',
    text: 'Blast a tile and its neighbours; survivors burn 2 phases.',
  },
  mend: {
    name: 'Mend', cooldown: 2, range: [0, 3], target: 'ally',
    text: 'Heal an ally for 14 and cleanse poison, burn and hex.',
  },
  venom: {
    name: 'Venom Edge', cooldown: 3, range: [1, 1], target: 'enemy',
    text: 'Strike and poison: 4 damage at each phase start, 2 phases.',
  },
  hex: {
    name: 'Withering Hex', cooldown: 3, range: [1, 3], target: 'enemy',
    text: 'Curse a foe: -4 attack for 2 phases.',
  },
  slam: {
    name: 'Cinder Slam', cooldown: 3, range: [1, 1], target: 'tile',
    text: 'Slam the ground: every adjacent foe takes 80% damage.',
  },
};

// The hero roster is the same five named banner-bearers every map; only
// their starting tiles change. Names and epithets are original to Emberfall.
export const HEROES = [
  { id: 'bram', name: 'Bram', epithet: 'the Bulwark', cls: 'knight' },
  { id: 'sylvi', name: 'Sylvi', epithet: 'Thornshot', cls: 'archer' },
  { id: 'odric', name: 'Odric', epithet: 'Cinderhand', cls: 'mage' },
  { id: 'mira', name: 'Mira', epithet: 'Dawnmender', cls: 'cleric' },
  { id: 'vex', name: 'Vex', epithet: 'Quietknife', cls: 'rogue' },
];

// Three hand-built maps. Rows are strings of terrain glyphs, 12 wide.
// heroStarts / foes place units by [col, row].
export const MAPS = [
  {
    name: 'The Ashen Ford',
    intro: 'Raiders hold the only bridge over the Blackwater. Break them, and the vale is yours to cross.',
    objective: 'Defeat every raider',
    rows: [
      '....FF....H.',
      '.F......F...',
      '....WW....R.',
      '..H.WW..F...',
      '....BB......',
      '.F..WW...F..',
      '....WW..H...',
      '..R.WW......',
      '....FF...F..',
    ],
    heroStarts: [[0, 3], [0, 5], [1, 4], [0, 4], [1, 6]],
    foes: [
      { cls: 'brute', name: 'Ghor', at: [7, 4] },
      { cls: 'skirmisher', name: 'Pell', at: [8, 3] },
      { cls: 'spitter', name: 'Sszra', at: [9, 5] },
      { cls: 'skirmisher', name: 'Tamm', at: [8, 6] },
      { cls: 'brute', name: 'Ursa', at: [10, 4] },
    ],
  },
  {
    name: 'Thornwood Ruins',
    intro: 'A hexer has nested in the old watch-ruins. The thornwood hides her knives — use it right back.',
    objective: 'Defeat the hexer and her knives',
    rows: [
      'FF..R...FF..',
      'F...FF....H.',
      '..H....R..F.',
      '.F..EE....F.',
      '....E..S....',
      '.R....EE..F.',
      '..F..H....R.',
      '.H....FF....',
      'FF..R...FF..',
    ],
    heroStarts: [[0, 4], [0, 2], [1, 5], [0, 6], [1, 3]],
    foes: [
      { cls: 'hexer', name: 'Morvain', at: [9, 4] },
      { cls: 'skirmisher', name: 'Ilsa', at: [7, 2] },
      { cls: 'skirmisher', name: 'Fen', at: [7, 6] },
      { cls: 'spitter', name: 'Karg', at: [10, 3] },
      { cls: 'brute', name: 'Drog', at: [8, 4] },
      { cls: 'spitter', name: 'Vess', at: [10, 6] },
    ],
  },
  {
    name: 'The Ember Throne',
    intro: 'The Warden waits where the vale burned. End it here, under the banner stone, or not at all.',
    objective: 'Destroy the Ember Warden and its guard',
    rows: [
      '.H...EE...H.',
      '....E..E....',
      '.R...SS...R.',
      '...F....F...',
      '.E....E....E',
      '...F....F...',
      '.R...EE...R.',
      '....E..E....',
      '.H...EE...H.',
    ],
    heroStarts: [[0, 4], [0, 2], [1, 5], [0, 6], [1, 3]],
    foes: [
      { cls: 'warden', name: 'The Warden', at: [10, 4] },
      { cls: 'brute', name: 'Hald', at: [8, 3] },
      { cls: 'skirmisher', name: 'Mogg', at: [8, 5] },
      { cls: 'hexer', name: 'Sibil', at: [11, 2] },
      { cls: 'spitter', name: 'Rusk', at: [11, 6] },
      { cls: 'skirmisher', name: 'Nix', at: [7, 4] },
    ],
  },
];

export const RULES_TEXT = [
  'Each phase, every hero may move once and act once, in any order.',
  'Blue tiles: where the selected hero can move. Red ring: attack range.',
  'Forest and ruins give cover (harder to hit) and guard (less damage).',
  'Hills raise hit chance and damage. Ember vents burn anyone ending',
  'a phase on them. Water blocks feet, not arrows.',
  'Flanking: a melee hit with an ally on the far side crits far more.',
  'Abilities cool down over phases. Undo (U) takes back a move made',
  'before acting. Defeat every foe to take the map; lose all heroes',
  'and the banner falls. Survive all three maps to win the campaign.',
];
