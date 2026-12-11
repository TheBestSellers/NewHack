// =============================================================
// data.js — loads the fun file (monsters, items, shops) and holds other game facts.
// Want to add a monster or an item? Edit src/fun.json (or use editor.html)!
// =============================================================
window.NH = window.NH || {};

// =============================================================
// THE FUN FILE lives in src/fun.json: every monster, item, shop price
// and shop. Change it with the Fun File Editor (editor.html) or by hand.
// build.py tucks it into the game as NH_FUN_BUILTIN. If you saved changes
// in the editor ("Play with my changes"), the game uses those instead.
//
// Monster fields:
//   freq  = how common it is (0 = never appears randomly)
//   floors = optional: how common it is on floors 1-5, 6-10, 11-15, 16-20, 21-25, like [6, 3, 1, 0, 0].
//            When it's there, it decides where the monster appears instead of freq + lvl.
//   lvl   = how tough it is (also decides which floors it shows up on)
//   spd   = speed (12 = same as you, 24 = twice as fast)
//   ac    = armor class (lower is harder to hit, like the original game)
//   hp    = hit points, as dice like "2d8"
//   atk   = attacks, like "bites 1d6, stings 1d4 poison". Words after the dice are special effects:
//           poison fire cold shock stick sleepy hallu teleport blind paralyze drain lycan:wolf rust disenchant brain spell steal stealGold stone
//   color = its color, shape = which 3D model builder to use (see render.js)
//   pattern = which bullet pattern it uses in the dodge minigame.
//             One attack can have its own: "bites 1d6 pattern:swarm, breathes 2d6 fire pattern:sweep"
//   xp    = experience for beating it (leave it out and it's worked out from lvl)
//   loot  = what it drops when killed: [{ "item": "axe", "chance": 40 }, { "item": "gold", "chance": 50, "qty": "2d20" }]
//           item can be an item id, "gold", "random" or "random:potion". qty can be 3, "1-4" or dice. (see NH.dropLoot in powers.js)
//   vanishAfter = a power: turns after you first see it before it vanishes for good
//   vanishGold  = when it vanishes, it leaves this % of its gold, times how much you hurt it (0-100%)
//   goldByDepth = its gold drops are multiplied by the dungeon level (floor 5 = 5x gold)
// Item fields:
//   cls = item class. Potions, scrolls, rings and wands get a random
//   "appearance" each game, so you have to figure out what they are!
//   price = shop price in gold. Items of the same kind share a price, so a
//   sharp-eyed shopper can guess what an unknown potion is from what it costs!
//   about = the line you see when you inspect it
// =============================================================

// Turns 'bites 1d6, stings 1d4 poison' into a list of attack objects
NH.atkOf = (str) => !str || !str.trim() ? [] : str.split(',').map(a => {
  const w = a.trim().split(/\s+/), i = w.findIndex(x => /^\d+d\d+$/.test(x));
  const o = { verb: w.slice(0, i).join(' '), dmg: w[i] };
  for (const f of w.slice(i + 1)) { const [k, v] = f.split(':'); o[k] = v || true; }
  return o;
});

// The editor saves your changes in this browser under this name
NH.FUN_KEY = 'newhack-fun';

// Mixes your saved changes on top of the built-in fun file. Anything new in the
// built-in file still shows up. Built-in things you removed stay in the game's
// memory with freq 0 (so they never appear, but old saves that have one still load).
NH.mergeFun = (base, mine) => {
  const out = { monsters: {}, items: {}, shops: Array.isArray(mine.shops) && mine.shops.length ? mine.shops : base.shops };
  for (const part of ['monsters', 'items']) {
    const removed = new Set((mine.removed && mine.removed[part]) || []);
    Object.assign(out[part], mine[part] || {});
    for (const k in base[part]) if (!(k in out[part])) out[part][k] = removed.has(k) ? { ...base[part][k], freq: 0 } : base[part][k];
  }
  return out;
};

NH.loadFun = () => {
  const base = window.NH_FUN_BUILTIN;
  let fun = base;
  NH.FUN_EDITED = false;
  try {
    const saved = localStorage.getItem(NH.FUN_KEY);
    if (saved) { fun = NH.mergeFun(base, JSON.parse(saved)); NH.FUN_EDITED = true; }
  } catch (e) { console.warn('Could not load the edited fun file, using the built-in one.', e); fun = base; NH.FUN_EDITED = false; }

  NH.MONSTERS = {}; NH.ITEMS = {}; NH.PRICES = {}; NH.ITEM_ABOUT = {};
  for (const k in fun.monsters) {
    const m = { ...fun.monsters[k] };
    m.atk = Array.isArray(m.atk) ? m.atk : NH.atkOf(m.atk);
    m.color = typeof m.color === 'string' ? parseInt(m.color.replace('#', ''), 16) : (m.color || 0xffffff);
    for (const f of ['freq', 'lvl', 'spd', 'ac']) m[f] = Number(m[f]) || 0;
    if (m.xp == null) m.xp = 1 + m.lvl * m.lvl + (m.xpBonus || 0);
    NH.MONSTERS[k] = m;
  }
  for (const k in fun.items) {
    const { price, about, ...it } = fun.items[k];
    it.freq = Number(it.freq) || 0;
    NH.ITEMS[k] = it;
    if (price != null) NH.PRICES[k] = price;
    if (about) NH.ITEM_ABOUT[k] = about;
  }
  // Kinds of shops. cls = which item classes they sell (none = everything)
  NH.SHOP_KINDS = fun.shops.map(s => ({ ...s }));
};
NH.loadFun();

// ---------- Bosses: one waits at the bottom of every fifth floor ----------
// They seal the stairs down until they are beaten. Each has its own special trick.
NH.BOSSES = {
  5:  'goblinking', 10: 'silkmother', 15: 'thornmaw', 20: 'vesper', 25: 'pyraxis',
};

// ---------- Weapon families (each one has its own attack minigame) ----------
NH.FAMILIES = {
  swords:     { name: 'Swords', game: 'ring' },
  smashing:   { name: 'Smashing', game: 'charge' },
  polearms:   { name: 'Polearms', game: 'thrust' },
  projectiles:{ name: 'Projectiles', game: 'reticle' },
  martial:    { name: 'Martial arts', game: 'combo' },
  throwables: { name: 'Throwables', game: 'rhythm' },
};

NH.SHOPKEEPER_NAMES = ['Grimble', 'Ottoline', 'Pemberly', 'Vasko', 'Tilda', 'Bramwell', 'Quince'];

// Random appearances (shuffled each new game)
NH.APPEARANCES = {
  potion: ['ruby', 'amber', 'smoky', 'milky', 'violet', 'emerald', 'glittering', 'murky', 'sky-blue', 'golden',
    'fizzy', 'bubbly', 'cloudy', 'inky', 'rose', 'mint', 'silver', 'peach', 'lilac', 'teal', 'coffee', 'swirly', 'icy', 'fiery', 'dark'],
  // made-up words, all our own
  scroll: ['ZORVAN TEK', 'OOLA BRISK', 'MUNDA REE', 'VEX OMBRA', 'HALDO PIX', 'SIRRAT VOO', 'GLIMMA KRON', 'TAVO NESH',
    'PELL ARDUN', 'QUIRRO FAX', 'NIMBUS ORT', 'DRAK ULLA', 'SPINDLE WOT', 'KESSRA BEL', 'OBLON VEY', 'FARRUM DUSK',
    'WILLO TANG', 'ZIM ZAZZA', 'BRUNNOK', 'ILLIA SEN', 'MORRO GAST', 'TIKKA LOOM', 'ESKAR VUL', 'GRAMBLE ON'],
  ring:   ['jade', 'opal', 'moonstone', 'obsidian', 'coral', 'topaz', 'garnet', 'amethyst', 'sapphire', 'pearl',
    'bronze', 'silver', 'copper', 'iron', 'bone', 'glass', 'rose quartz', 'lapis', 'malachite', 'amber',
    'ivory', 'tin', 'platinum', 'sunstone', 'hematite', 'peridot', 'citrine', 'starlight', 'braided wire', 'driftwood'],
  wand:   ['oak', 'crystal', 'bone', 'copper', 'ebony', 'willow', 'iron', 'maple', 'pine', 'glass', 'jade', 'silver',
    'brass', 'marble', 'coral', 'spiral', 'thorny', 'driftwood', 'obsidian', 'gilded', 'carved', 'knotted'],
  amulet: ['braided', 'starburst', 'teardrop', 'crescent', 'knotwork', 'sunburst', 'spiral'],
};

// Colors for potion appearances (used by the 3D renderer)
NH.APPEARANCE_COLORS = {
  ruby: 0xff3355, amber: 0xffaa33, smoky: 0x8a8a99, milky: 0xf3efe6, violet: 0xa060ff, emerald: 0x33dd88,
  glittering: 0xfff2a8, murky: 0x5a5a3a, 'sky-blue': 0x66ccff, golden: 0xffd24a,
  fizzy: 0xd0ffd0, bubbly: 0xffd0f0, cloudy: 0xd8d8e0, inky: 0x202040, rose: 0xff80a0, mint: 0x80ffc0, peach: 0xffb080,
  lilac: 0xc8a0ff, teal: 0x20a0a0, coffee: 0x6a4020, swirly: 0xa0a0ff, icy: 0xc0f0ff, fiery: 0xff5020, dark: 0x302830,
  jade: 0x46c08a, opal: 0xe6f0ff, moonstone: 0xc8d8ff, obsidian: 0x2a2233, coral: 0xff7f6a, topaz: 0xffc04a,
  garnet: 0xa01830, amethyst: 0x9a50e0, sapphire: 0x2050e0, pearl: 0xf8f0e8, bronze: 0xc08040, silver: 0xd8dce8,
  copper: 0xd07040, iron: 0x606870, bone: 0xe8dcc0, glass: 0xc0f0ff, 'rose quartz': 0xffb0c8, lapis: 0x2840a0,
  malachite: 0x20a060, ivory: 0xfff4e0, tin: 0xa8b0b8, platinum: 0xe8f0f8, sunstone: 0xff9040,
  hematite: 0x404048, peridot: 0xa0e040, citrine: 0xffd040, starlight: 0xe0e8ff, 'braided wire': 0xb0a890, driftwood: 0x9a8060,
};

// ---------- Classes you can play ----------
// Abilities: str = Strength, tgh = Toughness, agi = Agility,
//            pow = Power (mental offense), spi = Spirit (mental defense), prw = Prowess (mental quickness)
NH.ABILITIES = [
  ['str', 'Strength', 'Melee and thrown damage.'],
  ['tgh', 'Toughness', 'Hit points per level, healing speed, poison resistance.'],
  ['agi', 'Agility', 'To-hit, armor class, and how fast you move when dodging.'],
  ['pow', 'Power', 'Spell damage and maximum magic power.'],
  ['spi', 'Spirit', 'Mental defense: resisting confusion, sleep, paralysis and hallucination. Power regeneration.'],
  ['prw', 'Prowess', 'Mental quickness: wider timing windows in attack minigames.'],
];

// The roles (classes) and races live in roles.js

NH.SPELLS = {
  forcebolt: { name: 'force bolt', shape: 'Bolt', element: 'arcane', pw: 5, dmg: '2d6', aimed: true },
  healing:   { name: 'healing', pw: 5, about: 'Heals some of your wounds.' },
  teleself:  { name: 'teleport away', pw: 15, about: 'Teleports you somewhere else on this floor.' },
  wayfinding:{ name: 'wayfinding', pw: 20, about: 'Teleport control for 300 turns: you choose where you land.' },
  polyself:  { name: 'polymorph self', pw: 25, about: 'Changes you into a random monster (or one you pick, with polymorph control).' },
  shapemastery: { name: 'shape mastery', pw: 20, about: 'Polymorph control for 300 turns: you choose what you turn into.' },
};

// The name of the ward word. Write it in the dust with E and most monsters won't attack you in melee.
NH.WARD_WORD = 'VAEL';
NH.GOD = 'Vael';

// Funny names used while you are hallucinating
NH.HALLU_NAMES = ['tax auditor', 'rubber duck', 'grumpy toaster', 'sentient spreadsheet', 'disco yeti', 'very large hamster',
  'haunted teapot', 'regional manager', 'ninja accountant', 'wizard of lawn care', 'angry cloud', 'llama in a trench coat'];

NH.DUNGEON_DEPTH = 25;

// Every 5 floors the dungeon changes its look
NH.TIERS = [
  { name: 'the Sapphire Halls', floors: '1-5' },
  { name: 'the Amber Mines', floors: '6-10' },
  { name: 'the Verdant Grotto', floors: '11-15' },
  { name: 'the Amethyst Depths', floors: '16-20' },
  { name: 'the Ember Core', floors: '21-25' },
];
NH.tierOf = (depth) => Math.min(4, Math.floor((depth - 1) / 5));
