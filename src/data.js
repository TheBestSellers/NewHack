// =============================================================
// data.js — everything the game "knows": monsters, items, classes.
// Want to add a monster or an item? This is the file to edit!
// =============================================================
window.NH = window.NH || {};

// ---------- Monsters ----------
// lvl   = how tough it is (also decides which floors it shows up on)
// spd   = speed (12 = same as you, 24 = twice as fast)
// ac    = armor class (lower is harder to hit, like the original game)
// atk   = list of attacks, each with a dice string like "1d6"
// shape = which 3D model builder to use (see render.js)
// pattern = which bullet pattern it uses in the dodge minigame
// freq  = how common it is (0 = never appears randomly)
NH.MONSTERS = {
  newt:       { name: 'newt', lvl: 0, spd: 6, ac: 8, hp: '1d3', atk: [{ dmg: '1d3', verb: 'bites' }], color: 0xf2c94c, shape: 'lizard', pattern: 'drift', freq: 5, xp: 1 },
  rat:        { name: 'sewer rat', lvl: 0, spd: 12, ac: 7, hp: '1d4', atk: [{ dmg: '1d3', verb: 'bites' }], color: 0x8d7b6a, shape: 'quad', pattern: 'dart', freq: 4, xp: 1 },
  jackal:     { name: 'jackal', lvl: 0, spd: 12, ac: 7, hp: '1d4', atk: [{ dmg: '1d2', verb: 'bites' }], color: 0xc89b5a, shape: 'quad', pattern: 'dart', freq: 4, xp: 1, group: true },
  sparkmite:  { name: 'spark mite', lvl: 0, spd: 12, ac: 9, hp: '1d2', atk: [{ dmg: '1d1', verb: 'zaps' }], color: 0xb57bff, shape: 'insect', pattern: 'grid', freq: 3, xp: 1, orthogonal: true },
  kobold:     { name: 'kobold', lvl: 0, spd: 6, ac: 10, hp: '1d6', atk: [{ dmg: '1d4', verb: 'hits' }], color: 0xd46a4b, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 2 },
  goblin:     { name: 'goblin', lvl: 0, spd: 6, ac: 10, hp: '1d6', atk: [{ dmg: '1d6', verb: 'slashes' }], color: 0x7fa35a, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 2 },
  gnome:      { name: 'gnome', lvl: 1, spd: 6, ac: 10, hp: '1d8', atk: [{ dmg: '1d6', verb: 'hits' }], color: 0xa0522d, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 4 },
  floateye:   { name: 'floating eye', lvl: 2, spd: 1, ac: 9, hp: '2d6', atk: [], color: 0x4fa3ff, shape: 'eye', pattern: 'drift', freq: 3, xp: 8, passiveParalyze: true, corpse: { telepathy: true } },
  ant:        { name: 'giant ant', lvl: 2, spd: 18, ac: 3, hp: '2d8', atk: [{ dmg: '1d4', verb: 'bites' }], color: 0x9c3b2e, shape: 'insect', pattern: 'swarm', freq: 3, xp: 10 },
  hillorc:    { name: 'hill orc', lvl: 1, spd: 9, ac: 10, hp: '1d10', atk: [{ dmg: '1d6', verb: 'hits' }], color: 0xc9a227, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 5, group: true },
  dwarf:      { name: 'dwarf', lvl: 2, spd: 6, ac: 10, hp: '2d8', atk: [{ dmg: '1d8', verb: 'swings at' }], color: 0xd9534f, shape: 'humanoid', pattern: 'heavy', freq: 3, xp: 10, noWard: true },
  nymph:      { name: 'nymph', lvl: 3, spd: 12, ac: 9, hp: '3d6', atk: [{ dmg: '0d0', verb: 'reaches for your pack', steal: true }], color: 0x6fd6a8, shape: 'humanoid', pattern: 'hands', freq: 2, xp: 20 },
  soldierant: { name: 'soldier ant', lvl: 3, spd: 18, ac: 3, hp: '3d8', atk: [{ dmg: '2d4', verb: 'bites' }, { dmg: '3d4', verb: 'stings' }], color: 0x3c5dd6, shape: 'insect', pattern: 'swarm', freq: 2, xp: 30 },
  cockatrice: { name: 'cockatrice', lvl: 5, spd: 6, ac: 6, hp: '4d6', atk: [{ dmg: '1d3', verb: 'bites' }, { dmg: '0d0', verb: 'hisses at you', stone: true }], color: 0xe8e2c4, shape: 'bird', pattern: 'stonezone', freq: 1, xp: 50, touchStone: true, stoneImmune: true, corpse: { stone: true } },
  lizard:     { name: 'lizard', lvl: 5, spd: 6, ac: 6, hp: '3d6', atk: [{ dmg: '1d5', verb: 'bites' }], color: 0x3fae5a, shape: 'lizard', pattern: 'drift', freq: 1, xp: 30, stoneImmune: true, corpse: { cureStone: true } },
  moccasin:   { name: 'water moccasin', lvl: 4, spd: 15, ac: 3, hp: '3d8', atk: [{ dmg: '1d6', verb: 'bites', poison: true }], color: 0x2b6f5e, shape: 'snake', pattern: 'dart', freq: 0, xp: 30 },
  ooze:       { name: 'black ooze', lvl: 5, spd: 3, ac: 6, hp: '6d8', atk: [{ dmg: '3d4', verb: 'engulfs' }], color: 0x22202a, shape: 'blob', pattern: 'rain', freq: 0, xp: 60 },
  waterspirit:{ name: 'water spirit', lvl: 6, spd: 12, ac: -2, hp: '6d8', atk: [{ dmg: '1d4', verb: 'lashes' }, { dmg: '1d4', verb: 'lashes' }], color: 0x6ad3ff, shape: 'spirit', pattern: 'rain', freq: 0, xp: 80 },
  drake:      { name: 'ember drake', lvl: 7, spd: 9, ac: 2, hp: '8d8', atk: [{ dmg: '2d6', verb: 'bites' }, { dmg: '3d6', verb: 'breathes fire at you' }], color: 0xff6a2b, shape: 'dragon', pattern: 'sweep', freq: 0, xp: 200, boss: true },
  shopkeeper: { name: 'shopkeeper', lvl: 12, spd: 18, ac: 0, hp: '20d8', atk: [{ dmg: '4d4', verb: 'smacks' }, { dmg: '4d4', verb: 'smacks' }], color: 0xe6c068, shape: 'humanoid', pattern: 'dart', freq: 0, xp: 300, noWard: true },
  kitten:     { name: 'kitten', lvl: 0, spd: 18, ac: 6, hp: '2d6', atk: [{ dmg: '1d6', verb: 'scratches' }], color: 0xffb36b, shape: 'cat', pattern: 'dart', freq: 0, xp: 1 },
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

// ---------- Item templates ----------
// cls = item class. Potions, scrolls, rings and wands get a random
// "appearance" each game, so you have to figure out what they are!
NH.ITEMS = {
  // weapons
  dagger:     { cls: 'weapon', name: 'dagger', family: 'swords', dmg: '1d4', freq: 6 },
  shortsword: { cls: 'weapon', name: 'short sword', family: 'swords', dmg: '1d6', freq: 4 },
  longsword:  { cls: 'weapon', name: 'long sword', family: 'swords', dmg: '1d8', freq: 3 },
  mace:       { cls: 'weapon', name: 'mace', family: 'smashing', dmg: '1d6+1', freq: 4 },
  hammer:     { cls: 'weapon', name: 'war hammer', family: 'smashing', dmg: '1d6+1', freq: 3 },
  staff:      { cls: 'weapon', name: 'quarterstaff', family: 'smashing', dmg: '1d6', freq: 3 },
  spear:      { cls: 'weapon', name: 'spear', family: 'polearms', dmg: '1d8', freq: 3 },
  // armor
  leather:    { cls: 'armor', name: 'leather armor', slot: 'body', ac: 2, freq: 4 },
  ringmail:   { cls: 'armor', name: 'ring mail', slot: 'body', ac: 3, freq: 3 },
  helmet:     { cls: 'armor', name: 'helmet', slot: 'head', ac: 1, freq: 4 },
  gloves:     { cls: 'armor', name: 'leather gloves', slot: 'hands', ac: 1, freq: 5 },
  shield:     { cls: 'armor', name: 'small shield', slot: 'shield', ac: 1, freq: 3 },
  // potions
  p_heal:     { cls: 'potion', name: 'healing', freq: 6 },
  p_xheal:    { cls: 'potion', name: 'extra healing', freq: 3 },
  p_water:    { cls: 'potion', name: 'water', freq: 4 },
  p_confuse:  { cls: 'potion', name: 'confusion', freq: 3 },
  p_sleep:    { cls: 'potion', name: 'sleeping', freq: 3 },
  p_halluc:   { cls: 'potion', name: 'hallucination', freq: 3 },
  p_gainlvl:  { cls: 'potion', name: 'gain level', freq: 2 },
  p_juice:    { cls: 'potion', name: 'fruit juice', freq: 3 },
  p_gainab:   { cls: 'potion', name: 'gain ability', freq: 2 },
  // scrolls
  s_ident:    { cls: 'scroll', name: 'identify', freq: 7 },
  s_enchw:    { cls: 'scroll', name: 'enchant weapon', freq: 3 },
  s_encha:    { cls: 'scroll', name: 'enchant armor', freq: 3 },
  s_tele:     { cls: 'scroll', name: 'teleportation', freq: 3 },
  s_uncurse:  { cls: 'scroll', name: 'remove curse', freq: 3 },
  s_amnesia:  { cls: 'scroll', name: 'amnesia', freq: 2 },
  // rings
  r_regen:    { cls: 'ring', name: 'regeneration', freq: 2 },
  r_prot:     { cls: 'ring', name: 'protection', freq: 2 },
  r_tele:     { cls: 'ring', name: 'teleportitis', freq: 2 },
  r_float:    { cls: 'ring', name: 'levitation', freq: 2 },
  // wands
  w_strike:   { cls: 'wand', name: 'striking', dmg: '2d12', freq: 4 },
  w_fire:     { cls: 'wand', name: 'fire', dmg: '6d6', freq: 2 },
  w_dig:      { cls: 'wand', name: 'digging', freq: 2 },
  w_sleep:    { cls: 'wand', name: 'sleep', freq: 2 },
  w_create:   { cls: 'wand', name: 'create monster', freq: 2 },
  // food
  ration:     { cls: 'food', name: 'food ration', nutrition: 800, freq: 4 },
  apple:      { cls: 'food', name: 'apple', nutrition: 50, freq: 4 },
  creampie:   { cls: 'food', name: 'cream pie', nutrition: 100, freq: 3 },
  // tools (use them with Apply, the a key)
  bag:        { cls: 'tool', name: 'magic bag', freq: 1 },
  stethoscope:{ cls: 'tool', name: 'stethoscope', freq: 2 },
  // special
  gold:       { cls: 'gold', name: 'gold piece', freq: 6 },
  amulet:     { cls: 'amulet', name: 'Shimmering Amulet', freq: 0 },
  corpse:     { cls: 'food', name: 'corpse', freq: 0 },
};

// Shop prices in gold. Items of the same kind share a price, so a sharp-eyed
// shopper can guess what an unknown potion is from what it costs!
NH.PRICES = {
  dagger: 5, shortsword: 12, longsword: 20, mace: 8, hammer: 9, staff: 6, spear: 6,
  leather: 8, ringmail: 90, helmet: 12, gloves: 10, shield: 6,
  p_heal: 60, p_xheal: 120, p_water: 60, p_confuse: 60, p_sleep: 60, p_halluc: 60, p_gainlvl: 250, p_juice: 30, p_gainab: 250,
  s_ident: 25, s_enchw: 70, s_encha: 90, s_tele: 110, s_uncurse: 90, s_amnesia: 180,
  r_regen: 180, r_prot: 110, r_tele: 110, r_float: 180,
  w_strike: 140, w_fire: 170, w_dig: 140, w_sleep: 170, w_create: 190,
  ration: 40, apple: 6, creampie: 12, bag: 120, stethoscope: 70,
};
NH.SHOPKEEPER_NAMES = ['Grimble', 'Ottoline', 'Pemberly', 'Vasko', 'Tilda', 'Bramwell', 'Quince'];

// Random appearances (shuffled each new game)
NH.APPEARANCES = {
  potion: ['ruby', 'amber', 'smoky', 'milky', 'violet', 'emerald', 'glittering', 'murky', 'sky-blue', 'golden'],
  scroll: ['KAPPA RU', 'VOLO MEN', 'THARR', 'ELBIB YLOH', 'PRATYAVAYAH', 'NUSKO', 'ORBUNA', 'XIXAXA', 'MIRLO FEN'],
  ring:   ['jade', 'opal', 'moonstone', 'obsidian', 'coral', 'topaz'],
  wand:   ['oak', 'crystal', 'bone', 'copper', 'ebony', 'willow', 'iron'],
};

// Colors for potion appearances (used by the 3D renderer)
NH.APPEARANCE_COLORS = {
  ruby: 0xff3355, amber: 0xffaa33, smoky: 0x8a8a99, milky: 0xf3efe6, violet: 0xa060ff, emerald: 0x33dd88,
  glittering: 0xfff2a8, murky: 0x5a5a3a, 'sky-blue': 0x66ccff, golden: 0xffd24a,
  jade: 0x46c08a, opal: 0xe6f0ff, moonstone: 0xc8d8ff, obsidian: 0x2a2233, coral: 0xff7f6a, topaz: 0xffc04a,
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

NH.CLASSES = {
  warrior: {
    name: 'Warrior', hpDie: 10, startHp: 16, startPw: 2, gold: 20,
    stats: { str: 16, tgh: 15, agi: 12, pow: 8, spi: 10, prw: 10 }, grow: ['str', 'tgh', 'agi'],
    blurb: 'Long sword, shield and ring mail. Strong and tough.',
    kit: [['longsword', { wield: true, buc: 0, ench: 1 }], ['shield', { wear: true }], ['ringmail', { wear: true }], ['ration', {}], ['p_heal', {}]],
  },
  wizard: {
    name: 'Wizard', hpDie: 6, startHp: 11, startPw: 12, gold: 30,
    stats: { str: 9, tgh: 10, agi: 11, pow: 17, spi: 14, prw: 13 }, grow: ['pow', 'spi', 'prw'],
    blurb: 'Quarterstaff, force bolt, a random wand and ring. High Power and Spirit.',
    kit: [['staff', { wield: true, buc: 1, ench: 1 }], ['leather', { wear: true }], ['RANDOM_wand', { known: true }], ['RANDOM_ring', { known: true }], ['RANDOM_potion', {}], ['apple', {}], ['apple', {}]],
    spells: ['forcebolt'],
  },
  rogue: {
    name: 'Rogue', hpDie: 8, startHp: 13, startPw: 4, gold: 60,
    stats: { str: 11, tgh: 11, agi: 16, pow: 9, spi: 10, prw: 15 }, grow: ['agi', 'prw', 'str'],
    blurb: 'Short sword and a stack of throwing daggers. Quick hands, quick mind.',
    kit: [['shortsword', { wield: true, buc: 0, ench: 0 }], ['dagger', { qty: 8, buc: 0, ench: 0 }], ['leather', { wear: true }], ['stethoscope', {}], ['creampie', {}], ['p_sleep', { known: true }]],
  },
};

NH.SPELLS = {
  forcebolt: { name: 'force bolt', shape: 'Bolt', element: 'arcane', pw: 5, dmg: '2d6' },
};

// The name of the ward word. Write it in the dust with E and most monsters won't attack you in melee.
NH.WARD_WORD = 'VAEL';
NH.GOD = 'Vael';

// Funny names used while you are hallucinating
NH.HALLU_NAMES = ['tax auditor', 'rubber duck', 'grumpy toaster', 'sentient spreadsheet', 'disco yeti', 'very large hamster',
  'haunted teapot', 'regional manager', 'ninja accountant', 'wizard of lawn care', 'angry cloud', 'llama in a trench coat'];

NH.DUNGEON_DEPTH = 6;
