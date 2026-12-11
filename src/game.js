// =============================================================
// game.js — the rules engine. Turns, items, monsters, and all the
// weird and wonderful interactions. No graphics code lives here:
// it only changes the game state and asks render.js / ui.js to show it.
// =============================================================
window.NH = window.NH || {};

// experience points needed for each level (up to level 30)
const XP_LEVELS = [0, 20, 40, 80, 160, 320, 640, 1280, 2560, 5120, 10000];
while (XP_LEVELS.length < 31) XP_LEVELS.push(XP_LEVELS[XP_LEVELS.length - 1] + 5000);
NH.XP_LEVELS = XP_LEVELS;
const SAVE_KEY = 'newhack.save.v1';

// ---------------------------------------------------------------
// New game setup
// ---------------------------------------------------------------
NH.newGame = (clsKey, name, opt = {}) => {
  const cls = NH.CLASSES[clsKey];
  // race, alignment and gender (see roles.js). Pick sensible defaults if not given.
  const race = opt.race && NH.RACES[opt.race] ? opt.race : 'human';
  const align = opt.align && NH.ALIGNS[opt.align] ? opt.align : cls.aligns[0];
  const gender = opt.gender || NH.pick(['male', 'female']);
  const appear = {};
  for (const c of ['potion', 'scroll', 'ring', 'wand', 'amulet']) {
    const keys = Object.keys(NH.ITEMS).filter(k => NH.ITEMS[k].cls === c && k !== 'amulet');
    const looks = NH.shuffle(NH.APPEARANCES[c]);
    keys.forEach((k, i) => (appear[k] = looks[i % looks.length]));
  }
  const G = {
    version: 5, turn: 1, depth: 1, levels: {}, nextId: 1, appear, known: { p_water: true, s_blank: true },   // water and blank paper look like what they are
    seenDefense: {}, messages: [], over: null,
    player: {
      name: name || 'Adventurer', cls: clsKey, race, align, gender, alignRec: 10, x: 0, y: 0, lvl: 1, xp: 0,
      hp: cls.startHp + NH.RACES[race].hp, maxHp: cls.startHp + NH.RACES[race].hp, pw: cls.startPw + NH.RACES[race].pw, maxPw: cls.startPw + NH.RACES[race].pw,
      stats: NH.validStats(clsKey, race, opt.stats) ? { ...opt.stats } : NH.suggestStats(clsKey, race), exer: {},   // point buy (roles.js)
      inv: [], wield: null, worn: {}, rings: [], amulet: null, statsMax: null, nutrition: 900, gold: clsKey === 'tourist' || clsKey === 'healer' ? cls.gold + NH.rn2(cls.gold) : cls.gold || 0, kills: 0,
      status: { confused: 0, hallu: 0, paralyzed: 0, stoning: 0, blind: 0, stunned: 0, mimicking: 0, glowHands: 0 },
      intr: {}, form: null, punished: false,
      luck: 0, prayerTimeout: 300, godAnger: 0, gifted: false, spells: (cls.spells || []).slice(),
    },
  };
  NH.G = G;
  NH.GOD = NH.GODS[align];
  const pl = G.player;
  pl.maxHp += NH.mod(pl.stats.tgh) * 2; pl.hp = pl.maxHp;
  pl.maxPw += Math.max(0, NH.mod(pl.stats.pow)) * 2; pl.pw = pl.maxPw;
  // starting kit
  for (const [key, opt] of cls.kit) {
    let k = key;
    if (key.startsWith('RANDOM_')) {
      const c = key.slice(7);
      k = NH.weighted(Object.keys(NH.ITEMS).filter(x => NH.ITEMS[x].cls === c && NH.ITEMS[x].freq > 0 && !(c === 'book' && G.player.spells.includes(NH.ITEMS[x].spell))).map(x => [x, NH.ITEMS[x].freq]));
    }
    if (NH.ITEMS[k].cls === 'book' && !G.player.spells.includes(NH.ITEMS[k].spell)) G.player.spells.push(NH.ITEMS[k].spell);   // you already know your starting book's spell
    const it = NH.makeItem(k, { buc: opt.buc ?? 0, ench: opt.ench ?? (NH.ITEMS[k].cls === 'ring' ? undefined : 0), qty: opt.qty });
    it.bucKnown = true; it.enchKnown = true; if (opt.known) G.known[k] = true;
    NH.addToInv(it);
    if (opt.wield) G.player.wield = it.id;
    if (opt.wear) G.player.worn[NH.ITEMS[k].slot] = it.id;
  }
  // powers from your race and role, and your starting skills
  for (const prop of NH.RACES[race].intr || []) pl.intr[prop] = true;
  NH.roleIntrinsics(1, true);
  NH.initSkills(pl);
  NH.enterLevel(1, 'start');
  NH.msg(`Welcome to New Hack, ${G.player.name} the ${NH.RACES[race].adj} ${cls.name}! ${NH.GOD} watches over you. Somewhere below waits the Shimmering Amulet.`, 'good');
  NH.msg('Tip: walk into monsters to attack. Press ? for controls.', 'info');
  return G;
};

NH.lvl = () => NH.G.levels[NH.G.depth];

// ---------------------------------------------------------------
// Abilities and the numbers that come from them
// ---------------------------------------------------------------
NH.mod = (score) => Math.floor((score - 10) / 2);   // 10 = average, every 2 points = +1
NH.derived = (famOverride) => {
  const p = NH.G.player, m = (k) => NH.mod(NH.stat(k)), w = NH.wielded();
  const ench = w && w.key !== 'corpse' ? w.ench : 0;
  const fam = famOverride || NH.weaponFamily(w);   // the skill being used (roles.js)
  const formAtk = p.form && !NH.canUseHands() ? (NH.MONSTERS[p.form].atk[0]?.dmg || '1d2') : null;
  return {
    ac: NH.playerAC(),
    hit: 1 + p.lvl + m('agi') + ench + p.luck + NH.ringBonus('hit') + NH.skillHit(fam),
    dmg: m('str') + NH.ringBonus('dmg') + NH.skillDmg(fam),
    weaponDice: formAtk || (w && w.key !== 'corpse' ? NH.ITEMS[w.key].dmg : NH.martialDice()),
    skill: fam,
    spell: m('pow'),
    spellHit: 1 + p.lvl + m('pow') * 2 + p.luck,                         // spells aim with Power, not Agility
    spellFail: NH.clamp(30 - m('pow') * 8 - p.lvl * 2 - (p.cls === 'wizard' ? 15 : 0) + (NH.invItem(p.worn.body) && ['plate', 'splint', 'chain', 'banded'].includes(NH.invItem(p.worn.body).key) ? 25 : 0), 0, 90),
    mentalDef: NH.clamp(40 + m('spi') * 10 + p.lvl * 2, 5, 95),
    reflex: NH.clamp((1 + m('prw') * 0.08) * NH.skillReflex(fam), 0.6, 1.8),
    dodge: NH.clamp((1 + m('agi') * 0.05) * (1 - 0.12 * (NH.burden ? NH.burden() : 0)), 0.5, 1.4),   // a heavy load makes dodging harder
    regen: Math.max(3, 20 - p.lvl - m('tgh')),
    pwRegen: Math.max(4, 12 - m('spi')),
    poisonRes: NH.has('poisonRes') ? 100 : NH.clamp(NH.stat('tgh') * 3, 0, 75),
  };
};
// Spirit save against mental effects
NH.mentalSave = () => NH.chance(NH.derived().mentalDef);
// Old saves from build 0.1 didn't have abilities yet
NH.migrate = (G) => {
  const p = G.player;
  if (!p.stats) p.stats = { ...NH.CLASSES[p.cls].stats };
  if (p.status.blind === undefined) p.status.blind = 0;
  // build 0.3: body powers, no more kitten
  p.intr = p.intr || {};
  if (p.status.telepathy) { p.intr.telepathy = true; delete p.status.telepathy; }
  for (const k of ['stunned', 'mimicking', 'glowHands']) p.status[k] = p.status[k] || 0;
  for (const L of Object.values(G.levels)) L.monsters = L.monsters.filter(m => NH.MONSTERS[m.key]);
  for (const it of p.inv) if (!NH.ITEMS[it.key]) it.key = 's_blank';
  for (const L of Object.values(G.levels)) L.items = L.items.filter(i => NH.ITEMS[i.key]);
  G.version = 3;
  // build 0.5: race, alignment, gender, skills and exercise
  if (!p.race) {
    p.race = 'human'; p.align = NH.CLASSES[p.cls].aligns[0]; p.gender = 'male'; p.alignRec = 10; p.exer = {};
    NH.initSkills(p); p.skillSlots = Math.max(0, p.lvl - 1);
  }
  NH.GOD = NH.GODS[p.align];
  G.known.s_blank = true;   // build 0.6.5: blank paper is always recognized
  G.version = 5;
  return G;
};
NH.msg = (text, kind) => { NH.G.messages.push({ text, kind: kind || 'plain', turn: NH.G.turn }); if (NH.G.messages.length > 80) NH.G.messages.shift(); NH.ui && NH.ui.onMessage && NH.ui.onMessage(); };

// ---------------------------------------------------------------
// Items
// ---------------------------------------------------------------
NH.makeItem = (key, opt = {}) => {
  const def = NH.ITEMS[key];
  const it = { id: NH.G.nextId++, key, qty: opt.qty || 1, buc: opt.buc ?? (NH.chance(10) ? -1 : NH.chance(10) ? 1 : 0), bucKnown: false, ench: opt.ench ?? 0, enchKnown: false };
  const depth = NH.G.depth || 1;
  // Blessed weapons and armor are always +1 or better, cursed ones always -1 or worse, uncursed ones +0.
  // Deeper floors roll bigger numbers (up to +/-4).
  if ((def.cls === 'weapon' || def.cls === 'armor') && opt.ench === undefined) it.ench = it.buc === 0 ? 0 : NH.rnd(Math.min(4, 1 + Math.floor(depth / 6))) * it.buc;
  if (def.stack && !opt.qty) it.qty = Math.ceil(def.stack / 2) + NH.rn2(def.stack);
  if (key === 'camera' || key === 'marker') it.charges = opt.charges ?? 10 + NH.rn2(30);
  if (key === 'pickaxe') it.uses = opt.uses ?? NH.pickUses();   // breaks after 10-20 digs (see NH.wearPick in powers.js)
  if (def.cls === 'ring' && def.ench && opt.ench === undefined) it.ench = it.buc < 0 ? -NH.rnd(3) : NH.rnd(3);
  if (def.cls === 'ring' && def.ench && opt.ench !== undefined && opt.ench === 0) it.ench = NH.rnd(2);
  if (def.cls === 'boulder') it.buc = 0;
  if (def.cls === 'wand') it.charges = opt.charges ?? (key === 'w_wish' ? 1 : key === 'w_create' ? 8 : key === 'w_dig' ? NH.pickUses() : 4 + NH.rn2(5));
  // blessed wands come with extra charges, cursed ones with fewer (a wand of wishing always has just 1)
  if (def.cls === 'wand' && opt.charges === undefined && key !== 'w_wish' && it.buc !== 0) it.charges = Math.max(1, it.charges + it.buc * (2 + NH.rn2(3)));
  if (def.cls === 'gold') { it.qty = opt.qty || (NH.rnd(30) + 10 * NH.G.depth); it.buc = 0; }
  if (key === 'corpse') { it.corpseOf = opt.corpseOf; it.age = NH.G.turn; it.buc = 0; }
  if (key === 'statue') it.corpseOf = opt.corpseOf;
  if (opt.artifact) it.artifact = opt.artifact;
  return it;
};
NH.ITEMS.statue = { cls: 'statue', name: 'statue', freq: 0 };

NH.itemName = (it, { article = true } = {}) => {
  const def = NH.ITEMS[it.key], G = NH.G;
  const bucWord = (it.bucKnown || NH.CLASSES[G.player.cls].seesBuc) && def.cls !== 'gold' ? (it.buc > 0 ? 'blessed ' : it.buc < 0 ? 'cursed ' : 'uncursed ') : '';
  const known = G.known[it.key];
  const plural = it.qty > 1;
  let base;
  switch (def.cls) {
    case 'weapon': case 'armor':
      base = (it.enchKnown ? (it.ench >= 0 ? '+' : '') + it.ench + ' ' : '') + (it.artifact ? `${def.name} named ${it.artifact}` : def.name + (plural ? 's' : '')); break;
    case 'tool': base = (def.looks && !known ? def.looks : def.name) + (it.key === 'bag' && it.contents && it.contents.length ? ` (${it.contents.length} inside)` : '') + ((it.key === 'camera' || it.key === 'marker') && it.chargesKnown ? ` (${it.charges} charges)` : ''); break;
    case 'amulet': if (it.key === 'amulet') return 'the Shimmering Amulet'; base = known ? `amulet of ${def.name}` : `${G.appear[it.key]} amulet`; break;
    case 'gem': base = known ? (def.real ? def.name + (plural ? 's' : '') : def.stone ? def.name : (plural ? def.name.replace('piece', 'pieces') : def.name)) : def.stone ? `gray stone${plural ? 's' : ''}` : `${def.color} gem${plural ? 's' : ''}`; break;
    case 'potion':
      if (it.key === 'p_water' && it.bucKnown && it.buc !== 0) return `${plural ? it.qty + ' potions' : (article ? 'a potion' : 'potion')} of ${it.buc > 0 ? 'holy' : 'unholy'} water`;
      base = known ? `potion${plural ? 's' : ''} of ${def.name}` : `${G.appear[it.key]} potion${plural ? 's' : ''}`; break;
    case 'scroll': base = known ? `scroll${plural ? 's' : ''} of ${def.name}` : `scroll${plural ? 's' : ''} labeled ${G.appear[it.key]}`; break;
    case 'ring': base = known ? `${def.ench && it.enchKnown ? (it.ench >= 0 ? '+' : '') + it.ench + ' ' : ''}ring of ${def.name}` : `${G.appear[it.key]} ring`; break;
    case 'boulder': return article ? 'a boulder' : 'boulder';
    case 'wand': base = (known ? `wand of ${def.name}` : `${G.appear[it.key]} wand`) + (it.chargesKnown ? ` (${it.charges} charges)` : ''); break;
    case 'food': base = it.key === 'corpse' ? `${NH.MONSTERS[it.corpseOf].name} corpse` : def.name + (plural ? 's' : ''); break;
    case 'book': base = `spellbook${plural ? 's' : ''} of ${def.name}`; break;
    case 'container': base = def.name + (it.lockKnown ? (it.locked ? ' (locked)' : it.broken ? ' (broken lock)' : ' (unlocked)') : '') + (it.looked && it.contents && !it.contents.length ? ' (empty)' : ''); break;
    case 'gold': return `${it.qty} gold piece${it.qty > 1 ? 's' : ''}`;
    case 'statue': return `statue of ${NH.an(NH.MONSTERS[it.corpseOf].name)}`;
    default: base = def.name;
  }
  let full = bucWord + base;
  if (it.unpaid) full += ` (unpaid, ${NH.price(it) * it.qty} gold)`;
  else if (it.forSale) full += ` (for sale, ${NH.price(it) * it.qty} gold)`;
  if (plural) return `${it.qty} ${full}`;

  return article ? NH.an(full) : full;
};

NH.price = (it) => NH.PRICES[it.key] || 5;
NH.invItem = (id) => NH.G.player.inv.find(i => i.id === id);
NH.wielded = () => NH.invItem(NH.G.player.wield);
NH.hasGloves = () => !!NH.G.player.worn.hands;
NH.ringOn = (key) => NH.G.player.rings.some(id => NH.invItem(id)?.key === key);  // is this exact ring on? (see NH.has in magic.js for powers)
NH.isWornOrWielded = (it) => { const p = NH.G.player; return p.wield === it.id || Object.values(p.worn).includes(it.id) || p.rings.includes(it.id) || p.amulet === it.id; };

const STACKABLE = ['potion', 'scroll', 'food', 'gold', 'gem'];
NH.STACKABLE = STACKABLE;
NH.addToInv = (it) => {
  const p = NH.G.player;
  if (NH.ITEMS[it.key].cls === 'gold') { p.gold += it.qty; return null; }
  if ((STACKABLE.includes(NH.ITEMS[it.key].cls) || it.key === 'dagger' || NH.ITEMS[it.key].stack) && it.key !== 'corpse') {
    const same = p.inv.find(o => o.key === it.key && o.buc === it.buc && o.bucKnown === it.bucKnown && (o.ench || 0) === (it.ench || 0) && !!o.unpaid === !!it.unpaid && (o.tinOf || '') === (it.tinOf || '') && (o.eggOf || '') === (it.eggOf || '') && !o.hatchAt && !it.hatchAt);
    if (same) { same.qty += it.qty; return same; }
  }
  const used = new Set(p.inv.map(i => i.letter));
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  it.letter = [...letters].find(l => !used.has(l)) || '?';
  p.inv.push(it);
  return it;
};
// remove one (or all) from inventory, returns the removed item
NH.takeFromInv = (it, count = 1) => {
  const p = NH.G.player;
  if (it.qty > count) { it.qty -= count; const copy = { ...it, id: NH.G.nextId++, qty: count }; delete copy.letter; return copy; }
  p.inv = p.inv.filter(i => i !== it);
  if (p.wield === it.id) p.wield = null;
  for (const s in p.worn) if (p.worn[s] === it.id) delete p.worn[s];
  p.rings = p.rings.filter(r => r !== it.id);
  if (p.amulet === it.id) p.amulet = null;
  delete it.letter;
  return it;
};
NH.itemsAt = (x, y) => NH.lvl().items.filter(i => i.x === x && i.y === y);
NH.placeItem = (it, x, y) => { it.x = x; it.y = y; NH.lvl().items.push(it); };

NH.randomItemKey = () => { const d = NH.G.depth || 1; return NH.weighted(Object.keys(NH.ITEMS).filter(k => NH.ITEMS[k].freq > 0 && (NH.ITEMS[k].minDepth || 0) <= d).map(k => [k, NH.ITEMS[k].freq])); };

NH.playerAC = () => {
  const p = NH.G.player; let ac = 10;
  for (const s in p.worn) { const a = NH.invItem(p.worn[s]); if (a) ac -= NH.ITEMS[a.key].ac + a.ench; }
  ac -= NH.ringBonus('ac');
  ac -= Math.max(0, NH.mod(NH.stat('agi')));
  if (p.form && !NH.canUseHands()) ac = Math.min(ac, NH.MONSTERS[p.form].ac);
  return ac;
};

// How "powerful" a weapon is. Stronger weapons make the attack minigame harder.
NH.weaponPower = (w) => {
  if (!w) return 0;
  if (w.key === 'corpse') return NH.MONSTERS[w.corpseOf].corpse?.stone ? 0.82 : 0.05;
  const def = NH.ITEMS[w.key];
  let power = NH.avgRoll(def.dmg || '1d2') + w.ench * 1.5 + (w.buc > 0 ? 1 : 0) + (w.artifact ? 10 : 0);
  return NH.clamp((power - 2) / 14, 0, 1);
};
NH.weaponFamily = (w) => (!w ? 'martial' : w.key === 'corpse' ? 'smashing' : NH.ITEMS[w.key].family || 'smashing');

// ---------------------------------------------------------------
// Monsters
// ---------------------------------------------------------------
NH.makeMonster = (key, x, y) => {
  const def = NH.MONSTERS[key];
  const hp = Math.max(1, NH.roll(def.hp));
  return { id: NH.G.nextId++, key, x, y, hp, maxHp: hp, energy: NH.rn2(12), sleep: 0, aware: false, pet: false };
};
NH.monAt = (x, y) => NH.lvl().monsters.find(m => m.x === x && m.y === y && m.hp > 0);
NH.isHostile = (m) => !m.pet && !m.peaceful;
NH.monName = (m, the = true) => {
  if (m.disguised && m.disguiseAs) return the ? 'the ' + NH.itemName(m.disguiseAs, { article: false }) : NH.itemName(m.disguiseAs);   // a mimic pretending to be an item
  if (m.disguised) return the ? 'the treasure chest' : 'a treasure chest';
  if (NH.vis && !m.pet && !NH.monVisible(m)) return 'it';
  const name = NH.G.player.status.hallu ? NH.pick(NH.HALLU_NAMES) : NH.MONSTERS[m.key].name;
  if (m.pet) return (m.named ? m.named + ' the ' : 'your ') + name;
  if (/^[A-Z]|^the /.test(name)) return name;   // bosses have their own names
  return (the ? 'the ' : NH.an('').trim() + ' ') + name;
};
NH.freeAdjacent = (x, y) => {
  for (const [dx, dy] of NH.shuffle(NH.DIR8)) {
    const nx = x + dx, ny = y + dy;
    if (NH.walkable(NH.lvl(), nx, ny) && !NH.monAt(nx, ny) && !(nx === NH.G.player.x && ny === NH.G.player.y)) return { x: nx, y: ny };
  }
  return null;
};
// Which part of the dungeon a floor is in: 0 = floors 1-5, 1 = 6-10, ... 4 = 21-25
NH.floorBand = (depth) => NH.clamp(Math.floor((depth - 1) / 5), 0, 4);
// How common a monster is on this floor.
// A monster with "floors": [a, b, c, d, e] says it directly for floors 1-5, 6-10, 11-15, 16-20, 21-25.
// Otherwise it's its "freq", but only on floors that suit its level
// (deeper floors and a stronger hero both bring tougher monsters).
NH.monsterWeight = (d, depth, heroLvl) => {
  if (Array.isArray(d.floors)) return Math.max(0, Number(d.floors[NH.floorBand(depth)]) || 0);
  const maxLvl = Math.floor((depth * 2 + heroLvl) / 3) + 1, minLvl = Math.max(0, Math.floor(depth / 4) - 1);
  return d.freq > 0 && d.lvl <= maxLvl && d.lvl >= minLvl ? d.freq : 0;
};
NH.randomMonsterKey = (depth) => {
  const banned = NH.G.banished || [], heroLvl = NH.G.player?.lvl || 1;
  let pool = Object.keys(NH.MONSTERS).filter(k => !banned.includes(k)).map(k => [k, NH.monsterWeight(NH.MONSTERS[k], depth, heroLvl)]).filter(([, w]) => w > 0);
  if (!pool.length) { const maxLvl = Math.floor((depth * 2 + heroLvl) / 3) + 1; pool = Object.keys(NH.MONSTERS).filter(k => NH.MONSTERS[k].freq > 0 && NH.MONSTERS[k].lvl <= maxLvl).map(k => [k, NH.MONSTERS[k].freq]); }
  return NH.weighted(pool);
};
NH.spawnRandomMonster = (awayFromPlayer = true) => {
  const L = NH.lvl(), p = NH.G.player;
  const key = NH.randomMonsterKey(NH.G.depth);
  const spot = NH.randomFloor(L, (x, y) => NH.monAt(x, y) || NH.boulderAt(x, y) || (awayFromPlayer && Math.abs(x - p.x) + Math.abs(y - p.y) < 8));
  const mon = NH.makeMonster(key, spot.x, spot.y);
  L.monsters.push(mon);
  // some monsters are asleep when you find them (sneak past with stealth!)
  if (NH.MONSTERS[key].mimic) { mon.disguised = true; }
  else if (awayFromPlayer === false && NH.chance(30)) { mon.sleep = 9999; mon.deep = true; }
  if (NH.MONSTERS[key].group) for (let i = 0; i < NH.rn2(3); i++) { const s = NH.freeAdjacent(spot.x, spot.y); if (s) L.monsters.push(NH.makeMonster(key, s.x, s.y)); }
};

// ---------------------------------------------------------------
// Levels
// ---------------------------------------------------------------
NH.enterLevel = (depth, how) => {
  const G = NH.G;
  // your pets always come with you to the new floor, wherever they are on this one
  const pets = how !== 'start' && G.levels[G.depth] ? G.levels[G.depth].monsters.filter(m => m.pet && m.hp > 0) : [];
  if (pets.length) G.levels[G.depth].monsters = G.levels[G.depth].monsters.filter(m => !pets.includes(m));
  G.depth = depth;
  if (!G.levels[depth]) {
    const L = NH.makeLevel(depth);
    L.clouds = []; L.detected = [];
    G.levels[depth] = L;
    for (let i = 0; i < 4 + Math.floor(depth * 0.6); i++) NH.spawnRandomMonster(false);
    for (let i = 0; i < 4 + NH.rn2(4); i++) { const s = NH.randomFloor(L); NH.placeItem(NH.makeItem(NH.randomItemKey()), s.x, s.y); }   // 4-7 items lying around per floor
    // a few boulders to push around in the corridors
    for (let i = 0; i < 1 + NH.rn2(3); i++) { const s = NH.randomFloor(L, (x, y) => NH.featureAt(L, x, y) || NH.itemsAt(x, y).length || NH.roomAt(L, x, y)?.shop); if (s) NH.placeItem(NH.makeItem('boulder'), s.x, s.y); }
    if (depth >= 2 && depth % 5 !== 0 && NH.chance(depth <= 5 ? 65 : 40)) NH.makeShop(L);
    if (NH.placeMimics) NH.placeMimics(L, depth);
    if (NH.placeContainers) NH.placeContainers(L, depth);   // chests and boxes (stuff.js)   // mimics hiding as items, in shops and out (life.js)
    if (NH.BOSSES[depth]) NH.placeBoss(L, depth);   // see powers.js
  }
  const L = G.levels[depth];
  // remove monsters that would spawn right on top of you
  const arrive = how === 'down' || how === 'start' ? L.features.find(f => f.type === 'upstairs') : how === 'up' ? L.features.find(f => f.type === 'downstairs') : null;
  const spot = arrive || NH.randomFloor(L);
  G.player.x = spot.x; G.player.y = spot.y; G.player.stuckTo = null;
  if (!L.clouds) L.clouds = []; if (!L.detected) L.detected = [];
  L.items = L.items.filter(i => !(i.key === 'boulder' && i.x === spot.x && i.y === spot.y));
  // nobody gets to ambush you right as you arrive
  for (const m of L.monsters) if (!m.pet && NH.dist(m, spot) < 5) { const s = NH.randomFloor(L, (x, y) => NH.monAt(x, y) || NH.dist({ x, y }, spot) < 7); m.x = s.x; m.y = s.y; }
  for (const pet of pets) {   // next to you if there's room, otherwise somewhere else on the floor
    const s = NH.freeAdjacent(spot.x, spot.y) || NH.randomFloor(L, (x, y) => NH.monAt(x, y) || (x === spot.x && y === spot.y));
    if (s) { pet.x = s.x; pet.y = s.y; L.monsters.push(pet); }
  }
  NH.render && NH.render.buildLevel && NH.render.buildLevel(L);
};

// ---------------------------------------------------------------
// Turn engine
// ---------------------------------------------------------------
NH.busy = false;
NH.vis = null;
NH.updateFov = () => {
  const p = NH.G.player;
  if (p.status.blind > 0) { NH.vis = new Uint8Array(NH.MAP_W * NH.MAP_H); NH.vis[NH.idx(p.x, p.y)] = 1; NH.lvl().seen[NH.idx(p.x, p.y)] = 1; return; }
  NH.vis = NH.computeFov(NH.lvl(), p.x, p.y, 8);
};
NH.canSee = (x, y) => NH.vis && NH.vis[NH.idx(x, y)] === 1;
// Telepathy: when blind you sense every mind on the floor, otherwise only nearby ones
NH.monVisible = (m) => {
  const p = NH.G.player, d = NH.dist(m, p);
  if (NH.has('telepathy') && (p.status.blind > 0 || d <= 8)) return true;
  if (p.status.mondet > 0) return true;   // potion of monster detection
  if (NH.has('warning') && !m.pet && !m.peaceful && d <= 6) return true;   // warning: you feel danger nearby
  if ((NH.MONSTERS[m.key].invisible || m.invis) && !NH.has('seeInvis')) return false;  // can't see invisible things
  return NH.canSee(m.x, m.y);
};

NH.refresh = () => { NH.updateFov(); NH.render && NH.render.sync(NH.G); NH.ui && NH.ui.refresh(); };

// Every player action goes through here. `fn` returns true if it used up a turn.
NH.act = async (fn) => {
  if (NH.busy || NH.G.over) return;
  NH.busy = true;
  try {
    const took = await fn();
    if (took && !NH.G.over) await NH.endTurn();
    while (!NH.G.over && NH.G.player.status.paralyzed > 0) {
      NH.refresh(); await NH.sleepMs(90);
      await NH.endTurn();
    }
  } catch (e) { console.error(e); NH.msg('Something went wrong: ' + e.message, 'bad'); }
  NH.busy = false;
  NH.refresh();
  if (!NH.G.over && (NH.G.turn % 5 === 0)) NH.save();
};
NH.sleepMs = (ms) => new Promise(r => setTimeout(r, ms));

NH.endTurn = async () => {
  const G = NH.G, p = G.player, L = NH.lvl();
  // 1. monsters move and collect attacks against you
  const pending = [];
  // with speed you sometimes get a free move before the monsters do
  if (NH.has('fast') && NH.chance(33) && NH.burden() < 2) { NH.refresh(); return; }
  for (const m of L.monsters.slice()) {
    if (m.hp <= 0) continue;
    m.energy += NH.MONSTERS[m.key].spd / (m.slow ? 2 : 1) * (NH.burdenSlow ? NH.burdenSlow() : 1);   // a heavy load slows you down (stuff.js)
    while (m.energy >= 12 && m.hp > 0 && !G.over) {
      m.energy -= 12;
      NH.monsterAct(m, pending);
    }
  }
  L.monsters = L.monsters.filter(m => m.hp > 0);
  NH.refresh();
  // 2. resolve the attacks (this is where the dodge minigame happens)
  if (pending.length) await NH.resolveMonsterAttacks(pending);
  if (G.over) return;
  if (NH.pendingTeleport) { NH.pendingTeleport = false; await NH.teleportPlayer(); }
  // 3. time passes
  G.turn++;
  p.nutrition -= NH.has('regen') ? 2 : 1;
  // Hunger warnings: one message each time you slip into a worse stage (checked by range, so
  // regeneration or a ring of hunger can't skip past them). 0 fine, 1 peckish, 2 hungry, 3 weak, 4 fainting.
  const hs = p.nutrition < 0 ? 4 : p.nutrition < 50 ? 3 : p.nutrition < 150 ? 2 : p.nutrition < 300 ? 1 : 0;
  if (hs > (p.hungerStage || 0)) NH.msg([, 'Your stomach rumbles. You should eat something soon.', 'You are HUNGRY! Eat something (e) before you get weak.', 'You feel WEAK from hunger! Eat now or you will start fainting!', 'You are FAINTING from hunger! Eat right away!'][hs], hs >= 2 ? 'bad' : 'warn');
  p.hungerStage = hs;
  if (p.nutrition < -200) return NH.die('starved to death');
  if (p.nutrition < 0 && NH.chance(10)) { NH.msg('You faint from lack of food.', 'bad'); p.status.paralyzed = Math.max(p.status.paralyzed, 3); }
  const D = NH.derived();
  if (p.hp < p.maxHp && NH.burden() < 2 && (NH.has('regen') || G.turn % D.regen === 0)) p.hp++;   // Stressed or worse: no healing
  NH.burdenTurn();
  if (p.pw < p.maxPw && G.turn % D.pwRegen === 0) p.pw++;
  if (p.status.blind > 0) { p.status.blind--; if (p.status.blind === 0) NH.msg('You can see again.', 'info'); }
  if (p.prayerTimeout > 0) p.prayerTimeout--;
  for (const k of ['confused', 'hallu']) if (p.status[k] > 0) { p.status[k]--; if (p.status[k] === 0) NH.msg(k === 'hallu' ? 'Everything looks so boring now.' : 'You feel less dizzy.', 'info'); }
  if (p.status.paralyzed > 0) { p.status.paralyzed--; if (p.status.paralyzed === 0) NH.msg('You can move again.', 'info'); }
  if (p.status.stoning > 0) {
    const lines = ['', 'Your skin is turning to grey stone.', 'You can barely bend your knees.', 'Your arms are hardening like clay.', 'Your joints feel gritty.'];
    p.status.stoning--;
    if (p.status.stoning === 0) return NH.die('turned to stone');
    NH.msg(lines[p.status.stoning] || 'You are slowing down.', 'bad');
  }
  await NH.magicTurn();
  if (G.over) return;
  if (NH.powersTurn) await NH.powersTurn();
  if (G.over) return;
  if (NH.lifeTurn) await NH.lifeTurn();   // eggs hatching, jelly cubes, stray dogs (life.js)
  if (G.over) return;
  NH.lvl().items = NH.lvl().items.filter(i => !(i.key === 'corpse' && G.turn - i.age > 250 && !NH.MONSTERS[i.corpseOf].corpse?.neverRots));
  if (NH.chance(NH.has('aggravate') ? 3 : 1.4)) NH.spawnRandomMonster(true);
};

// What one monster does on its move
NH.monsterAct = (m, pending) => {
  const G = NH.G, p = G.player, L = NH.lvl(), def = NH.MONSTERS[m.key];
  // sleeping monsters may wake up when you come close (unless you are stealthy)
  if (m.sleep > 0) {
    const wake = NH.has('aggravate') || (m.deep && !NH.has('stealth') && NH.dist(m, p) <= 3 && NH.chance(30));
    if (wake) { m.sleep = 0; m.deep = false; } else { m.sleep--; return; }
  }
  if (m.disguised) return; // mimics sit still, pretending to be treasure
  if (m.blind > 0) m.blind--;
  // changelings keep switching shapes (unless you wear protection from shape changers)
  if (def.shifter || m.trueKey) {
    if (NH.has('shapeProt')) { if (m.trueKey && m.key !== m.trueKey) { m.key = m.trueKey; if (NH.canSee(m.x, m.y)) NH.msg(`The ${NH.MONSTERS[m.key].name} is forced back into its true shape!`, 'info'); } }
    else if (NH.chance(10)) {
      m.trueKey = m.trueKey || m.key;
      const pool = Object.keys(NH.MONSTERS).filter(k => !NH.MONSTERS[k].boss && !['shopkeeper', 'waterspirit'].includes(k) && NH.MONSTERS[k].lvl <= NH.MONSTERS[m.trueKey].lvl + 2);
      const was = NH.MONSTERS[m.key].name; m.key = NH.pick(pool);
      if (NH.canSee(m.x, m.y)) NH.msg(`The ${was} melts and reshapes into ${NH.an(NH.MONSTERS[m.key].name)}!`, 'warn');
      return;
    }
  }
  // treasure runners: once you spot one, the clock starts. Too slow and it vanishes for good.
  if (def.vanishAfter && !m.pet) {
    if (m.vanishAt == null && NH.canSee(m.x, m.y) && NH.dist(m, p) <= 12) {
      m.vanishAt = G.turn + def.vanishAfter;
      NH.msg(`${NH.cap(NH.monName(m))} spots you and starts to shimmer. Catch it in ${def.vanishAfter} turns or it's gone!`, 'warn');
    }
    if (m.vanishAt != null && G.turn >= m.vanishAt) {
      if (NH.canSee(m.x, m.y)) NH.msg(`${NH.cap(NH.monName(m))} vanishes with a pop, taking its treasure with it!`, 'bad');
      NH.render && NH.render.fx('death', { x: m.x, y: m.y, color: def.color });
      for (const it of m.stolen || []) NH.placeItem(it, m.x, m.y);   // it drops anything it stole from you
      // it can leave some gold behind: base gold x dungeon level (if goldByDepth) x how hurt it was x vanishGold%
      if (def.vanishGold > 0 && m.maxHp > 0) {
        const hurt = Math.min(1, Math.max(0, (m.maxHp - m.hp) / m.maxHp));
        let gold = 0;
        for (const d of NH.lootOf(def)) if (d && d.item === 'gold' && NH.chance(d.chance ?? 100)) gold += NH.lootQty(d.qty);
        gold = Math.floor(gold * NH.goldDepthTimes(def) * hurt * def.vanishGold / 100);
        if (gold > 0) { NH.placeItem(NH.makeItem('gold', { qty: gold }), m.x, m.y); if (NH.canSee(m.x, m.y)) NH.msg(`It drops ${gold} gold as it goes!`, 'good'); }
      }
      m.hp = 0; m.vanished = true;
      return;
    }
  }
  if (m.pet) return NH.petAct(m);
  if (NH.monsterSpecial && NH.monsterSpecial(m)) return;   // regenerating, summoning, shrieking, digging... (powers.js)
  if (m.peaceful && !NH.has('conflict')) return; // shopkeepers mind their shop
  if (NH.has('aggravate')) m.aware = true;
  // conflict: monsters attack whatever is next to them, including each other
  if (NH.has('conflict') && NH.chance(60)) {
    const foe = L.monsters.find(o => o !== m && o.hp > 0 && NH.dist(o, m) === 1);
    if (foe) return NH.monsterFight(m, foe);
  }
  if (m.confused > 0) { m.confused--; const [dx, dy] = NH.pick(NH.DIR8); return NH.stepMonster(m, dx, dy); }
  if (m.flee > 0 || (NH.itemsAt(p.x, p.y).some(i => i.key === 's_scare') && !def.boss && m.key !== 'shopkeeper' && NH.dist(m, p) <= 2)) {
    if (m.flee > 0) m.flee--;
    return NH.stepMonster(m, Math.sign(m.x - p.x), Math.sign(m.y - p.y), true);
  }
  if (def.erratic && NH.chance(40)) { const [dx, dy] = NH.pick(NH.DIR8); return NH.stepMonster(m, dx, dy); }
  if (def.blinks && m.aware && NH.chance(12)) { const s = NH.freeAdjacent(p.x, p.y); if (s) { m.x = s.x; m.y = s.y; if (NH.canSee(m.x, m.y)) NH.msg(`${NH.cap(NH.monName(m))} blinks right next to you!`, 'warn'); return; } }
  if (m.blind > 0) { if (NH.dist(m, p) === 1 && NH.chance(50)) { for (const atk of def.atk) pending.push({ mon: m, atk }); return; } const [dx, dy] = NH.pick(NH.DIR8); return NH.stepMonster(m, dx, dy); }
  const d = NH.dist(m, p);
  const sees = NH.canSee(m.x, m.y) && d <= 12 && (!NH.has('invis') || NH.chance(20));
  if (sees) m.aware = true;
  if (d === 1) {
    if (def.atk.length === 0) return; // floating eyes just float there
    if (m.peaceful) NH.angerPeaceful(m);
    if (NH.wardAt(p.x, p.y) && !def.noWard && !def.boss) {
      if (!m.scaredMsg) { NH.msg(`${NH.cap(NH.monName(m))} turns away from the glowing ward!`, 'good'); m.scaredMsg = true; }
      return NH.stepMonster(m, -Math.sign(p.x - m.x), -Math.sign(p.y - m.y), true);
    }
    for (const atk of def.atk) pending.push({ mon: m, atk });
    return;
  }
  if (m.aware) {
    const path = NH.findPath(L, m, p, (x, y) => !!NH.monAt(x, y) || !!NH.boulderAt(x, y));
    if (path && path.length) {
      const step = path[0];
      if (def.orthogonal && step.x !== m.x && step.y !== m.y) return NH.stepMonster(m, Math.sign(step.x - m.x), 0) || NH.stepMonster(m, 0, Math.sign(step.y - m.y));
      if (!(step.x === p.x && step.y === p.y)) return NH.stepMonster(m, step.x - m.x, step.y - m.y);
    }
  } else if (NH.chance(40)) {
    const [dx, dy] = NH.pick(def.orthogonal ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : NH.DIR8);
    NH.stepMonster(m, dx, dy);
  }
};
NH.stepMonster = (m, dx, dy, flee) => {
  const G = NH.G, L = NH.lvl();
  const tryStep = (sx, sy) => {
    const nx = m.x + sx, ny = m.y + sy;
    if ((sx || sy) && NH.walkable(L, nx, ny) && !NH.monAt(nx, ny) && !NH.boulderAt(nx, ny) && !(nx === G.player.x && ny === G.player.y)) { m.x = nx; m.y = ny; return true; }
    return false;
  };
  if (tryStep(dx, dy)) return true;
  if (flee) for (const [a, b] of NH.shuffle(NH.DIR8)) if (NH.dist({ x: m.x + a, y: m.y + b }, G.player) > 1 && tryStep(a, b)) return true;
  return false;
};

// One monster attacks another (pets and conflict)
NH.monsterFight = (m, foe) => {
  const atk = NH.MONSTERS[m.key].atk[0];
  if (!atk || atk.dmg === '0d0') return;
  if (10 + NH.MONSTERS[foe.key].ac + NH.MONSTERS[m.key].lvl > NH.rnd(20)) {
    foe.hp -= Math.max(1, NH.roll(atk.dmg));
    if (NH.canSee(foe.x, foe.y)) NH.msg(`${NH.cap(NH.monName(m))} ${atk.verb.replace(' you', '').replace(' at you', '')} ${NH.monName(foe)}.`, 'plain');
    if (foe.hp <= 0) NH.killMonster(foe, false);
  }
};

// Your pet (from a scroll of taming): fights monsters next to it, otherwise follows you around
NH.petAct = (m) => {
  const G = NH.G, p = G.player, L = NH.lvl();
  const def = NH.MONSTERS[m.key];
  // Who's worth fighting: hostile, not too much stronger, and not something that's dangerous to touch
  const fair = (o) => NH.isHostile(o) && o.hp > 0 && NH.MONSTERS[o.key].lvl <= def.lvl + 3 && !NH.MONSTERS[o.key].touchStone && !NH.MONSTERS[o.key].passiveParalyze;
  // Monsters right next to you come first: your pet protects you
  const near = L.monsters.filter(o => fair(o) && NH.dist(o, m) === 1).sort((a, b) => NH.dist(a, p) - NH.dist(b, p));
  const foe = near[0];
  if (foe) {
    // a pet uses all of its attacks (bite AND claw), and hits more often as it levels up
    for (const atk of def.atk) {
      if (foe.hp <= 0 || !atk.dmg || atk.dmg === '0d0') continue;
      if (10 + NH.MONSTERS[foe.key].ac + 2 + Math.floor(def.lvl / 2) > NH.rnd(20)) {
        foe.hp -= Math.max(1, NH.roll(atk.dmg) + Math.floor(def.lvl / 3));
        foe.aware = true;
        if (NH.canSee(foe.x, foe.y)) NH.msg(`Your ${def.name} ${atk.verb.replace(' at you', '').replace(' you', '')} ${NH.monName(foe)}.`, 'plain');
        if (foe.hp <= 0) { NH.killMonster(foe, false); NH.petGrow && NH.petGrow(m, foe); }
      }
    }
    return;
  }
  // Charge! Run at a fair fight within 6 squares, as long as it doesn't drag the pet far from you.
  const target = L.monsters.filter(o => fair(o) && NH.dist(o, m) <= 6 && NH.dist(o, p) <= 8 && NH.canSee(o.x, o.y)).sort((a, b) => (NH.dist(a, p) - NH.dist(b, p)) || (NH.dist(a, m) - NH.dist(b, m)))[0];
  if (target) {
    const dx = Math.sign(target.x - m.x), dy = Math.sign(target.y - m.y);
    if (NH.stepMonster(m, dx, dy) || (dx && NH.stepMonster(m, dx, 0)) || (dy && NH.stepMonster(m, 0, dy))) return;
  }
  const d = NH.dist(m, p);
  let best = null, bestScore = 1e9;
  for (const [dx, dy] of NH.shuffle(NH.DIR8)) {
    const nx = m.x + dx, ny = m.y + dy;
    if (!NH.walkable(L, nx, ny) || NH.monAt(nx, ny) || (nx === p.x && ny === p.y)) continue;
    const carrying = m.stolen && m.stolen.length;
    let score = d > (carrying ? 1 : 3) ? NH.dist({ x: nx, y: ny }, p) * 10 : NH.rn2(10);
    // pets like to sniff out items (see fetching in life.js), and bring them back to you
    if (!carrying && d <= 5 && NH.itemsAt(nx, ny).some(i => i.key !== 'corpse' && !['boulder', 'statue'].includes(NH.ITEMS[i.key].cls))) score -= 12;
    const cursed = NH.itemsAt(nx, ny).find(i => i.buc < 0);
    if (cursed) score += NH.chance(70) ? 100 : 0;
    if (score < bestScore) { bestScore = score; best = { x: nx, y: ny, cursed }; }
  }
  if (best) {
    m.x = best.x; m.y = best.y;
    if (best.cursed && NH.canSee(best.x, best.y)) NH.msg(`Your ${NH.MONSTERS[m.key].name} moves only reluctantly over ${NH.itemName(best.cursed)}.`, 'warn');
  }
};

// Monster attacks: decide which ones play the dodge minigame
NH.resolveMonsterAttacks = async (pending) => {
  const G = NH.G, p = G.player;
  // monsters that can't see you swing at empty air a lot
  if (NH.has('displace')) pending = pending.filter(a => { if (NH.chance(25)) { NH.msg(`${NH.cap(NH.monName(a.mon))} attacks your displaced image.`, 'plain'); return false; } return true; });
  if (NH.has('invis')) pending = pending.filter(a => { if (NH.chance(40)) { NH.msg(`${NH.cap(NH.monName(a.mon))} swings wildly and misses you.`, 'plain'); return false; } return true; });
  if (!pending.length) return;
  // Danger check: if one monster's attacks this turn could take half your HP or more, you always get to dodge.
  const worst = {};   // monster id -> most damage its pending attacks could do if every swing hit
  for (const a of pending) worst[a.mon.id] = (worst[a.mon.id] || 0) + NH.maxDice(a.atk.dmg) + (a.mon.dmgBonus || 0);
  const deadly = (a) => worst[a.mon.id] >= p.hp / 2;
  // You dodge every attack yourself, unless Simple combat is on (V): then weaker monsters you've met before are rolled for you.
  const needsGame = (a) => !G.simpleCombat || !G.seenDefense[a.mon.key] || NH.MONSTERS[a.mon.key].lvl >= p.lvl || deadly(a);
  const gameAttacks = p.status.paralyzed > 0 ? [] : pending.filter(needsGame);
  const autoAttacks = pending.filter(a => !gameAttacks.includes(a));
  // Skipped dodges: each attack gets one swing, rolled vs your armor. Fast monsters
  // already act more often (see the energy loop), so speed isn't counted twice here.
  // (a monster that stole and vanished, or got moved away, doesn't get to finish its other attacks)
  const gone = (a) => a.mon.hp <= 0 || NH.dist(a.mon, p) > 1 || G.levels[G.depth].monsters.indexOf(a.mon) < 0;
  for (const a of autoAttacks) {
    if (G.over || gone(a)) continue;
    const swings = 1;
    const log = [];
    for (let k = 0; k < swings; k++) if (10 + NH.playerAC() + NH.MONSTERS[a.mon.key].lvl > NH.rnd(20)) log.push(false);
    if (log.length) NH.applyHits(a.mon, a.atk, log); else NH.msg(`${NH.cap(NH.monName(a.mon))} misses.`, 'plain');
  }
  if (gameAttacks.length && !G.over) {
    const fresh = [...new Set(gameAttacks.filter(a => !G.seenDefense[a.mon.key]).map(a => a.mon.key))];
    if (fresh.length) NH.msg(`New enemy: ${fresh.map(k => NH.MONSTERS[k].name).join(', ')}! Dodge its attacks!`, 'warn');
    const ac = NH.playerAC();
    const result = await NH.mini.defend({
      attacks: gameAttacks.map(a => ({ pattern: a.atk.pattern || NH.MONSTERS[a.mon.key].pattern,   // each attack can have its own pattern (pattern:rain in the fun file)
      lvl: NH.MONSTERS[a.mon.key].lvl, spd: NH.MONSTERS[a.mon.key].spd, avg: NH.avgDice(a.atk.dmg), label: `${NH.MONSTERS[a.mon.key].name} ${a.atk.verb.replace(' at you', '')}${a.atk.dmg !== '0d0' ? ` (${NH.avgDice(a.atk.dmg)} each)` : ''}`, color: NH.MONSTERS[a.mon.key].color, stone: !!a.atk.stone })),
      hitbox: NH.clamp(9 - (10 - ac) * 0.45, 3.5, 11),
      speed: NH.derived().dodge,
      shield: !!p.worn.shield,
    });
    gameAttacks.forEach((a, i) => {
      G.seenDefense[a.mon.key] = true;
      if (G.over || gone(a)) return;
      const log = result.hitLog ? result.hitLog[i] : result.hits[i] ? [result.blocked[i]] : [];
      if (log.length) NH.applyHits(a.mon, a.atk, log);
      else { NH.msg(`You dodge ${NH.monName(a.mon)}${a.atk.stone ? "'s hiss" : "'s attack"}!`, 'good'); NH.exercise('agi', 1); }
    });
  }
};

// Average of a dice string like "2d6" (= 7), used to label dodge attacks
NH.maxDice = (d) => { const m = /^(\d+)d(\d+)([+-]\d+)?/.exec(d || ''); return m ? +m[1] * +m[2] + (+m[3] || 0) : 0; };
NH.avgDice = (d) => { const m = /^(\d+)d(\d+)/.exec(d || ''); return m ? Math.round(+m[1] * (+m[2] + 1) / 2) : 0; };

// Several hits from one attack (one per projectile that hit you in the dodge game).
// The first hit does everything the attack can do (poison, stealing, stoning...).
// Every extra hit does the attack's damage again.
NH.applyHits = (m, atk, log) => {
  NH.monsterHits(m, atk, log[0]);
  if (log.length < 2 || NH.G.over || atk.dmg === '0d0' || atk.steal || atk.stealGold || atk.stone) return;
  if ((atk.fire && NH.has('fireRes')) || (atk.cold && NH.has('coldRes')) || (atk.shock && NH.has('shockRes'))) return;
  let total = 0;
  for (const b of log.slice(1)) { let d = Math.max(1, NH.roll(atk.dmg) + (m.dmgBonus || 0)); if (b) d = Math.ceil(d / 2); total += d; }
  NH.msg(`${NH.cap(NH.monName(m))} hits you ${log.length - 1} more time${log.length > 2 ? 's' : ''} for ${total} damage!`, 'bad');
  NH.hurtPlayer(total, `killed by ${NH.MONSTERS[m.key].unique ? NH.MONSTERS[m.key].name : NH.an(NH.MONSTERS[m.key].name)}`);
};

NH.monsterHits = (m, atk, blocked) => {
  const G = NH.G, p = G.player;
  const name = NH.cap(NH.monName(m));
  if (atk.steal) return NH.nymphSteal(m);
  if (atk.stealGold) {
    if (p.gold <= 0) { NH.msg(`${name} pats your empty purse and sighs.`, 'plain'); return; }
    const take = Math.max(1, Math.ceil(p.gold / 2)); p.gold -= take; m.gold = (m.gold || 0) + take;
    NH.msg(`${name} snatches ${take} gold and blinks away, cackling!`, 'bad');
    const s = NH.randomFloor(NH.lvl(), (x, y) => NH.monAt(x, y)); m.x = s.x; m.y = s.y; m.aware = false; m.flee = 30;
    return;
  }
  if (atk.stone) {
    if (/stares/.test(atk.verb) && (p.status.blind > 0)) { NH.msg(`${name} stares at you, but you can't see it. Phew!`, 'good'); return; }
    if (/stares/.test(atk.verb) && NH.has('reflect')) { NH.msg(`${name} stares at you... and sees its own reflection! It turns to stone!`, 'good'); NH.killMonster(m, true, 'stone'); return; }
    if (!p.status.stoning) { p.status.stoning = 5; NH.msg(`${name} hisses at you! You are slowing down...`, 'bad'); NH.msg('(Pray, or eat a lizard corpse, quickly!)', 'warn'); }
    return;
  }
  // breath attacks and stares bounce off an amulet of reflection
  if ((/breathes|stares/.test(atk.verb)) && NH.has('reflect')) {
    NH.msg(`${name} ${atk.verb}! But it reflects off your amulet!`, 'good'); NH.G.known.a_reflect = true;
    if (atk.stone) { NH.msg(`${name} sees its own reflection and turns to stone!`, 'good'); NH.killMonster(m, true, 'stone'); }
    return;
  }
  if (NH.monsterHitsMore && NH.monsterHitsMore(m, atk)) return;   // spells, nurses, rust, level drain... (powers.js)
  let dmg = atk.dmg === '0d0' ? 0 : Math.max(1, NH.roll(atk.dmg) + (m.dmgBonus || 0));   // some monsters (shopkeepers) hit extra hard
  if (blocked) dmg = Math.ceil(dmg / 2);
  NH.msg(`${name} ${atk.verb}!${blocked ? ' Your shield takes half the blow.' : ''}`, 'bad');
  // elements: fire, frost and lightning hurt unless you resist them
  for (const [el, res, word] of [['fire', 'fireRes', "The fire doesn't feel hot!"], ['cold', 'coldRes', "The frost doesn't feel cold!"], ['shock', 'shockRes', 'The shock tingles harmlessly.']]) {
    if (atk[el] && NH.has(res)) { NH.msg(word, 'good'); return; }
  }
  if (atk.stick && !p.stuckTo) { p.stuckTo = m.id; NH.msg(`You are stuck to ${NH.monName(m)}!`, 'warn'); }
  if (atk.sleepy && NH.chance(50)) { if (NH.paralyze(NH.rnd(5) + 2, 'sleep')) NH.msg('You fall asleep!', 'bad'); }
  if (atk.hallu && !NH.mentalSave()) { p.status.hallu += 30; NH.msg('The colors! The colors!', 'info'); }
  if (atk.teleport && NH.chance(50)) { NH.msg('Your position suddenly seems very uncertain...', 'warn'); NH.pendingTeleport = true; }
  if (atk.poison && NH.chance(33)) { if (NH.has('poisonRes') || NH.chance(NH.derived().poisonRes)) NH.msg('The poison doesn\'t seem to affect you. Tough!', 'good'); else { dmg += NH.rnd(6); NH.msg('The bite was poisoned!', 'bad'); } }
  if (dmg > 0) NH.hurtPlayer(dmg, `killed by ${NH.MONSTERS[m.key].unique ? NH.MONSTERS[m.key].name : NH.an(NH.MONSTERS[m.key].name)}`);
};

NH.hurtPlayer = (dmg, cause) => {
  const p = NH.G.player;
  p.hp -= dmg;
  NH.render && NH.render.fx('playerHurt', { dmg });
  if (p.hp <= 0 && p.form) { NH.revertForm(); return; }  // your monster body dies, you pop back out
  if (p.hp <= 0) NH.die(cause);
};

NH.nymphSteal = (m) => {
  const p = NH.G.player;
  const choices = p.inv.filter(i => !Object.values(p.worn).includes(i.id) || i.id === p.worn.shield);
  if (!choices.length) { NH.msg(`${NH.cap(NH.monName(m))} finds nothing worth stealing and pouts.`, 'plain'); return; }
  const it = NH.pick(choices);
  const stolen = NH.takeFromInv(it, it.qty);
  m.stolen = (m.stolen || []).concat(stolen);
  NH.msg(`${NH.cap(NH.monName(m))} stole ${NH.itemName(stolen)} and vanishes with a giggle!`, 'bad');
  const s = NH.randomFloor(NH.lvl(), (x, y) => NH.monAt(x, y)); m.x = s.x; m.y = s.y; m.aware = false;
};

NH.killMonster = (m, byPlayer, how) => {
  const G = NH.G, p = G.player, def = NH.MONSTERS[m.key];
  m.hp = 0;
  if (how === 'stone') NH.placeItem(NH.makeItem('statue', { corpseOf: m.key }), m.x, m.y);
  else if (!def.boss && m.key !== 'waterspirit' && NH.chance(def.corpseChance ?? (def.corpse?.stone || def.corpse?.cureStone || def.corpse?.telepathy ? 100 : 55))) { const c = NH.makeItem('corpse', { corpseOf: m.key }); if (def.revives) c.revive = NH.G.turn + 15 + NH.rn2(30); NH.placeItem(c, m.x, m.y); }
  if (m.gold) NH.placeItem(NH.makeItem('gold', { qty: m.gold }), m.x, m.y);
  if (NH.onMonsterDeath) NH.onMonsterDeath(m, how);   // explosions, trolls, loot, bosses (powers.js)
  if (p.stuckTo === m.id) p.stuckTo = null;
  for (const it of m.stolen || []) NH.placeItem(it, m.x, m.y);
  if (m.key === 'shopkeeper') {
    NH.placeItem(NH.makeItem('gold', { qty: 400 + NH.rn2(400) }), m.x, m.y);
    const shop = NH.lvl().rooms.find(r => r.shop && r.shop.keeper === m.id);
    if (shop) { shop.shop.dead = true; for (const it of NH.lvl().items) if (it.forSale) delete it.forSale; for (const it of G.player.inv) delete it.unpaid; }
  }
  NH.render && NH.render.fx('death', { x: m.x, y: m.y, color: def.color, stone: how === 'stone' });
  if (byPlayer) {
    p.kills++;
    // your god cares who you kill (roles.js)
    if (def.human && m.key === 'shopkeeper' && p.align !== 'chaotic') { NH.msg('You murderer!', 'bad'); p.luck -= 2; NH.adjAlign(-10); }
    else if (!m.peaceful && !m.pet) NH.adjAlign(1);
    NH.msg(how === 'stone' ? `${NH.cap(NH.monName(m))} turns to stone!` : `You kill ${NH.monName(m)}!`, 'good');
    NH.gainXp(def.xp + def.lvl * def.lvl);
  } else if (NH.canSee(m.x, m.y)) NH.msg(`${NH.cap(NH.monName(m))} is killed!`, 'plain');
};

NH.gainXp = (n) => {
  const p = NH.G.player, cls = NH.CLASSES[p.cls];
  p.xp += n;
  while (p.lvl < XP_LEVELS.length - 1 && p.xp >= XP_LEVELS[p.lvl]) {
    p.lvl++;
    const hp = Math.max(1, NH.rnd(cls.hpDie) + NH.mod(p.stats.tgh) + NH.rn2((NH.RACES[p.race || 'human'].hp || 1) + 1));
    p.maxHp += hp; p.hp += hp;
    const pw = Math.max(0, (p.cls === 'wizard' ? NH.rnd(4) + 1 : NH.rnd(2)) + Math.max(0, NH.mod(NH.stat('pow'))));   // Power = more magic per level
    p.maxPw += pw; p.pw += pw;
    const oldRank = NH.rankTitle({ ...p, lvl: p.lvl - 1 });
    NH.msg(`You feel more experienced! You are now level ${p.lvl}.${NH.rankTitle(p) !== oldRank ? ` You are now known as ${NH.an(NH.rankTitle(p))}!` : ''}`, 'good');
    // abilities don't go up from levels: they grow by exercise (roles.js). You get a skill slot instead.
    p.skillSlots = (p.skillSlots || 0) + 1;
    if (Object.keys(p.skills || {}).some(NH.canAdvance)) NH.msg('You feel more confident in your skills. (Press X to train them.)', 'good');
    NH.roleIntrinsics(p.lvl);
    NH.render && NH.render.fx('levelup', {});
  }
};

NH.die = (cause) => {
  const G = NH.G;
  if (G.over) return;
  if (NH.lifeSave && NH.lifeSave(cause)) return;   // amulet of life saving!
  G.player.hp = Math.min(G.player.hp, 0);
  G.over = { won: false, cause, depth: G.depth, turn: G.turn, lvl: G.player.lvl, gold: G.player.gold, kills: G.player.kills };
  NH.msg(`You die... (${cause})`, 'bad');
  NH.clearSave();
  NH.refresh();
  NH.ui && NH.ui.showEnd(G.over);
};

NH.wardAt = (x, y) => NH.lvl().engravings.find(e => e.x === x && e.y === y && e.text.toUpperCase().includes(NH.WARD_WORD));
// (teleporting lives in magic.js)

// ---------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------
NH.doMove = async (dx, dy) => {
  const G = NH.G, p = G.player, L = NH.lvl();
  if (NH.burden() >= 5) { NH.msg('You collapse under your load. Drop something!', 'bad'); return false; }
  if ((p.status.confused && NH.chance(40)) || p.status.stunned > 0) [dx, dy] = NH.pick(NH.DIR8);
  const nx = p.x + dx, ny = p.y + dy;
  const m = NH.monAt(nx, ny);
  // stuck to a lichen or mimic? you can only fight it
  const holder = p.stuckTo && NH.lvl().monsters.find(o => o.id === p.stuckTo && o.hp > 0 && NH.dist(o, p) === 1);
  if (!holder) p.stuckTo = null;
  if (holder && m !== holder) { NH.msg(`You can't get away from ${NH.monName(holder)}!`, 'warn'); return true; }
  if (m && m.disguised) { const was = NH.monName(m).replace(/ \(.*\)$/, ''); m.disguised = false; m.aware = true; m.sleep = 0; p.stuckTo = m.id; NH.msg(`Wait! ${NH.cap(was)} is a mimic! You are stuck to it!`, 'bad'); return true; }
  if (m && m.pet) { m.x = p.x; m.y = p.y; p.x = nx; p.y = ny; NH.msg(`You swap places with your ${NH.MONSTERS[m.key].name}.`, 'plain'); NH.afterStep(); return true; }
  if (m && m.peaceful) {
    if (!await NH.ui.confirm(`Really attack ${NH.monName(m)}?`)) return false;
    NH.angerPeaceful(m);
  }
  if (m) { await NH.playerAttack(m); return true; }
  // caught in a bear trap, pit or web? struggling takes your turn (traps.js)
  if (NH.trapStuck && NH.trapStuck()) return true;
  if (!NH.walkable(L, nx, ny)) { if (p.status.confused || p.status.stunned) { NH.msg('You bump into the wall. Ow.', 'plain'); return true; } return false; }
  const b = NH.boulderAt(nx, ny);
  if (b && !NH.pushBoulder(b, dx, dy)) return false;
  // walking onto a trap you know about? ask first (unless you're floating, or confused)
  const known = NH.knownTrapAt && NH.knownTrapAt(nx, ny);
  if (known && !NH.floating() && !p.status.confused && !p.status.stunned && !await NH.ui.confirm(`Really step onto that ${NH.trapName(known)}?`)) return false;
  const before = NH.shopAt(p.x, p.y);
  if (NH.has('invis') && !before && NH.shopAt(nx, ny)) {
    const k = NH.shopkeeperOf(NH.shopAt(nx, ny));
    if (k && k.peaceful) { NH.msg('"Invisible customers are not welcome!" A hand pushes you back out.', 'warn'); return false; }
  }
  p.x = nx; p.y = ny;
  NH.shopStep(before, NH.shopAt(p.x, p.y));
  NH.afterStep();
  if (NH.stepOnTrap) await NH.stepOnTrap();   // traps.js
  if (NH.G.over) return true;
  // dragging an iron ball is slow work
  if ((p.punished || p.inv.some(i => i.key === 'loadstone')) && NH.chance(40)) { if (NH.chance(25)) NH.msg('You drag the heavy iron ball along. Clank, clank.', 'plain'); await NH.endTurn(); }
  return true;
};
NH.afterStep = () => {
  const p = NH.G.player;
  const here = NH.itemsAt(p.x, p.y);
  const f = NH.featureAt(NH.lvl(), p.x, p.y);
  const e = NH.lvl().engravings.find(en => en.x === p.x && en.y === p.y);
  if (f) {
    const names = { upstairs: 'There is a staircase up here.', downstairs: 'There is a staircase down here. Press > to descend.', fountain: 'There is a sparkling fountain here. You could drink (q) or dip (D).', sink: 'There is a kitchen sink here. Try kicking it (K), drinking (q) or dropping a ring into it.', altar: `There is an altar to ${NH.GOD} here. Drop items on it to learn if they are blessed or cursed.` };
    NH.msg(names[f.type], 'info');
  }
  if (e) NH.msg(`Something is ${e.kind === 'burned' ? 'burned into the floor' : e.kind === 'carved' ? 'carved into the floor' : 'written in the dust'} here: "${e.text}"`, 'info');
  if (here.length === 1) NH.msg(`You see here ${NH.itemName(here[0])}.`, 'plain');
  else if (here.length > 1) NH.msg(`There are ${here.length} things here.`, 'plain');
};

NH.playerAttack = async (m, kick) => {
  const G = NH.G, p = G.player, def = NH.MONSTERS[m.key];
  const w = kick ? null : NH.wielded();
  if (m.disguised) { const was = NH.monName(m).replace(/ \(.*\)$/, ''); m.disguised = false; m.aware = true; NH.msg(`${NH.cap(was)} was a mimic!`, 'warn'); }
  const family = kick ? 'martial' : NH.weaponFamily(w);
  const difficulty = kick ? 0.1 : NH.weaponPower(w);
  const label = kick ? 'Kick' : w ? NH.itemName(w, { article: false }) : 'Bare hands';
  const D = NH.derived(family);
  const score = await NH.mini.attack({ game: NH.FAMILIES[family].game, difficulty: NH.attackDifficulty(difficulty, family), power: difficulty, skill: family, reflex: D.reflex, title: `${NH.FAMILIES[family].name}: ${label}`, target: NH.MONSTERS[m.key].name });
  // fighting on a dusty ward smudges it
  const ward = NH.wardAt(p.x, p.y);
  if (ward && ward.kind === 'dust') { NH.lvl().engravings = NH.lvl().engravings.filter(e => e !== ward); NH.msg('Your scuffling feet smudge the ward away.', 'warn'); }
  // touching a cockatrice with bare skin is a very bad idea
  const formDef = p.form ? NH.MONSTERS[p.form] : null;
  if (!w && def.touchStone && !(NH.hasGloves() && !kick) && !formDef?.stoneImmune) {
    NH.msg(kick ? `You kick ${NH.monName(m)} with your bare foot.` : `You punch ${NH.monName(m)} with your bare hands.`, 'bad');
    return NH.die(`turned to stone by touching a cockatrice`);
  }
  const bonus = { perfect: 8, good: 4, ok: 0 }[score];
  const tmp = D.hit + def.ac + (bonus || 0);
  // a perfect hit always lands (Chris's rule); otherwise roll to hit
  if (score === 'miss' || (score !== 'perfect' && tmp <= NH.rnd(20))) { NH.msg(`You miss ${NH.monName(m)}.`, 'plain'); NH.render.fx('swing', { x: m.x, y: m.y, miss: true }); m.aware = true; return; }
  // cockatrice corpse: whatever it hits turns to stone
  if (w && w.key === 'corpse' && NH.MONSTERS[w.corpseOf].corpse?.stone && !def.stoneImmune) {
    NH.msg(`You smack ${NH.monName(m)} with the cockatrice corpse.`, 'good');
    NH.render.fx('swing', { x: m.x, y: m.y });
    return NH.killMonster(m, true, 'stone');
  }
  // biting as a cockatrice turns things to stone too!
  if (formDef && !w && formDef.touchStone && !def.stoneImmune && !kick) { NH.msg(`You bite ${NH.monName(m)}.`, 'good'); NH.render.fx('swing', { x: m.x, y: m.y }); return NH.killMonster(m, true, 'stone'); }
  let dmg = w && w.key !== 'corpse' ? NH.roll(NH.ITEMS[w.key].dmg) + w.ench : formDef && !kick ? NH.roll(D.weaponDice) : kick ? NH.rnd(4) : NH.roll(NH.martialDice());
  // practice makes perfect: hitting trains your skill and exercises your body (roles.js)
  NH.practice(family); NH.exercise('str', 1); if (NH.chance(50)) NH.exercise('agi', 1); if (score === 'perfect') NH.exercise('prw', 2);
  if (w && w.artifact) dmg += NH.rnd(10);
  dmg += D.dmg;
  if (w && NH.ITEMS[w.key]?.silver && (def.undead || m.key === 'imp')) { dmg += NH.rnd(20); NH.msg('The silver sears it!', 'good'); }
  if (score === 'perfect') dmg = Math.ceil(dmg * 1.5);
  dmg = Math.max(1, dmg);
  m.hp -= dmg; m.aware = true;
  NH.render.fx('swing', { x: m.x, y: m.y, dmg, perfect: score === 'perfect' });
  if (def.passive && NH.passiveHit) NH.passiveHit(m, kick);   // touching molds and jellies hurts!
  if (G.over) return;
  if (m.hp <= 0) return NH.killMonster(m, true);
  if (p.status.glowHands > 0 && !kick) { p.status.glowHands--; m.confused = 10 + NH.rn2(10); NH.msg(`${NH.cap(NH.monName(m))} looks very confused!`, 'good'); if (!p.status.glowHands) NH.msg('Your hands stop glowing.', 'info'); }
  NH.msg(`You ${score === 'perfect' ? 'land a perfect hit on' : kick ? 'kick' : 'hit'} ${NH.monName(m)}${score === 'perfect' ? '!' : '.'}`, score === 'perfect' ? 'good' : 'plain');
  if (def.passiveParalyze && !kick && !p.status.blind) {
    const saved = NH.mentalSave();
    if (NH.paralyze(Math.round((25 + NH.rn2(40)) / (saved ? 3 : 1)))) NH.msg(`${NH.cap(NH.monName(m))}'s gaze locks onto yours. You are frozen in place!${saved ? ' Your Spirit fights it off quickly.' : ''}`, 'bad');
  }
};

NH.doPickup = async () => {
  const G = NH.G, p = G.player;
  const here = NH.itemsAt(p.x, p.y).filter(i => i.key !== 'statue' && i.key !== 'boulder');
  if (!here.length) { NH.msg('There is nothing here to pick up.', 'plain'); return false; }
  if (!NH.canUseHands()) { NH.msg('You have no hands to pick things up with!', 'warn'); return false; }
  if (NH.has('float')) { NH.msg('You are floating high above the floor and cannot reach it.', 'warn'); G.known.r_float = true; return false; }
  let picks = here;
  if (here.length > 1) {
    const choice = await NH.ui.chooseFrom('Pick up what?', [{ label: 'Everything', value: 'all' }, ...here.map(i => ({ label: NH.itemName(i), value: i }))]);
    if (!choice) return false;
    picks = choice === 'all' ? here : [choice];
  }
  for (const it of picks) {
    if (it.key === 'corpse' && NH.MONSTERS[it.corpseOf].corpse?.stone && !NH.hasGloves()) {
      NH.msg('You grab the cockatrice corpse with your bare hands. That was a mistake.', 'bad');
      return NH.die('turned to stone by picking up a cockatrice corpse'), true;
    }
    if (it.key !== 'amulet' && !(await NH.liftCheck(it))) continue;   // too heavy? (stuff.js)
    NH.lvl().items = NH.lvl().items.filter(i => i !== it);
    if (it.key === 'amulet') return NH.win(), true;
    // a scroll of scare monster only survives being picked up once
    if (it.key === 's_scare') {
      if (it.touched || it.buc < 0) { NH.msg('The scroll turns to dust as you pick it up.', 'warn'); continue; }
      it.touched = true;
    }
    if (it.forSale) { delete it.forSale; it.unpaid = true; NH.msg(`"That's ${NH.price(it) * it.qty} gold, friend. Pay with $ before you leave."`, 'info'); }
    const got = NH.addToInv(it);
    NH.msg(got ? `${got.letter} - ${NH.itemName(got)}.` : `You pick up ${NH.itemName(it)}.`, 'plain');
  }
  return true;
};

NH.win = () => {
  const G = NH.G;
  G.over = { won: true, depth: G.depth, turn: G.turn, lvl: G.player.lvl, gold: G.player.gold, kills: G.player.kills };
  NH.msg('You lift the Shimmering Amulet. Light floods the dungeon. You win!', 'good');
  NH.clearSave(); NH.refresh(); NH.ui.showEnd(G.over);
};

NH.doDrop = async () => {
  const it = await NH.ui.chooseItem('Drop what?', () => true);
  if (!it) return false;
  const p = NH.G.player;
  if (NH.isWornOrWielded(it) && it.buc < 0 && (p.wield === it.id || Object.values(p.worn).includes(it.id) || p.rings.includes(it.id))) { it.bucKnown = true; NH.msg(`You can't let go of ${NH.itemName(it)}. It's cursed!`, 'bad'); return true; }
  if (Object.values(p.worn).includes(it.id)) { NH.msg('You need to take that off first (T).', 'warn'); return false; }
  if (it.key === 'loadstone' && it.buc < 0) { it.bucKnown = true; NH.G.known.loadstone = true; NH.msg("You try to drop the stone, but it won't leave your hand. It's a cursed loadstone!", 'bad'); return true; }
  const f = NH.featureAt(NH.lvl(), p.x, p.y);
  if (f && f.type === 'sink' && NH.ITEMS[it.key].cls === 'ring') {
    if (p.rings.includes(it.id)) { NH.msg('Remove the ring first (R).', 'warn'); return false; }
    NH.takeFromInv(it);
    NH.msg(`You drop ${NH.itemName(it)} down the drain. ${NH.SINK_MSG[it.key] || ''}`, 'info');
    NH.G.known[it.key] = true;
    NH.msg(`(That was a ring of ${NH.ITEMS[it.key].name}. It's gone now.)`, 'info');
    return true;
  }
  let count = it.qty;
  const shop = NH.shopAt(p.x, p.y);
  const dropped = NH.takeFromInv(it, count);
  NH.placeItem(dropped, p.x, p.y);
  if (shop && dropped.unpaid) { delete dropped.unpaid; dropped.forSale = true; NH.msg(`You put ${NH.itemName(dropped)} back on the shelf.`, 'plain'); return true; }
  if (shop && NH.PRICES[dropped.key] && NH.shopkeeperOf(shop)?.peaceful) {
    const offer = Math.max(1, Math.floor(NH.price(dropped) * dropped.qty / 2));
    if (await NH.ui.confirm(`${shop.shop.name} offers ${offer} gold for ${NH.itemName(dropped)}. Sell it?`)) { p.gold += offer; dropped.forSale = true; NH.msg(`You sell ${NH.itemName(dropped, { article: true }).replace(/ \(for sale.*\)/, '')} for ${offer} gold.`, 'good'); return true; }
  }
  if (f && f.type === 'altar') {
    dropped.bucKnown = true;
    const flash = dropped.buc > 0 ? 'There is an amber flash' : dropped.buc < 0 ? 'There is a black flash' : null;
    NH.msg(flash ? `${flash} as ${NH.itemName(dropped)} touches the altar.` : `${NH.cap(NH.itemName(dropped))} lands on the altar. Nothing happens.`, flash ? 'info' : 'plain');
    NH.render.fx('altarFlash', { buc: dropped.buc });
  } else NH.msg(`You drop ${NH.itemName(dropped)}.`, 'plain');
  return true;
};

NH.doWield = async () => {
  const p = NH.G.player;
  if (!NH.canUseHands()) { NH.msg("You can't do that in this body!", 'warn'); return false; }
  const it = await NH.ui.chooseItem('Wield what?', i => ['weapon'].includes(NH.ITEMS[i.key].cls) || i.key === 'corpse', [{ label: 'Bare hands', value: 'hands' }]);
  if (!it) return false;
  const cur = NH.wielded();
  if (cur && cur.buc < 0) { cur.bucKnown = true; NH.msg(`${NH.cap(NH.itemName(cur, { article: false }))} is stuck to your hand. It's cursed!`, 'bad'); return true; }
  if (it === 'hands') { p.wield = null; NH.msg('You are now fighting with your bare hands.', 'plain'); return true; }
  if (it.key === 'corpse' && NH.MONSTERS[it.corpseOf].corpse?.stone && !NH.hasGloves()) {
    NH.msg('You wield the cockatrice corpse in your bare hands. Your fingers go stiff...', 'bad');
    return NH.die('turned to stone by wielding a cockatrice corpse without gloves'), true;
  }
  p.wield = it.id;
  NH.msg(`${it.letter} - ${NH.itemName(it)} (weapon in hand).`, 'plain');
  if (it.key === 'corpse' && NH.MONSTERS[it.corpseOf].corpse?.stone) NH.msg('You hold the corpse by its scaly feet. This is either brilliant or very stupid.', 'info');
  if (it.buc < 0) { it.bucKnown = true; NH.msg(`${NH.cap(NH.itemName(it, { article: false }))} welds itself to your hand!`, 'bad'); }
  return true;
};

NH.doWear = async () => {
  const p = NH.G.player;
  if (!NH.canUseHands()) { NH.msg("You can't do that in this body!", 'warn'); return false; }
  const it = await NH.ui.chooseItem('Wear what?', i => NH.ITEMS[i.key].cls === 'armor' && !Object.values(p.worn).includes(i.id));
  if (!it) return false;
  const slot = NH.ITEMS[it.key].slot;
  if (p.worn[slot]) { NH.msg(`You are already wearing ${NH.itemName(NH.invItem(p.worn[slot]))}.`, 'warn'); return false; }
  p.worn[slot] = it.id; it.enchKnown = true;
  NH.msg(`You are now wearing ${NH.itemName(it)}.`, 'plain');
  return true;
};
NH.doTakeOff = async () => {
  const p = NH.G.player;
  const it = await NH.ui.chooseItem('Take off what?', i => Object.values(p.worn).includes(i.id));
  if (!it) return false;
  if (it.buc < 0) { it.bucKnown = true; NH.msg(`You can't. ${NH.cap(NH.itemName(it, { article: false }))} is cursed!`, 'bad'); return true; }
  const slot = NH.ITEMS[it.key].slot;
  delete p.worn[slot];
  NH.msg(`You take off ${NH.itemName(it)}.`, 'plain');
  const w = NH.wielded();
  if (slot === 'hands' && w && w.key === 'corpse' && NH.MONSTERS[w.corpseOf].corpse?.stone) {
    NH.msg('You take off your gloves... while holding a cockatrice corpse.', 'bad');
    NH.die('turned to stone by taking off gloves while wielding a cockatrice corpse');
  }
  return true;
};
NH.doPutOn = async () => {
  const p = NH.G.player;
  const it = await NH.ui.chooseItem('Put on which ring or amulet?', i => (NH.ITEMS[i.key].cls === 'ring' && !p.rings.includes(i.id)) || (NH.ITEMS[i.key].cls === 'amulet' && i.key !== 'amulet' && p.amulet !== i.id));
  if (!it) return false;
  if (NH.ITEMS[it.key].cls === 'amulet') return NH.putOnAmulet(it);
  if (p.rings.length >= 2) { NH.msg('You are already wearing two rings.', 'warn'); return false; }
  if (!NH.canUseHands()) { NH.msg('You have no fingers to put a ring on!', 'warn'); return false; }
  p.rings.push(it.id);
  NH.msg(`You slip on ${NH.itemName(it)}.`, 'plain');
  NH.ringChanged(it, true);
  return true;
};
NH.doRemove = async () => {
  const p = NH.G.player;
  const it = await NH.ui.chooseItem('Remove which ring or amulet?', i => p.rings.includes(i.id) || p.amulet === i.id);
  if (!it) return false;
  if (p.amulet === it.id) return NH.removeAmulet(it);
  if (it.buc < 0) { it.bucKnown = true; NH.msg(`The ring won't come off. It's cursed!`, 'bad'); return true; }
  p.rings = p.rings.filter(r => r !== it.id);
  NH.msg(`You remove ${NH.itemName(it)}.`, 'plain');
  NH.ringChanged(it, false);
  return true;
};

// ---- Drinking ----
NH.doQuaff = async () => {
  const p = NH.G.player, f = NH.featureAt(NH.lvl(), p.x, p.y);
  if (f && (f.type === 'fountain' || f.type === 'sink')) {
    const yes = await NH.ui.confirm(`Drink from the ${f.type}?`);
    if (yes) return f.type === 'fountain' ? NH.quaffFountain(f) : NH.quaffSink(f);
  }
  const it = await NH.ui.chooseItem('Drink what?', i => NH.ITEMS[i.key].cls === 'potion');
  if (!it) return false;
  NH.takeFromInv(it);
  NH.potionEffect(it.key, it.buc, it);
  return true;
};
NH.potionEffect = (key, buc, it) => {
  const G = NH.G, p = G.player, known = () => (G.known[key] = true);
  switch (key) {
    case 'p_heal': { const h = NH.roll(buc > 0 ? '8d4' : '6d4'); p.hp += h; if (p.hp > p.maxHp) { p.maxHp++; p.hp = p.maxHp; } NH.msg('You feel better.', 'good'); known(); NH.render.fx('heal', {}); break; }
    case 'p_xheal': { const h = NH.roll('6d8'); p.hp += h; if (p.hp > p.maxHp) { p.maxHp += buc > 0 ? 5 : 2; p.hp = p.maxHp; } NH.msg('You feel much better.', 'good'); known(); NH.render.fx('heal', {}); break; }
    case 'p_water': NH.msg(buc > 0 ? 'You feel full of awe.' : buc < 0 ? 'This water tastes foul.' : 'This tastes like water. Because it is.', 'plain'); if (it) it.bucKnown = true; break;
    case 'p_confuse': { const sv = NH.mentalSave(); p.status.confused += Math.round((10 + NH.rnd(10)) / (sv ? 2 : 1)); NH.msg('The room does a slow, wobbly twirl.' + (sv ? ' Your Spirit steadies you a little.' : ''), 'warn'); known(); break; }
    case 'p_sleep': { const sv = NH.mentalSave(); known(); if (NH.paralyze(Math.round((8 + NH.rnd(10)) / (sv ? 2 : 1)), 'sleep')) NH.msg('You suddenly feel very sleepy... zzz.', 'warn'); break; }
    case 'p_halluc': { const sv = NH.mentalSave(); p.status.hallu += Math.round((150 + NH.rnd(100)) / (sv ? 2 : 1)); NH.msg('Whoa. The walls are breathing in rainbow colors.', 'info'); known(); break; }
    case 'p_gainab': {
      known();
      const keys = buc > 0 ? Object.keys(p.stats) : [NH.pick(Object.keys(p.stats))];
      if (buc < 0) { NH.msg('You feel a little sick. Nothing else happens.', 'plain'); break; }
      for (const k of keys) p.stats[k] = Math.min(NH.statCap(k), p.stats[k] + 1);
      NH.msg(buc > 0 ? 'You feel stronger in every way!' : `Your ${NH.ABILITIES.find(a => a[0] === keys[0])[1]} increases!`, 'good');
      break;
    }
    case 'p_gainlvl':
      known();
      if (buc < 0) {
        if (G.depth > 1) { NH.msg('You rise up, right through the ceiling!', 'warn'); NH.enterLevel(G.depth - 1, 'fall'); }
        else { NH.msg('You bonk your head on the ceiling.', 'bad'); NH.hurtPlayer(NH.rnd(4), 'bonked on the ceiling by a cursed potion'); }
      } else { NH.msg('You feel more experienced.', 'good'); NH.gainXp(Math.max(1, XP_LEVELS[p.lvl] - p.xp)); }
      break;
    case 'p_juice': p.nutrition += 20; NH.msg('This tastes like fruit juice. Refreshing!', 'plain'); known(); break;
    default: if (NH.potionMore) NH.potionMore(key, buc, it, known);
  }
};
NH.quaffFountain = (f) => {
  const G = NH.G, p = G.player, r = NH.rnd(30) + p.luck;
  if (r >= 30 && NH.chance(30)) { NH.msg('The water bubbles up into a glittering spirit!', 'info'); return NH.waterSpirit(f, true); }
  if (r <= 2) { NH.msg('Water moccasins slither out of the fountain!', 'bad'); NH.spawnNear('moccasin', 2 + NH.rn2(3)); }
  else if (r <= 4) { NH.msg('The water bubbles up into a glittering spirit!', 'info'); return NH.waterSpirit(f, false); }
  else if (r <= 8) { p.hp = Math.min(p.maxHp, p.hp + NH.rnd(6)); NH.msg('The cool water refreshes you.', 'good'); }
  else if (r <= 11) { p.nutrition -= 40; NH.msg('Bleh! This water tastes like old pennies.', 'plain'); }
  else if (r <= 13) { const it = NH.pick(p.inv); if (it) { it.buc = -1; NH.msg('The water tastes foul. You feel a little bit cursed.', 'bad'); } }
  else if (r <= 15) { NH.msg('You spot a gem glinting in the water!', 'good'); p.gold += 50 + NH.rn2(50); }
  else NH.msg('The water is lukewarm and tastes like nothing at all.', 'plain');
  NH.maybeDryUp(f, 10);
  return true;
};
NH.maybeDryUp = (f, pct) => { if (NH.chance(pct)) { NH.lvl().features = NH.lvl().features.filter(x => x !== f); NH.msg('The fountain dries up!', 'warn'); NH.render.buildLevel(NH.lvl()); } };
NH.spawnNear = (key, n) => { for (let i = 0; i < n; i++) { const s = NH.freeAdjacent(NH.G.player.x, NH.G.player.y); if (s) { const m = NH.makeMonster(key, s.x, s.y); m.aware = true; NH.lvl().monsters.push(m); } } };
NH.waterSpirit = async (f, grateful) => {
  if (grateful || NH.chance(30)) {
    NH.msg('"Free at last! For freeing me, I grant you one wish!"', 'good');
    await NH.doWish();
  } else { NH.msg('"How dare you disturb my nap!" The water spirit attacks!', 'bad'); NH.spawnNear('waterspirit', 1); }
  NH.maybeDryUp(f, 33);
  return true;
};
NH.quaffSink = () => {
  const lines = ['You take a sip of scalding hot water. Ow.', 'You take a sip of very cold water.', 'Some dirty dishwater gurgles up. Yuck.', 'You taste a hint of soap.'];
  if (NH.chance(25)) { const k = NH.pick(['p_heal', 'p_confuse', 'p_halluc', 'p_juice']); NH.msg('The sink coughs up something strange...', 'info'); NH.potionEffect(k, 0); }
  else NH.msg(NH.pick(lines), 'plain');
  return true;
};

// ---- Wishing ----
NH.doWish = async () => {
  const text = await NH.ui.askText('For what do you wish?', 'blessed +2 long sword');
  if (!text) { NH.msg('You decide not to wish for anything. Bold choice.', 'plain'); return; }
  let s = text.toLowerCase().trim();
  let buc = 0; if (/\bblessed\b|\bholy\b/.test(s)) buc = 1; if (/\bcursed\b|\bunholy\b/.test(s) && !/uncursed/.test(s)) buc = -1;
  const em = /([+-]\d+)/.exec(s); let ench = em ? NH.clamp(+em[1], -3, 3) : 0;
  const qm = /^(\d+)\s/.exec(s); let qty = qm ? NH.clamp(+qm[1], 1, 3) : 1;
  if (/shimmering/.test(s)) { NH.msg('The spirit laughs. "Nice try. Go find it yourself."', 'plain'); return; }
  s = s.replace(/\b(blessed|uncursed|cursed|holy|unholy|a|an|the|potions?|scrolls?|rings?|wands?|amulets?|of)\b|[+-]?\d+/g, ' ').replace(/\s+/g, ' ').trim();
  if (/water/.test(s) && /holy/.test(text.toLowerCase())) s = 'water';
  const wishable = (k) => !['gold', 'amulet', 'boulder', 'statue'].includes(NH.ITEMS[k].cls) || (NH.ITEMS[k].cls === 'amulet' && k !== 'amulet');
  let key = Object.keys(NH.ITEMS).find(k => wishable(k) && k !== 'corpse' && NH.ITEMS[k].name === s) ||
    Object.keys(NH.ITEMS).find(k => wishable(k) && k !== 'corpse' && s.length > 2 && (NH.ITEMS[k].name.includes(s) || s.includes(NH.ITEMS[k].name)));
  if (!key) { NH.msg(`Nothing fitting that description exists here. ("${text}") Your wish fizzles.`, 'warn'); return; }
  const it = NH.makeItem(key, { buc, ench, qty: STACKABLE.includes(NH.ITEMS[key].cls) || NH.ITEMS[key].stack ? (NH.ITEMS[key].stack ? Math.max(qty, NH.ITEMS[key].stack) : qty) : 1 });
  it.bucKnown = true; it.enchKnown = true; NH.G.known[key] = true;
  const got = NH.addToInv(it);
  NH.msg(`${got ? got.letter + ' - ' : ''}${NH.itemName(it)}. Your wish is granted!`, 'good');
  NH.render.fx('wish', {});
};

// ---- Dipping ----
NH.doDip = async () => {
  const p = NH.G.player, f = NH.featureAt(NH.lvl(), p.x, p.y);
  const it = await NH.ui.chooseItem('Dip what?', () => true);
  if (!it) return false;
  if (f && f.type === 'fountain' && await NH.ui.confirm('Dip it into the fountain?')) return NH.dipFountain(it, f);
  const into = await NH.ui.chooseItem(`Dip ${NH.itemName(it)} into which potion?`, i => NH.ITEMS[i.key].cls === 'potion');
  if (!into) return false;
  if (into === it) { NH.msg('You try to dip the potion into itself. Geometry files a formal complaint.', 'info'); return false; }
  if (into.key === 'p_water' && into.buc !== 0) {
    it.buc = into.buc; it.bucKnown = true; NH.takeFromInv(into);
    NH.msg(`${NH.cap(NH.itemName(it, { article: false }))} glows ${into.buc > 0 ? 'with a soft amber light' : 'a sickly black'}.`, 'info');
    return true;
  }
  if (into.key === 'p_water') { NH.msg(`${NH.cap(NH.itemName(it, { article: false }))} gets wet.`, 'plain'); return true; }
  NH.msg('Interesting... but nothing seems to happen. (Potion mixing comes in a later build!)', 'plain');
  return true;
};
NH.dipFountain = (it, f) => {
  const G = NH.G, p = G.player;
  if (it.key === 'longsword' && !it.artifact && p.lvl >= 5 && NH.chance(17)) {
    it.artifact = 'Excalibur'; it.buc = 1; it.bucKnown = true;
    NH.msg('A hand rises from the water, grips your blade, and lets go. The sword now hums with daylight. It is Excalibur!', 'good');
    NH.render.fx('excalibur', {});
    NH.lvl().features = NH.lvl().features.filter(x => x !== f); NH.render.buildLevel(NH.lvl());
    NH.msg('The fountain, its job done, dries up.', 'info');
    return true;
  }
  const r = NH.rnd(20);
  if (r === 1) { NH.msg('Water moccasins slither out of the fountain!', 'bad'); NH.spawnNear('moccasin', 1 + NH.rn2(3)); }
  else if (r === 2) { it.buc = 0; NH.msg('The water glows for a moment.', 'info'); }
  else if (r === 3) { it.buc = -1; NH.msg('A feeling of loss washes over you.', 'bad'); }
  else if (r === 4) { NH.msg('The water bubbles up into a glittering spirit!', 'info'); return NH.waterSpirit(f, false); }
  else NH.msg(`${NH.cap(NH.itemName(it, { article: false }))} gets wet.`, 'plain');
  if (it.key === 'longsword' && p.lvl < 5 && r > 4) NH.msg('(You get the feeling something special could happen here once you are level 5.)', 'info');
  NH.maybeDryUp(f, 8);
  return true;
};

// ---- Reading ----
NH.doRead = async () => {
  const G = NH.G, p = G.player;
  const it = await NH.ui.chooseItem('Read what?', i => NH.ITEMS[i.key].cls === 'scroll' || NH.ITEMS[i.key].cls === 'book');
  if (!it) return false;
  if (p.status.blind > 0) { NH.msg("You can't read while you're blind!", 'warn'); return false; }
  if (NH.ITEMS[it.key].cls === 'book') return NH.readBook(it);   // spellbooks live in life.js
  NH.takeFromInv(it);
  await NH.readScroll(it);   // all the scroll effects live in magic.js
  return true;
};
NH.isIdentified = (o) => { const c = NH.ITEMS[o.key].cls; return o.bucKnown && (['weapon', 'armor'].includes(c) ? o.enchKnown : ['potion', 'scroll', 'ring'].includes(c) ? NH.G.known[o.key] : c === 'wand' ? NH.G.known[o.key] && o.chargesKnown : true); };
NH.identify = (o) => { o.bucKnown = true; o.enchKnown = true; o.chargesKnown = true; NH.G.known[o.key] = true; };

// ---- Eating ----
NH.doEat = async (skipFloor) => {
  const G = NH.G, p = G.player;
  const floor = NH.itemsAt(p.x, p.y).filter(i => i.key === 'corpse');
  let it = null, fromFloor = false;
  if (!skipFloor && floor.length && await NH.ui.confirm(`There is ${NH.itemName(floor[0])} here. Eat it?`)) { it = floor[0]; fromFloor = true; }
  if (!it) it = await NH.ui.chooseItem('Eat what?', i => NH.ITEMS[i.key].cls === 'food');
  if (!it) return false;
  const before = p.nutrition;
  if (NH.eatSpecial) { const r = await NH.eatSpecial(it, fromFloor); if (r !== undefined) return r; }   // tins, eggs, overeating (life.js)
  if (fromFloor) NH.lvl().items = NH.lvl().items.filter(i => i !== it); else NH.takeFromInv(it);
  if (it.key === 'corpse') {
    const seen = [];   // remember what this corpse did, so Inspect can remind you next time
    const oldMsg = NH.msg; NH.msg = (t, k) => { seen.push(t); oldMsg(t, k); };
    try { await NH.eatCorpse(it); } finally { NH.msg = oldMsg; }   // every monster tastes different: see magic.js
    NH.G.ate = NH.G.ate || {}; NH.G.ate[it.corpseOf] = seen.filter(t => !/tastes /.test(t)).join(' ') || 'Nothing special happened.';
  } else {
    p.nutrition += NH.ITEMS[it.key].nutrition;
    if (!(NH.eatFood && NH.eatFood(it))) NH.msg(it.key === 'apple' ? 'Delicious! Crunchy and sweet.' : it.key === 'creampie' ? 'Mmm, creamy.' : 'That food ration really hit the spot.', 'plain');
  }
  if (NH.afterEat) await NH.afterEat(before);   // did you eat too much? (life.js)
  return true;
};

// ---- Engraving: write the ward word! ----
NH.doEngrave = async () => {
  const p = NH.G.player;
  const tool = await NH.ui.chooseItem('Write with what?', i => NH.ITEMS[i.key].cls === 'wand', [{ label: 'Your finger (in the dust)', value: 'finger' }]);
  if (!tool) return false;
  let kind = 'dust';
  if (tool !== 'finger') {
    if (tool.charges <= 0) { NH.msg('The wand is too worn out to do anything.', 'plain'); }
    else {
      tool.charges--;
      if (tool.key === 'w_fire') { kind = 'burned'; NH.G.known.w_fire = true; NH.msg('Flames leap from the wand and scorch the floor!', 'info'); }
      else if (tool.key === 'w_dig') { kind = 'carved'; NH.G.known.w_dig = true; NH.msg('The wand gouges deep grooves into the floor.', 'info'); }
      else if (tool.key === 'w_strike') { NH.msg('The wand jerks around and refuses to cooperate.', 'plain'); }
    }
  }
  const text = await NH.ui.askText(`What do you want to ${kind === 'dust' ? 'write in the dust' : kind === 'burned' ? 'burn into the floor' : 'carve into the floor'}? (Hint: the ward word is ${NH.WARD_WORD})`, NH.WARD_WORD);
  if (!text) return true;
  const L = NH.lvl();
  L.engravings = L.engravings.filter(e => !(e.x === p.x && e.y === p.y));
  L.engravings.push({ x: p.x, y: p.y, text: text.slice(0, 40), kind });
  NH.msg(`You ${kind === 'dust' ? 'write in the dust' : kind === 'burned' ? 'burn' : 'carve'}: "${text.slice(0, 40)}".`, 'plain');
  if (text.toUpperCase().includes(NH.WARD_WORD)) NH.msg(kind === 'dust' ? 'The ward glows faintly. Most monsters won\'t melee you here, but fighting will smudge it.' : 'The ward blazes. It will never fade!', 'good');
  NH.render.buildEngravings(L);
  return true;
};

// ---- Kicking ----
NH.doKick = async () => {
  const p = NH.G.player;
  const dir = await NH.ui.chooseDir('Kick in which direction?');
  if (!dir) return false;
  const [dx, dy] = dir; const x = p.x + dx, y = p.y + dy;
  const m = NH.monAt(x, y);
  if (m) { if (m.pet) { NH.msg(`You kick ${NH.monName(m)}. It yelps!`, 'bad'); m.hp -= NH.rnd(3); if (NH.abusePet) NH.abusePet(m); if (m.hp <= 0) NH.killMonster(m, true); return true; } await NH.playerAttack(m, true); return true; }
  const box = NH.itemsAt(x, y).find(i => NH.ITEMS[i.key].cls === 'container');
  if (box) { NH.kickContainer(box); return true; }   // stuff.js
  const f = NH.featureAt(NH.lvl(), x, y);
  if (f && f.type === 'sink') {
    f.kicks++;
    if (f.ring && NH.chance(33)) {
      f.ring = false;
      const key = NH.weighted(Object.keys(NH.ITEMS).filter(k => NH.ITEMS[k].cls === 'ring').map(k => [k, 1]));
      const s = NH.freeAdjacent(x, y) || { x: p.x, y: p.y };
      NH.placeItem(NH.makeItem(key), s.x, s.y);
      NH.msg('Flupp! A ring shoots out of the drain!', 'good');
    } else if (f.ooze && NH.chance(25)) {
      f.ooze = false; NH.msg('Something black and gloopy oozes up out of the drain!', 'bad');
      const s = NH.freeAdjacent(x, y); if (s) { const o = NH.makeMonster('ooze', s.x, s.y); o.aware = true; NH.lvl().monsters.push(o); }
    } else {
      NH.msg('Klunk! The pipes rattle angrily.', 'plain');
      if (NH.chance(25)) { NH.msg('Ouch! That hurts!', 'bad'); NH.hurtPlayer(NH.rnd(2), 'kicking a kitchen sink'); }
    }
    return true;
  }
  if (f && f.type === 'altar') { NH.msg(`You kick the altar. ${NH.GOD} is not amused.`, 'bad'); p.luck--; return true; }
  if (f && f.type === 'fountain') { NH.msg('You kick the fountain. Your foot is now wet. Brilliant.', 'plain'); return true; }
  if (NH.boulderAt(x, y)) { NH.msg('Ouch! You kick the boulder. It does not care.', 'bad'); NH.hurtPlayer(NH.rnd(3), 'kicking a boulder'); return true; }
  const items = NH.itemsAt(x, y).filter(i => i.key !== 'statue');
  if (items.length) {
    const it = items[0]; let tx = x, ty = y;
    for (let i = 0; i < 3 && NH.walkable(NH.lvl(), tx + dx, ty + dy); i++) { tx += dx; ty += dy; }
    it.x = tx; it.y = ty; NH.msg(`You send ${NH.itemName(it)} skittering across the floor.`, 'plain');
    return true;
  }
  if (!NH.walkable(NH.lvl(), x, y)) { NH.msg('Ouch! You kick solid rock. The rock wins.', 'bad'); NH.hurtPlayer(NH.rnd(2), 'kicking a wall'); return true; }
  NH.msg('You kick the empty air. The air wins.', 'plain');
  return true;
};

// ---- Praying and offering ----
NH.doPray = async () => {
  const G = NH.G, p = G.player;
  if (!await NH.ui.confirm(`Are you sure you want to pray to ${NH.GOD}?`)) return false;
  const trouble = p.status.stoning ? 'stone' : p.hp < Math.max(5, p.maxHp / 7) ? 'hp' : p.nutrition < 50 ? 'hunger' : null;
  const ok = p.godAnger === 0 && p.luck >= 0 && (p.alignRec ?? 10) >= 0 && (trouble ? p.prayerTimeout < 200 : p.prayerTimeout < 100);
  NH.msg(`You begin praying to ${NH.GOD}.`, 'plain');
  NH.render.fx('pray', {});
  if (ok) {
    NH.exercise('spi', 5);
    if (p.intr && p.intr.lycan) { delete p.intr.lycan; NH.msg('You feel purified. The fever in your blood is gone.', 'good'); }
    if (p.status.strangled) { p.status.strangled = 0; const a = NH.invItem(p.amulet); if (a) { NH.takeFromInv(a, 1); NH.msg('The amulet around your neck crumbles to dust. You can breathe!', 'good'); } }
    if (trouble === 'stone') { p.status.stoning = 0; NH.msg('You feel limber! The stone crumbles from your skin.', 'good'); }
    if (trouble === 'hp') { p.hp = p.maxHp; NH.msg('You feel a warm glow. You are fully healed!', 'good'); }
    if (trouble === 'hunger') { p.nutrition = 900; NH.msg('Your stomach feels content.', 'good'); }
    if (p.punished) { p.punished = false; NH.msg('Your iron ball and chain crumble away!', 'good'); }
    else if (!trouble) NH.msg(`You feel that ${NH.GOD} is well-pleased.`, 'good');
    p.prayerTimeout = 50 + NH.rn2(500);
    return true;
  }
  p.godAnger++; p.luck -= 2; p.prayerTimeout += 150;
  if (p.godAnger === 1) { NH.msg(`You feel that ${NH.GOD} is displeased. (Praying too often is rude.)`, 'warn'); return true; }
  NH.msg(`"Thou durst call upon me again?" ${NH.GOD} is furious!`, 'bad');
  NH.msg('A bolt of lightning crashes down on you!', 'bad');
  NH.render.fx('lightning', {});
  NH.hurtPlayer(NH.roll('3d8'), `struck by ${NH.GOD}'s lightning`);
  if (!G.over && p.godAnger >= 3) {
    NH.msg('Then a wide beam of pure light sweeps over you...', 'bad');
    if (NH.chance(60)) return NH.die(`unmade by ${NH.GOD}'s wrath`), true;
    NH.msg(`${NH.GOD} stares, astonished that you are still standing.`, 'warn');
  }
  return true;
};
NH.doOffer = async () => {
  const G = NH.G, p = G.player, f = NH.featureAt(NH.lvl(), p.x, p.y, 'altar');
  if (!f) { NH.msg('You need to be standing on an altar to make an offering.', 'warn'); return false; }
  const floor = NH.itemsAt(p.x, p.y).filter(i => i.key === 'corpse');
  const it = floor[0] || await NH.ui.chooseItem('Offer which corpse?', i => i.key === 'corpse');
  if (!it) { NH.msg('You have no corpse to offer. Kill something first!', 'plain'); return false; }
  if (floor.includes(it)) NH.lvl().items = NH.lvl().items.filter(i => i !== it); else NH.takeFromInv(it);
  const def = NH.MONSTERS[it.corpseOf];
  NH.render.fx('altarFlash', { buc: 1 });
  if (G.turn - it.age > 50) { NH.msg(`${NH.GOD} sniffs at your stale offering and ignores it.`, 'plain'); return true; }
  NH.msg(`The ${def.name} corpse vanishes in a flash of amber light.`, 'info');
  if (p.godAnger > 0) { p.godAnger--; NH.msg(`You feel that ${NH.GOD}'s anger has softened.`, 'good'); return true; }
  p.prayerTimeout = Math.max(0, p.prayerTimeout - (def.lvl + 1) * 60);
  if (!p.gifted && p.prayerTimeout === 0 && NH.chance(15 + def.lvl * 8)) {
    p.gifted = true;
    const s = NH.makeItem('longsword', { buc: 1, ench: 2, artifact: 'Dawnsliver' }); s.bucKnown = true; s.enchKnown = true;
    NH.placeItem(s, p.x, p.y);
    NH.msg('A blade made of morning light appears at your feet! It is Dawnsliver!', 'good');
    NH.render.fx('wish', {});
  } else if (p.prayerTimeout === 0) { p.luck++; NH.msg('You glimpse a four-leaf clover at your feet.', 'good'); }
  else NH.msg('You have a hopeful feeling.', 'good');
  return true;
};

// ---- Zapping wands and casting spells ----
NH.doZap = async () => {
  const G = NH.G;
  const it = await NH.ui.chooseItem('Zap which wand?', i => NH.ITEMS[i.key].cls === 'wand');
  if (!it) return false;
  if (it.key === 'w_wish' && it.charges > 0) { it.charges--; G.known.w_wish = true; NH.msg('You may wish for an object.', 'good'); await NH.doWish(); return true; }
  if (it.key === 'w_nothing' && it.charges > 0) { it.charges--; NH.msg('You zap the wand. Nothing happens. At all.', 'plain'); return true; }
  if (it.charges <= 0) { NH.msg('You wrest nothing more from the wand. It is empty.', 'plain'); it.chargesKnown = true; return true; }
  if (it.key === 'w_create') { it.charges--; NH.spawnNear(NH.randomMonsterKey(G.depth), 1); NH.msg('A monster pops into existence next to you!', 'warn'); G.known.w_create = true; return true; }
  const dir = await NH.ui.chooseDir('In what direction?', true);
  if (!dir) return false;
  it.charges--;
  if (it.key === 'w_dig') return NH.zapDig(dir, it);
  if (NH.zapSpecial && await NH.zapSpecial(it, dir)) return true;   // newer wands live in powers.js
  const power = { w_strike: 0.35, w_fire: 0.6, w_sleep: 0.3 }[it.key];
  await NH.fireBolt(dir, { power, dmg: NH.ITEMS[it.key].dmg, sleep: it.key === 'w_sleep', color: it.key === 'w_fire' ? 0xff7a2a : it.key === 'w_sleep' ? 0x9fb7ff : 0xe0d8ff, name: it.key === 'w_fire' ? 'bolt of fire' : it.key === 'w_sleep' ? 'sleep ray' : 'force blast', onIdentify: () => (G.known[it.key] = true) });
  return true;
};
NH.doCast = async () => {
  const p = NH.G.player;
  if (!p.spells.length) { NH.msg("You don't know any spells.", 'plain'); return false; }
  const key = p.spells.length === 1 ? p.spells[0] : await NH.ui.chooseFrom('Cast which spell?', p.spells.map(k => ({ label: `${NH.SPELLS[k].name} (${NH.SPELLS[k].pw} power)`, value: k })));
  if (!key) return false;
  const sp = NH.SPELLS[key];
  if (p.pw < sp.pw) { NH.msg(`You need ${sp.pw} power to cast ${sp.name}.`, 'warn'); return false; }
  // low Power (or heavy metal armor) can make a spell fizzle
  if (NH.chance(NH.spellFailFor(key))) { p.pw -= Math.ceil(sp.pw / 2); NH.msg(`You fail to cast ${sp.name} correctly. The magic fizzles.`, 'warn'); return true; }
  NH.practice(NH.SPELL_SCHOOL[key]); NH.exercise('spi', 2);
  if (!sp.aimed) { p.pw -= sp.pw; await NH.castUtility(key); return true; }   // healing, teleport, polymorph... (life.js)
  const dir = await NH.ui.chooseDir(`Cast ${sp.name} in which direction?`);
  if (!dir) return false;
  p.pw -= sp.pw;
  await NH.fireBolt(dir, { power: 0.2, dmg: sp.dmg, bonus: Math.max(0, NH.derived().spell), color: 0xb98cff, name: 'force bolt', title: 'Bolt spell: force bolt', spell: true });
  return true;
};
NH.fireBolt = async ([dx, dy], o) => {
  const G = NH.G, p = G.player, L = NH.lvl();
  if (dx === 0 && dy === 0) { NH.msg('You zap yourself. Nothing much happens. Lucky.', 'plain'); return; }
  let x = p.x, y = p.y, target = null;
  for (let i = 0; i < 8; i++) {
    x += dx; y += dy; if (!NH.walkable(L, x, y)) break;
    const b = NH.boulderAt(x, y); if (b && !o.sleep) { NH.render.fx('bolt', { from: p, to: { x, y }, color: o.color }); NH.smashBoulder(b); o.onIdentify && o.onIdentify(); return; }
    const m = NH.monAt(x, y); if (m && !m.pet) { target = m; break; }
  }
  if (target && target.peaceful) NH.angerPeaceful(target);
  o.onIdentify && o.onIdentify();
  if (!target) { NH.render.fx('bolt', { from: p, to: { x, y }, color: o.color }); NH.msg(`The ${o.name} flies off and fizzles out.`, 'plain'); return; }
  const score = await NH.mini.attack({ game: 'reticle', difficulty: NH.attackDifficulty(o.power, o.spell ? 'attack' : null), power: o.power, skill: o.spell ? 'attack' : null, reflex: NH.derived().reflex, title: o.title || `Projectiles: ${o.name}`, target: NH.MONSTERS[target.key].name });
  NH.render.fx('bolt', { from: p, to: target, color: o.color });
  if (score === 'miss' || (score !== 'perfect' && o.spell && NH.derived().spellHit + NH.MONSTERS[target.key].ac <= NH.rnd(20) - 4)) { NH.msg(`The ${o.name} misses ${NH.monName(target)}.`, 'plain'); target.aware = true; return; }
  if (o.effect) { NH.rayEffect(target, o.effect); return; }
  if (o.sleep) { target.sleep = 25; NH.msg(`${NH.cap(NH.monName(target))} falls asleep!`, 'good'); return; }
  const mult = { perfect: 1.5, good: 1, ok: 0.6 }[score];
  const dmg = Math.max(1, Math.round((NH.roll(o.dmg) + (o.bonus || 0)) * mult));
  target.hp -= dmg; target.aware = true;
  NH.render.fx('swing', { x: target.x, y: target.y, dmg, perfect: score === 'perfect', noLunge: true });
  if (target.hp <= 0) NH.killMonster(target, true); else NH.msg(`The ${o.name} hits ${NH.monName(target)}!`, 'good');
};
// Digging uses: a tunnel or wall costs 1, a hole down to the next floor costs 5-10.
// Pick-axes and wands of digging both have 10-20 uses (charges).
NH.pickUses = () => 10 + NH.rn2(11);
NH.digDownCost = () => 5 + NH.rn2(6);
NH.zapDig = ([dx, dy, dz], wand) => {
  const G = NH.G, p = G.player, L = NH.lvl();
  if (wand) G.known.w_dig = true;
  if (dz === 1) {
    if (G.depth >= NH.DUNGEON_DEPTH) { NH.msg('The floor here is too hard to dig through.', 'plain'); return true; }
    if (NH.has('float')) { NH.msg('You dig a hole in the floor... and float above it.', 'plain'); return true; }
    if (wand) {   // the zap already used 1 charge; a hole takes 5-10 in all
      const cost = NH.digDownCost();
      if (wand.charges + 1 < cost) { wand.charges = 0; wand.chargesKnown = true; NH.msg('The wand sputters out halfway through. You leave a dent in the floor, but no hole.', 'warn'); return true; }
      wand.charges -= cost - 1;
    }
    NH.msg('You dig a hole through the floor and fall through!', 'warn');
    NH.enterLevel(G.depth + 1, 'fall'); return true;
  }
  if (dz === -1) { NH.msg('Rocks fall on your head. Ouch!', 'bad'); NH.hurtPlayer(NH.rnd(6), 'digging upward'); return true; }
  let x = p.x, y = p.y, dug = 0;
  for (let i = 0; i < 8; i++) { x += dx; y += dy; if (!NH.inBounds(x, y) || x <= 0 || y <= 0 || x >= NH.MAP_W - 1 || y >= NH.MAP_H - 1) break; if (L.tiles[NH.idx(x, y)] === NH.T.ROCK) { L.tiles[NH.idx(x, y)] = NH.T.CORRIDOR; dug++; } const b = NH.boulderAt(x, y); if (b) { NH.smashBoulder(b); dug++; } }
  NH.msg(dug ? 'You dig a tunnel straight through the rock!' : 'The wand makes a little whirring noise.', 'info');
  NH.render.buildLevel(L);
  return true;
};

NH.doStairs = async (down) => {
  const G = NH.G, p = G.player, f = NH.featureAt(NH.lvl(), p.x, p.y, down ? 'downstairs' : 'upstairs');
  if (!f) { NH.msg(`You can't go ${down ? 'down' : 'up'} here.`, 'plain'); return false; }
  if (down && NH.has('float')) { NH.msg('You are floating high above the stairs.', 'warn'); G.known.r_float = true; return false; }
  if (down && NH.lvl().sealed && NH.lvl().monsters.some(m => m.id === NH.lvl().boss && m.hp > 0)) { NH.msg(`A shimmering seal blocks the stairs. You must defeat ${NH.MONSTERS[NH.lvl().monsters.find(m => m.id === NH.lvl().boss).key].name} first!`, 'warn'); return false; }
  if (!down && G.depth === 1) { NH.msg('Leave without the Shimmering Amulet? Not today.', 'plain'); return false; }
  if (!down && NH.burden() >= 2) { NH.msg('Your load is too heavy to climb the stairs.', 'warn'); return false; }
  const w = NH.wielded();
  if (down && w && w.key === 'corpse' && NH.MONSTERS[w.corpseOf].corpse?.stone && (p.status.confused || NH.chance(10))) {
    NH.msg('You trip down the stairs and land face-first on the cockatrice corpse.', 'bad');
    return NH.die('turned to stone by falling down the stairs onto a cockatrice corpse'), true;
  }
  NH.enterLevel(G.depth + (down ? 1 : -1), down ? 'down' : 'up');
  NH.msg(down ? `You descend to floor ${G.depth}.` : `You climb up to floor ${G.depth}.`, 'info');
  if (G.depth === NH.DUNGEON_DEPTH && down) NH.msg('The air is hot. Something large is breathing nearby...', 'warn');
  return true;
};

// ---------------------------------------------------------------
// Saving (in your browser)
// ---------------------------------------------------------------
NH.save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(NH.G)); } catch (e) { /* storage blocked: that's ok */ } };
NH.loadSave = () => { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
NH.clearSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } };

// Manual save slots. These are separate from the autosave, so they survive
// when your hero dies (only the autosave is wiped at death).
NH.SLOTS = 3;
const slotKey = (n) => `newhack.slot.${n}`;
NH.saveSlot = (n) => {
  const G = NH.G; if (!G || G.over) return false;
  const data = { savedAt: Date.now(), summary: NH.saveSummary(G), game: G };
  try { localStorage.setItem(slotKey(n), JSON.stringify(data)); return true; } catch (e) { return false; }
};
NH.readSlot = (n) => { try { const s = localStorage.getItem(slotKey(n)); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
NH.clearSlot = (n) => { try { localStorage.removeItem(slotKey(n)); } catch (e) { } };
NH.saveSummary = (G) => `${G.player.name} the ${NH.RACES[G.player.race || 'human'].adj} ${NH.CLASSES[G.player.cls].name}, level ${G.player.lvl}, floor ${G.depth}, turn ${G.turn}`;
// A save code is the whole game squeezed into text you can copy somewhere safe
NH.exportSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(NH.G))));
NH.importSave = (code) => {
  try { const G = JSON.parse(decodeURIComponent(escape(atob(code.replace(/\s+/g, ''))))); return G && G.player && G.levels ? G : null; } catch (e) { return null; }
};
// Start playing a loaded game
NH.resumeGame = (G) => {
  NH.G = NH.migrate(G);
  NH.render.buildLevel(NH.lvl());
  NH.save();
  NH.msg('Welcome back!', 'good');
  NH.refresh();
};

// ---------------------------------------------------------------
// Shops
// ---------------------------------------------------------------
NH.makeShop = (L) => {
  const rooms = L.rooms.slice(1, -1).filter(r => r.w * r.h >= 9 && r.w >= 3 && r.h >= 3 && !L.features.some(f => f.x >= r.x && f.x < r.x + r.w && f.y >= r.y && f.y < r.y + r.h));
  if (!rooms.length) return;
  const r = NH.pick(rooms);
  const keeper = NH.makeMonster('shopkeeper', r.x, r.y);
  keeper.peaceful = true;
  // shopkeepers are meant to be (almost) unbeatable, and they get tougher deeper down
  const depth = NH.G.depth || 1;
  keeper.maxHp = keeper.hp = keeper.hp + depth * 25; keeper.dmgBonus = Math.floor(depth / 2);
  // what kind of shop is it?
  const kind = NH.weighted(NH.SHOP_KINDS.map(k => [k, k.freq]));
  r.shop = { keeper: keeper.id, name: NH.pick(NH.SHOPKEEPER_NAMES), kind: kind.name };
  r.lit = true;
  L.items = L.items.filter(i => !(i.x >= r.x && i.x < r.x + r.w && i.y >= r.y && i.y < r.y + r.h));
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
    if (x === r.x && y === r.y) continue;   // the shopkeeper stands at the door
    let key, tries = 0; do { key = NH.randomItemKey(); tries++; } while (key === 'gold' || NH.ITEMS[key].cls === 'boulder' || (kind.cls && !kind.cls.includes(NH.ITEMS[key].cls) && tries < 200));
    const it = NH.makeItem(key); it.forSale = true; it.x = x; it.y = y; L.items.push(it);
  }
  L.monsters.push(keeper);
};
NH.shopAt = (x, y) => { const r = NH.roomAt(NH.lvl(), x, y); return r && r.shop && !r.shop.dead ? r : null; };
NH.shopkeeperOf = (shop) => NH.lvl().monsters.find(m => m.id === shop.shop.keeper && m.hp > 0);
NH.unpaidItems = () => NH.G.player.inv.filter(i => i.unpaid);
NH.shopStep = (from, to) => {
  if (to && to !== from) {
    const k = NH.shopkeeperOf(to);
    if (k && k.peaceful) NH.msg(`"Welcome to ${to.shop.name}'s ${to.shop.kind || 'shop'}! Pick something up to buy it, or drop things to sell."`, 'info');
  }
  if (from && to !== from && NH.unpaidItems().length) {
    const k = NH.shopkeeperOf(from);
    if (k && k.peaceful) { NH.msg(`"Thief! You didn't pay!" ${from.shop.name} comes after you!`, 'bad'); NH.angerPeaceful(k, true); }
  }
};
NH.angerPeaceful = (m, quiet) => {
  if (!m.peaceful) return;
  m.peaceful = false; m.aware = true;
  NH.adjAlign(NH.G.player.align === 'chaotic' ? -1 : -5);   // gods frown on attacking the peaceful
  if (!quiet) NH.msg(`You have angered ${NH.monName(m)}!`, 'bad');
};
NH.doPay = async () => {
  const p = NH.G.player, owed = NH.unpaidItems();
  if (!owed.length) { NH.msg("You don't owe anybody anything.", 'plain'); return false; }
  const total = owed.reduce((s, i) => s + NH.price(i) * i.qty, 0);
  if (p.gold < total) { NH.msg(`You owe ${total} gold but only have ${p.gold}. Put something back.`, 'warn'); return false; }
  p.gold -= total; owed.forEach(i => delete i.unpaid);
  NH.msg(`You pay ${total} gold. "Thank you! Come again!"`, 'good');
  return true;
};

// ---------------------------------------------------------------
// Throwing (Throwables family: rhythm minigame, one beat per item)
// ---------------------------------------------------------------
NH.doThrow = async () => {
  const p = NH.G.player, L = NH.lvl();
  const it = await NH.ui.chooseItem('Throw what?', i => !Object.values(p.worn).includes(i.id) && !p.rings.includes(i.id));
  if (!it) return false;
  if (it.id === p.wield && it.buc < 0) { it.bucKnown = true; NH.msg('It is welded to your hand. It\'s cursed!', 'bad'); return true; }
  const dir = await NH.ui.chooseDir('Throw in which direction?');
  if (!dir || (dir[0] === 0 && dir[1] === 0)) return false;
  const [dx, dy] = dir;
  const n = (it.key === 'dagger' || NH.ITEMS[it.key].stack) && NH.ITEMS[it.key].family === 'throwables' || it.key === 'dagger' ? Math.min(it.qty, 1 + NH.rn2(p.cls === 'rogue' ? 3 : 2)) : 1;
  let x = p.x, y = p.y, target = null;
  for (let i = 0; i < 8; i++) { const nx = x + dx, ny = y + dy; if (!NH.walkable(L, nx, ny)) break; x = nx; y = ny; const m = NH.monAt(x, y); if (m && (!m.pet || NH.ITEMS[it.key].cls === 'food')) { target = m; break; } }   // you can throw treats to pets
  const thrown = NH.takeFromInv(it, n);
  const cls = NH.ITEMS[thrown.key].cls;
  if (!target) {
    if (cls === 'potion') NH.msg('The potion shatters against the floor.', 'plain');
    else { thrown.x = x; thrown.y = y; L.items.push(thrown); NH.msg(`${NH.cap(NH.itemName(thrown))} ${n > 1 ? 'land' : 'lands'} on the floor.`, 'plain'); }
    NH.render.fx('bolt', { from: p, to: { x, y }, color: 0xffffff });
    return true;
  }
  if (NH.throwAtMonster && NH.throwAtMonster(thrown, target)) return true;   // feeding dogs (life.js)
  if (cls === 'gem' && NH.MONSTERS[target.key].horn) return NH.gemToUnicorn(thrown, target), true;
  if (target.peaceful) NH.angerPeaceful(target);
  const tfam = cls === 'weapon' ? NH.ITEMS[thrown.key].family === 'swords' && thrown.key !== 'dagger' ? 'swords' : 'throwables' : 'throwables';
  const D = NH.derived(tfam);
  const power = cls === 'weapon' ? NH.weaponPower(thrown) : 0.15;
  const scores = await NH.mini.attack({ game: 'rhythm', notes: n, difficulty: NH.attackDifficulty(power, tfam), power, skill: tfam, reflex: D.reflex, title: `Throwables: ${NH.itemName(thrown, { article: false })}`, target: NH.MONSTERS[target.key].name });
  const def = NH.MONSTERS[target.key];
  let landed = 0;
  for (let i = 0; i < n && target.hp > 0; i++) {
    const sc = Array.isArray(scores) ? scores[i] : scores;
    const bonus = { perfect: 8, good: 4, ok: 0 }[sc];
    NH.render.fx('bolt', { from: p, to: target, color: 0xe0e8ff });
    if (sc === 'miss' || (sc !== 'perfect' && D.hit + def.ac + (bonus || 0) <= NH.rnd(20))) { NH.msg(`The ${NH.ITEMS[thrown.key].name} misses ${NH.monName(target)}.`, 'plain'); continue; }
    landed++; NH.practice(tfam); NH.exercise('agi', 1);
    if (cls === 'potion') { NH.potionOnMonster(thrown, target); break; }
    if (thrown.key === 'creampie') { target.blind = 15 + NH.rn2(15); NH.msg(`Splat! ${NH.cap(NH.monName(target))} gets a face full of cream pie!`, 'good'); break; }
    let dmg = cls === 'weapon' ? NH.roll(NH.ITEMS[thrown.key].dmg) + thrown.ench + D.dmg : NH.rnd(2);
    if (sc === 'perfect') dmg = Math.ceil(dmg * 1.5);
    target.hp -= Math.max(1, dmg); target.aware = true;
    NH.render.fx('swing', { x: target.x, y: target.y, dmg: Math.max(1, dmg), perfect: sc === 'perfect', noLunge: true });
    if (target.hp <= 0) NH.killMonster(target, true); else NH.msg(`The ${NH.ITEMS[thrown.key].name} hits ${NH.monName(target)}.`, 'plain');
  }
  // what's left lands near the target (potions and pies are used up)
  if (cls !== 'potion' && thrown.key !== 'creampie') { thrown.x = target.x; thrown.y = target.y; L.items.push(thrown); }
  else if (!landed && cls !== 'potion') { thrown.x = target.x; thrown.y = target.y; L.items.push(thrown); }
  return true;
};
NH.potionOnMonster = (pot, m) => {
  const name = NH.cap(NH.monName(m));
  NH.msg(`The potion shatters on ${NH.monName(m)}!`, 'plain');
  switch (pot.key) {
    case 'p_sleep': m.sleep = 20; NH.msg(`${name} falls asleep.`, 'good'); NH.G.known.p_sleep = true; break;
    case 'p_confuse': case 'p_halluc': m.blind = 10; NH.msg(`${name} staggers around in a daze.`, 'good'); break;
    case 'p_heal': case 'p_xheal': m.hp = m.maxHp; NH.msg(`${name} looks healthier. Oops.`, 'warn'); break;
    default: NH.msg(`${name} looks wet and annoyed.`, 'plain');
  }
};

// ---------------------------------------------------------------
// Applying tools: magic bag, stethoscope, cream pie
// ---------------------------------------------------------------
NH.doApply = async () => {
  const p = NH.G.player;
  const it = await NH.ui.chooseItem('Use which tool?', i => NH.ITEMS[i.key].cls === 'tool' || i.key === 'creampie' || i.key === 'pickaxe');
  if (!it) return false;
  if (NH.applyMore) { const r = await NH.applyMore(it); if (r !== undefined) return r; }   // more tools in powers.js
  if (it.key === 'creampie') {
    NH.takeFromInv(it);
    p.status.blind = Math.max(p.status.blind, 10 + NH.rn2(15));
    NH.msg('You smear the cream pie all over your own face. You can\'t see a thing!', 'warn');
    if (NH.has('telepathy')) NH.msg('But your mind can sense every creature on this floor...', 'info');
    return true;
  }
  if (it.key === 'stethoscope') {
    const dir = await NH.ui.chooseDir('Listen in which direction? (. for yourself)');
    if (!dir) return false;
    const [dx, dy] = dir;
    if (!dx && !dy) { NH.msg(`Thump-thump. Your heart is fine (${p.hp}/${p.maxHp} HP). Somewhere far away, someone is clicking a mouse.`, 'info'); return false; }
    const m = NH.monAt(p.x + dx, p.y + dy);
    if (m) { const d = NH.MONSTERS[m.key]; NH.msg(`${NH.cap(NH.monName(m))}: level ${d.lvl}, ${m.hp}/${m.maxHp} HP, armor class ${d.ac}.`, 'info'); return false; }
    NH.msg(NH.walkable(NH.lvl(), p.x + dx, p.y + dy) ? 'You hear only the drip of distant water.' : 'You hear the dungeon creak and settle.', 'plain');
    return false;
  }
  if (it.key === 'bag') {
    it.contents = it.contents || [];
    const what = await NH.ui.chooseFrom(`${NH.cap(NH.itemName(it, { article: false }))}`, [{ label: 'Put something in', value: 'in' }, ...(it.contents.length ? [{ label: 'Take something out', value: 'out' }] : [])]);
    if (!what) return false;
    if (what === 'out') {
      const o = await NH.ui.chooseFrom('Take out what?', it.contents.map(c => ({ label: NH.itemName(c), value: c })));
      if (!o) return false;
      it.contents = it.contents.filter(c => c !== o);
      const got = NH.addToInv(o); NH.msg(`${got ? got.letter + ' - ' : ''}${NH.itemName(o)}.`, 'plain');
      return true;
    }
    const o = await NH.ui.chooseItem('Put in what?', i => i !== it && !NH.isWornOrWielded(i));
    if (!o) return false;
    NH.takeFromInv(o, o.qty);
    if (o.key === 'bag') {
      NH.takeFromInv(it, 1);
      NH.msg('The two magic bags fold into each other and vanish with a loud POP! Everything inside is gone.', 'bad');
      NH.render.fx('teleport', {});
      return true;
    }
    it.contents.push(o);
    NH.msg(`You put ${NH.itemName(o)} into the magic bag.`, 'plain');
    return true;
  }
  return false;
};
