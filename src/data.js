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
  newt:       { name: 'newt', lvl: 0, spd: 6, ac: 8, hp: '1d3', atk: [{ dmg: '1d3', verb: 'bites' }], color: 0xf2c94c, shape: 'lizard', pattern: 'drift', freq: 5, xp: 1, corpse: { power: true } },
  rat:        { name: 'sewer rat', lvl: 0, spd: 12, ac: 7, hp: '1d4', atk: [{ dmg: '1d3', verb: 'bites' }], color: 0x8d7b6a, shape: 'quad', pattern: 'dart', freq: 4, xp: 1 },
  jackal:     { name: 'jackal', lvl: 0, spd: 12, ac: 7, hp: '1d4', atk: [{ dmg: '1d2', verb: 'bites' }], color: 0xc89b5a, shape: 'quad', pattern: 'dart', freq: 4, xp: 1, group: true },
  sparkmite:  { name: 'spark mite', lvl: 0, spd: 12, ac: 9, hp: '1d2', atk: [{ dmg: '1d1', verb: 'zaps', shock: true }], color: 0xb57bff, shape: 'insect', pattern: 'grid', freq: 3, xp: 1, orthogonal: true, corpse: { shockRes: 15 } },
  kobold:     { name: 'kobold', lvl: 0, spd: 6, ac: 10, hp: '1d6', atk: [{ dmg: '1d4', verb: 'hits' }], color: 0xd46a4b, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 2, corpse: { poisonous: true } },
  goblin:     { name: 'goblin', lvl: 0, spd: 6, ac: 10, hp: '1d6', atk: [{ dmg: '1d6', verb: 'slashes' }], color: 0x7fa35a, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 2 },
  gnome:      { name: 'gnome', lvl: 1, spd: 6, ac: 10, hp: '1d8', atk: [{ dmg: '1d6', verb: 'hits' }], color: 0xa0522d, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 4 },
  floateye:   { name: 'floating eye', lvl: 2, spd: 1, ac: 9, hp: '2d6', atk: [], color: 0x4fa3ff, shape: 'eye', pattern: 'drift', freq: 3, xp: 8, passiveParalyze: true, corpse: { telepathy: 100 } },
  ant:        { name: 'giant ant', lvl: 2, spd: 18, ac: 3, hp: '2d8', atk: [{ dmg: '1d4', verb: 'bites' }], color: 0x9c3b2e, shape: 'insect', pattern: 'swarm', freq: 3, xp: 10 },
  hillorc:    { name: 'hill orc', lvl: 1, spd: 9, ac: 10, hp: '1d10', atk: [{ dmg: '1d6', verb: 'hits' }], color: 0xc9a227, shape: 'humanoid', pattern: 'spray', freq: 3, xp: 5, group: true },
  dwarf:      { name: 'dwarf', lvl: 2, spd: 6, ac: 10, hp: '2d8', atk: [{ dmg: '1d8', verb: 'swings at' }], color: 0xd9534f, shape: 'humanoid', pattern: 'heavy', freq: 3, xp: 10, noWard: true },
  nymph:      { name: 'nymph', lvl: 3, spd: 12, ac: 9, hp: '3d6', atk: [{ dmg: '0d0', verb: 'reaches for your pack', steal: true }], color: 0x6fd6a8, shape: 'humanoid', pattern: 'hands', freq: 2, xp: 20, corpse: { teleportitis: 30 } },
  soldierant: { name: 'soldier ant', lvl: 3, spd: 18, ac: 3, hp: '3d8', atk: [{ dmg: '2d4', verb: 'bites' }, { dmg: '3d4', verb: 'stings' }], color: 0x3c5dd6, shape: 'insect', pattern: 'swarm', freq: 2, xp: 30, corpse: { poisonous: true, poisonRes: 20 } },
  cockatrice: { name: 'cockatrice', lvl: 5, spd: 6, ac: 6, hp: '4d6', atk: [{ dmg: '1d3', verb: 'bites' }, { dmg: '0d0', verb: 'hisses at you', stone: true }], color: 0xe8e2c4, shape: 'bird', pattern: 'stonezone', freq: 1, xp: 50, touchStone: true, stoneImmune: true, corpse: { stone: true } },
  lizard:     { name: 'lizard', lvl: 5, spd: 6, ac: 6, hp: '3d6', atk: [{ dmg: '1d5', verb: 'bites' }], color: 0x3fae5a, shape: 'lizard', pattern: 'drift', freq: 1, xp: 30, stoneImmune: true, corpse: { cureStone: true, neverRots: true, unstun: true } },
  moccasin:   { name: 'water moccasin', lvl: 4, spd: 15, ac: 3, hp: '3d8', atk: [{ dmg: '1d6', verb: 'bites', poison: true }], color: 0x2b6f5e, shape: 'snake', pattern: 'dart', freq: 1, xp: 30, corpse: { poisonous: true, poisonRes: 30 } },
  ooze:       { name: 'black ooze', lvl: 5, spd: 3, ac: 6, hp: '6d8', atk: [{ dmg: '3d4', verb: 'engulfs' }], color: 0x22202a, shape: 'blob', pattern: 'rain', freq: 0, xp: 60, corpse: { acidic: true, poisonous: true } },
  waterspirit:{ name: 'water spirit', lvl: 6, spd: 12, ac: -2, hp: '6d8', atk: [{ dmg: '1d4', verb: 'lashes' }, { dmg: '1d4', verb: 'lashes' }], color: 0x6ad3ff, shape: 'spirit', pattern: 'rain', freq: 0, xp: 80 },
  drake:      { name: 'ember drake', lvl: 7, spd: 9, ac: 2, hp: '8d8', atk: [{ dmg: '2d6', verb: 'bites' }, { dmg: '3d6', verb: 'breathes fire at you', fire: true }], color: 0xff6a2b, shape: 'dragon', pattern: 'sweep', freq: 0, xp: 200, boss: true },
  shopkeeper: { name: 'shopkeeper', lvl: 12, spd: 18, ac: 0, hp: '20d8', atk: [{ dmg: '4d4', verb: 'smacks' }, { dmg: '4d4', verb: 'smacks' }], color: 0xe6c068, shape: 'humanoid', pattern: 'dart', freq: 0, xp: 300, noWard: true, human: true, corpse: { cannibal: true } },
  // --- added in build 0.3: each of these has a special corpse ---
  lichen:     { name: 'lichen patch', lvl: 0, spd: 3, ac: 9, hp: '1d6', atk: [{ dmg: '0d0', verb: 'sticks to you', stick: true }], color: 0xa8d06a, shape: 'fungus', pattern: 'drift', freq: 3, xp: 4, corpse: { neverRots: true } },
  glowcap:    { name: 'glowcap', lvl: 1, spd: 1, ac: 7, hp: '2d6', atk: [{ dmg: '1d4', verb: 'puffs spores at you', hallu: true }], color: 0xc07aff, shape: 'fungus', pattern: 'rain', freq: 2, xp: 8, corpse: { hallu: true } },
  giantbat:   { name: 'giant bat', lvl: 2, spd: 22, ac: 7, hp: '2d8', atk: [{ dmg: '1d6', verb: 'bites' }], color: 0x6a4a7a, shape: 'bat', pattern: 'dart', freq: 3, xp: 12, erratic: true, corpse: { stun: true } },
  fireant:    { name: 'fire ant', lvl: 3, spd: 18, ac: 3, hp: '3d8', atk: [{ dmg: '2d4', verb: 'bites' }, { dmg: '2d4', verb: 'burns you', fire: true }], color: 0xff5a2a, shape: 'insect', pattern: 'swarm', freq: 2, xp: 25, corpse: { fireRes: 25 } },
  frosttoad:  { name: 'frost toad', lvl: 3, spd: 9, ac: 6, hp: '3d8', atk: [{ dmg: '1d6', verb: 'bites' }, { dmg: '2d4', verb: 'breathes frost at you', cold: true }], color: 0x9fe6ff, shape: 'toad', pattern: 'rain', freq: 2, xp: 25, corpse: { coldRes: 40 } },
  dreammoth:  { name: 'dream moth', lvl: 3, spd: 12, ac: 7, hp: '2d8', atk: [{ dmg: '1d3', verb: 'dusts you with sleepy powder', sleepy: true }], color: 0xd8c0ff, shape: 'insect', pattern: 'drift', freq: 2, xp: 20, corpse: { sleepRes: 40 } },
  coinsprite: { name: 'coin sprite', lvl: 3, spd: 15, ac: 8, hp: '3d6', atk: [{ dmg: '1d2', verb: 'grabs at your purse', stealGold: true }], color: 0x7ad04a, shape: 'humanoid', pattern: 'hands', freq: 2, xp: 25, corpse: { teleportitis: 50 } },
  quickling:  { name: 'quickling', lvl: 3, spd: 18, ac: 5, hp: '3d6', atk: [{ dmg: '1d4', verb: 'pokes you', teleport: true }], color: 0x50e0c0, shape: 'humanoid', pattern: 'dart', freq: 2, xp: 30, corpse: { toggleFast: true } },
  blinksprite:{ name: 'blink sprite', lvl: 4, spd: 15, ac: 5, hp: '4d6', atk: [{ dmg: '1d6', verb: 'zaps' }], color: 0x9fb7ff, shape: 'spirit', pattern: 'grid', freq: 2, xp: 40, blinks: true, corpse: { teleControl: 25, teleportitis: 20 } },
  phantom:    { name: 'phantom', lvl: 4, spd: 12, ac: 4, hp: '4d8', atk: [{ dmg: '1d6', verb: 'chills you' }], color: 0xc8d8e8, shape: 'ghost', pattern: 'drift', freq: 2, xp: 45, invisible: true, corpse: { seeInvis: 100, invis: 15 } },
  changeling: { name: 'changeling', lvl: 4, spd: 12, ac: 6, hp: '4d8', atk: [{ dmg: '1d6', verb: 'slaps' }], color: 0x9ad05a, shape: 'blob', pattern: 'spray', freq: 2, xp: 40, shifter: true, corpse: { polymorph: true } },
  mimic:      { name: 'mimic', lvl: 5, spd: 3, ac: 7, hp: '5d8', atk: [{ dmg: '3d4', verb: 'crushes you', stick: true }], color: 0xa0784a, shape: 'chest', pattern: 'heavy', freq: 2, xp: 50, mimic: true, corpse: { mimic: true } },
  ogre:       { name: 'ogre', lvl: 5, spd: 10, ac: 5, hp: '5d8', atk: [{ dmg: '2d5', verb: 'clubs you' }], color: 0x8a9a5a, shape: 'ogre', pattern: 'heavy', freq: 2, xp: 50, noWard: false, corpse: { strength: true } },
  wraith:     { name: 'wraith', lvl: 6, spd: 12, ac: 4, hp: '6d8', atk: [{ dmg: '1d6', verb: 'touches you', cold: true }], color: 0x2a2a3a, shape: 'ghost', pattern: 'sweep', freq: 1, xp: 80, corpseChance: 35, corpse: { gainLevel: true } },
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
  // scrolls (read them with r). Confused reading sometimes does something odd!
  s_ident:    { cls: 'scroll', name: 'identify', freq: 12 },
  s_light:    { cls: 'scroll', name: 'light', freq: 5 },
  s_enchw:    { cls: 'scroll', name: 'enchant weapon', freq: 5 },
  s_encha:    { cls: 'scroll', name: 'enchant armor', freq: 5 },
  s_uncurse:  { cls: 'scroll', name: 'remove curse', freq: 4 },
  s_tele:     { cls: 'scroll', name: 'teleportation', freq: 4 },
  s_gold:     { cls: 'scroll', name: 'gold detection', freq: 3 },
  s_food:     { cls: 'scroll', name: 'food detection', freq: 2 },
  s_map:      { cls: 'scroll', name: 'magic mapping', freq: 4 },
  s_destroy:  { cls: 'scroll', name: 'destroy armor', freq: 2 },
  s_fire:     { cls: 'scroll', name: 'fire', freq: 2 },
  s_confmon:  { cls: 'scroll', name: 'confuse monster', freq: 3 },
  s_scare:    { cls: 'scroll', name: 'scare monster', freq: 2 },
  s_blank:    { cls: 'scroll', name: 'blank paper', freq: 2 },
  s_create:   { cls: 'scroll', name: 'create monster', freq: 3 },
  s_earth:    { cls: 'scroll', name: 'earth', freq: 2 },
  s_taming:   { cls: 'scroll', name: 'taming', freq: 2 },
  s_banish:   { cls: 'scroll', name: 'banishment', freq: 1 },
  s_charge:   { cls: 'scroll', name: 'charging', freq: 2 },
  s_punish:   { cls: 'scroll', name: 'punishment', freq: 1 },
  s_cloud:    { cls: 'scroll', name: 'stinking cloud', freq: 2 },
  s_amnesia:  { cls: 'scroll', name: 'amnesia', freq: 2 },
  s_postcard: { cls: 'scroll', name: 'postcard', freq: 1 },
  // rings (put on with P). Rings marked "ench" have a +/- number that matters.
  r_str:      { cls: 'ring', name: 'gain strength', ench: 'str', freq: 1 },
  r_tgh:      { cls: 'ring', name: 'gain toughness', ench: 'tgh', freq: 1 },
  r_agi:      { cls: 'ring', name: 'gain agility', ench: 'agi', freq: 1 },
  r_pow:      { cls: 'ring', name: 'gain power', ench: 'pow', freq: 1 },
  r_spi:      { cls: 'ring', name: 'gain spirit', ench: 'spi', freq: 1 },
  r_prw:      { cls: 'ring', name: 'gain prowess', ench: 'prw', freq: 1 },
  r_acc:      { cls: 'ring', name: 'increase accuracy', ench: 'hit', freq: 1 },
  r_dmg:      { cls: 'ring', name: 'increase damage', ench: 'dmg', freq: 1 },
  r_prot:     { cls: 'ring', name: 'protection', ench: 'ac', freq: 1 },
  r_regen:    { cls: 'ring', name: 'regeneration', prop: 'regen', freq: 1 },
  r_float:    { cls: 'ring', name: 'levitation', prop: 'float', freq: 1 },
  r_tele:     { cls: 'ring', name: 'teleportitis', prop: 'teleportitis', freq: 1 },
  r_telecon:  { cls: 'ring', name: 'teleport control', prop: 'teleControl', freq: 1 },
  r_hunger:   { cls: 'ring', name: 'hunger', prop: 'hunger', freq: 1 },
  r_slowdig:  { cls: 'ring', name: 'slow digestion', prop: 'slowDigest', freq: 1 },
  r_aggr:     { cls: 'ring', name: 'aggravate monster', prop: 'aggravate', freq: 1 },
  r_conflict: { cls: 'ring', name: 'conflict', prop: 'conflict', freq: 1 },
  r_warn:     { cls: 'ring', name: 'warning', prop: 'warning', freq: 1 },
  r_stealth:  { cls: 'ring', name: 'stealth', prop: 'stealth', freq: 1 },
  r_free:     { cls: 'ring', name: 'free action', prop: 'freeAction', freq: 1 },
  r_sustain:  { cls: 'ring', name: 'sustain ability', prop: 'sustain', freq: 1 },
  r_poisres:  { cls: 'ring', name: 'poison resistance', prop: 'poisonRes', freq: 1 },
  r_fireres:  { cls: 'ring', name: 'fire resistance', prop: 'fireRes', freq: 1 },
  r_coldres:  { cls: 'ring', name: 'cold resistance', prop: 'coldRes', freq: 1 },
  r_shockres: { cls: 'ring', name: 'shock resistance', prop: 'shockRes', freq: 1 },
  r_invis:    { cls: 'ring', name: 'invisibility', prop: 'invis', freq: 1 },
  r_seeinv:   { cls: 'ring', name: 'see invisible', prop: 'seeInvis', freq: 1 },
  r_poly:     { cls: 'ring', name: 'polymorph', prop: 'polymorphitis', freq: 1 },
  r_polycon:  { cls: 'ring', name: 'polymorph control', prop: 'polyControl', freq: 1 },
  r_shapeprot:{ cls: 'ring', name: 'protection from shape changers', prop: 'shapeProt', freq: 1 },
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
  // boulders: push them by walking into them
  boulder:    { cls: 'boulder', name: 'boulder', freq: 0 },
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
  s_ident: 20, s_light: 50, s_enchw: 60, s_encha: 80, s_uncurse: 80, s_tele: 100, s_gold: 100, s_food: 100, s_map: 100,
  s_destroy: 100, s_fire: 100, s_confmon: 100, s_scare: 100, s_blank: 60, s_create: 200, s_earth: 200, s_taming: 200,
  s_banish: 300, s_charge: 300, s_punish: 300, s_cloud: 300, s_amnesia: 200, s_postcard: 0,
  r_str: 150, r_tgh: 150, r_agi: 150, r_pow: 150, r_spi: 150, r_prw: 150, r_acc: 150, r_dmg: 150, r_prot: 100,
  r_regen: 200, r_float: 200, r_tele: 200, r_telecon: 300, r_hunger: 100, r_slowdig: 200, r_aggr: 150, r_conflict: 300,
  r_warn: 100, r_stealth: 100, r_free: 200, r_sustain: 100, r_poisres: 150, r_fireres: 200, r_coldres: 150, r_shockres: 150,
  r_invis: 150, r_seeinv: 150, r_poly: 300, r_polycon: 300, r_shapeprot: 100,
  w_strike: 140, w_fire: 170, w_dig: 140, w_sleep: 170, w_create: 190,
  ration: 40, apple: 6, creampie: 12, bag: 120, stethoscope: 70,
};
NH.SHOPKEEPER_NAMES = ['Grimble', 'Ottoline', 'Pemberly', 'Vasko', 'Tilda', 'Bramwell', 'Quince'];

// Random appearances (shuffled each new game)
NH.APPEARANCES = {
  potion: ['ruby', 'amber', 'smoky', 'milky', 'violet', 'emerald', 'glittering', 'murky', 'sky-blue', 'golden'],
  // made-up words, all our own
  scroll: ['ZORVAN TEK', 'OOLA BRISK', 'MUNDA REE', 'VEX OMBRA', 'HALDO PIX', 'SIRRAT VOO', 'GLIMMA KRON', 'TAVO NESH',
    'PELL ARDUN', 'QUIRRO FAX', 'NIMBUS ORT', 'DRAK ULLA', 'SPINDLE WOT', 'KESSRA BEL', 'OBLON VEY', 'FARRUM DUSK',
    'WILLO TANG', 'ZIM ZAZZA', 'BRUNNOK', 'ILLIA SEN', 'MORRO GAST', 'TIKKA LOOM', 'ESKAR VUL', 'GRAMBLE ON'],
  ring:   ['jade', 'opal', 'moonstone', 'obsidian', 'coral', 'topaz', 'garnet', 'amethyst', 'sapphire', 'pearl',
    'bronze', 'silver', 'copper', 'iron', 'bone', 'glass', 'rose quartz', 'lapis', 'malachite', 'amber',
    'ivory', 'tin', 'platinum', 'sunstone', 'hematite', 'peridot', 'citrine', 'starlight', 'braided wire', 'driftwood'],
  wand:   ['oak', 'crystal', 'bone', 'copper', 'ebony', 'willow', 'iron'],
};

// Colors for potion appearances (used by the 3D renderer)
NH.APPEARANCE_COLORS = {
  ruby: 0xff3355, amber: 0xffaa33, smoky: 0x8a8a99, milky: 0xf3efe6, violet: 0xa060ff, emerald: 0x33dd88,
  glittering: 0xfff2a8, murky: 0x5a5a3a, 'sky-blue': 0x66ccff, golden: 0xffd24a,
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
