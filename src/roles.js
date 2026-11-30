// =============================================================
// roles.js — who your hero is, the classic way:
//   * a ROLE (class) gives your starting gear, ability rolls, skill limits
//     and special powers you gain at certain levels
//   * a RACE gives ability limits and a power or two
//   * an ALIGNMENT picks your god, and your deeds change your standing
//   * abilities are bought with POINTS at the start. After that they
//     grow by EXERCISE: using them. Levelling up does not raise them.
//   * SKILLS (weapon families and spell schools) improve with practice.
//     Each level up gives you a skill slot; spend slots with Skills (X).
//   * spells only come from spellbooks.
// =============================================================
window.NH = window.NH || {};

// ---------- Skills ----------
NH.SKILL_NAMES = ['Restricted', 'Unskilled', 'Basic', 'Skilled', 'Expert', 'Master'];
NH.SCHOOLS = { attack: 'Attack spells', healing: 'Healing spells', escape: 'Escape spells', shape: 'Shape spells' };
NH.SPELL_SCHOOL = { forcebolt: 'attack', healing: 'healing', teleself: 'escape', wayfinding: 'escape', polyself: 'shape', shapemastery: 'shape' };
// practice needed to go from level L to L+1, and slots it costs
NH.practiceNeeded = (L) => L * L * 20;
NH.slotCost = (L) => L;

// ---------- Roles ----------
// stats = the lowest each ability can roll; weights = where the extra points tend to go
// skills = the best you can ever get at each skill (0 = can't use it well, ever)
// intr = powers you gain at a level: { level: ['prop', ...] }
const S = (sw, sm, po, pr, ma, th, at, he, es, sh) => ({ swords: sw, smashing: sm, polearms: po, projectiles: pr, martial: ma, throwables: th, attack: at, healing: he, escape: es, shape: sh });
NH.CLASSES = {
  warrior: {
    name: 'Warrior', hpDie: 10, startHp: 14, startPw: 1, gold: 20, aligns: ['lawful', 'neutral', 'chaotic'],
    stats: { str: 10, tgh: 10, agi: 7, pow: 6, spi: 7, prw: 7 }, weights: { str: 30, tgh: 25, agi: 20, pow: 5, spi: 10, prw: 10 },
    blurb: 'Long sword, shield and ring mail. Strong, tough, and great with almost any weapon.',
    kit: [['longsword', { wield: true, ench: 1 }], ['dagger', {}], ['shield', { wear: true }], ['ringmail', { wear: true }], ['ration', {}], ['p_heal', {}]],
    skills: S(4, 4, 3, 2, 3, 3, 1, 1, 1, 0), intr: { 1: ['coldRes'], 7: ['stealth'], 15: ['fast'] },
    ranks: ['Recruit', 'Brawler', 'Swordhand', 'Veteran', 'Champion', 'Warlord', 'Battlemaster', 'Legend', 'Hero of Ages'],
  },
  wizard: {
    name: 'Wizard', hpDie: 4, startHp: 10, startPw: 7, gold: 30, aligns: ['neutral', 'chaotic'],
    stats: { str: 6, tgh: 7, agi: 7, pow: 10, spi: 9, prw: 7 }, weights: { str: 10, tgh: 15, agi: 15, pow: 30, spi: 20, prw: 10 },
    blurb: 'Quarterstaff, cloak, the force bolt spell, a random wand, ring, potion and spellbook. Fragile but full of magic.',
    kit: [['staff', { wield: true, buc: 1, ench: 1 }], ['cloakprot', { wear: true }], ['RANDOM_wand', { known: true }], ['RANDOM_ring', { known: true }], ['RANDOM_potion', { known: true }], ['RANDOM_book', { known: true }], ['apple', {}]],
    spells: ['forcebolt'],
    skills: S(4, 4, 2, 1, 1, 3, 4, 2, 4, 4), intr: { 15: ['warning'], 17: ['teleControl'] },
    ranks: ['Apprentice', 'Hedge Mage', 'Spellwright', 'Conjurer', 'Thaumaturge', 'Arcanist', 'Archmage', 'Starweaver', 'Archon of Mysteries'],
  },
  rogue: {
    name: 'Rogue', hpDie: 8, startHp: 10, startPw: 1, gold: 60, aligns: ['chaotic'],
    stats: { str: 7, tgh: 7, agi: 10, pow: 7, spi: 7, prw: 9 }, weights: { str: 20, tgh: 10, agi: 30, pow: 10, spi: 10, prw: 20 },
    blurb: 'Short sword and a stack of throwing daggers. Sneaky, quick, and deadly at throwing.',
    kit: [['shortsword', { wield: true }], ['dagger', { qty: 8 }], ['leather', { wear: true }], ['stethoscope', {}], ['lockpick', {}], ['creampie', {}], ['p_sleep', { known: true }]],
    skills: S(4, 3, 2, 3, 3, 4, 1, 1, 3, 1), intr: { 1: ['stealth'], 10: ['fast'] },
    ranks: ['Pickpocket', 'Sneak', 'Cutpurse', 'Shadow', 'Burglar', 'Infiltrator', 'Master Thief', 'Phantom', 'Master of Shadows'],
  },
  healer: {
    name: 'Healer', hpDie: 6, startHp: 11, startPw: 4, gold: 1000, aligns: ['neutral'],
    stats: { str: 7, tgh: 7, agi: 7, pow: 9, spi: 10, prw: 7 }, weights: { str: 15, tgh: 20, agi: 15, pow: 20, spi: 25, prw: 5 },
    blurb: 'A scalpel, gloves, a stethoscope, lots of healing potions, a wand of sleep and a fat purse. Weak in a fight.',
    kit: [['dagger', { wield: true }], ['gloves', { wear: true, ench: 1 }], ['stethoscope', {}], ['p_heal', { qty: 4, known: true }], ['p_xheal', { qty: 4, known: true }], ['w_sleep', { known: true }], ['apple', { qty: 5 }]],
    spells: ['healing'],
    skills: S(2, 3, 2, 1, 1, 2, 1, 4, 2, 1), intr: { 1: ['poisonRes'], 15: ['warning'] },
    ranks: ['Herbalist', 'Bandager', 'Mender', 'Physician', 'Surgeon', 'Restorer', 'Lifebringer', 'Grand Healer', 'Saint of Mercy'],
  },
  cleric: {
    name: 'Cleric', hpDie: 8, startHp: 12, startPw: 4, gold: 30, aligns: ['lawful', 'neutral', 'chaotic'],
    stats: { str: 7, tgh: 7, agi: 7, pow: 7, spi: 10, prw: 7 }, weights: { str: 15, tgh: 15, agi: 15, pow: 15, spi: 30, prw: 10 },
    blurb: 'A blessed mace, holy water and a healing spell. Clerics can tell blessed from cursed at a glance!',
    kit: [['mace', { wield: true, buc: 1, ench: 1 }], ['leather', { wear: true }], ['p_water', { qty: 4, buc: 1 }], ['apple', { qty: 2 }]],
    spells: ['healing'], seesBuc: true,
    skills: S(1, 4, 3, 2, 1, 2, 2, 4, 2, 3), intr: { 15: ['warning'], 20: ['fireRes'] },
    ranks: ['Acolyte', 'Novice', 'Chaplain', 'Deacon', 'Curate', 'Canon', 'Bishop', 'High Cleric', 'Voice of the Gods'],
  },
  ranger: {
    name: 'Ranger', hpDie: 6, startHp: 13, startPw: 1, gold: 30, aligns: ['neutral', 'chaotic'],
    stats: { str: 7, tgh: 7, agi: 10, pow: 7, spi: 9, prw: 8 }, weights: { str: 20, tgh: 15, agi: 25, pow: 10, spi: 15, prw: 15 },
    blurb: 'A bow, 80 arrows, a dagger and a cloak of displacement. Shoots monsters before they get close.',
    kit: [['bow', { wield: true, ench: 1 }], ['arrow', { qty: 50, ench: 2 }], ['arrow', { qty: 30 }], ['dagger', {}], ['cloakdisp', { wear: true, ench: 2 }], ['waybread', { qty: 4 }]],
    skills: S(3, 2, 2, 4, 1, 4, 1, 3, 2, 1), intr: { 1: ['stealth'], 7: ['seeInvis'] },
    ranks: ['Scout', 'Tracker', 'Pathfinder', 'Woodswalker', 'Hunter', 'Warden', 'Sharpshooter', 'Ranger Captain', 'Eye of the Wild'],
  },
  monk: {
    name: 'Monk', hpDie: 8, startHp: 12, startPw: 2, gold: 10, aligns: ['lawful', 'neutral', 'chaotic'],
    stats: { str: 10, tgh: 7, agi: 8, pow: 7, spi: 8, prw: 7 }, weights: { str: 25, tgh: 10, agi: 20, pow: 10, spi: 20, prw: 15 },
    blurb: 'Fights with bare hands, and hits like a hammer. Fast from the start, and gains many powers as they grow.',
    kit: [['gloves', { wear: true, ench: 2 }], ['cloakprot', { wear: true, ench: 1 }], ['p_heal', { qty: 3 }], ['apple', { qty: 3 }], ['banana', { qty: 3 }], ['RANDOM_book', { known: true }]],
    skills: S(0, 1, 2, 1, 5, 2, 2, 3, 2, 1), martialMaster: true,
    intr: { 1: ['fast', 'sleepRes', 'seeInvis'], 3: ['poisonRes'], 5: ['stealth'], 7: ['warning'], 11: ['fireRes'], 13: ['coldRes'], 15: ['shockRes'], 17: ['teleControl'] },
    ranks: ['Student', 'Disciple', 'Initiate', 'Adept', 'Fist Adept', 'Master', 'Grand Master', 'Enlightened', 'Perfect One'],
  },
  knight: {
    name: 'Knight', hpDie: 10, startHp: 14, startPw: 1, gold: 20, aligns: ['lawful'],
    stats: { str: 10, tgh: 10, agi: 7, pow: 7, spi: 8, prw: 8 }, weights: { str: 30, tgh: 20, agi: 15, pow: 10, spi: 15, prw: 10 },
    blurb: 'Long sword, spear, helmet, shield, gloves and ring mail. Honorable and very well armored.',
    kit: [['longsword', { wield: true, ench: 1 }], ['spear', { ench: 1 }], ['ringmail', { wear: true, ench: 1 }], ['helmet', { wear: true }], ['shield', { wear: true }], ['gloves', { wear: true }], ['apple', { qty: 6 }], ['carrot', { qty: 6 }]],
    skills: S(4, 3, 4, 2, 2, 2, 2, 3, 1, 1), intr: { 7: ['fast'] },
    ranks: ['Squire', 'Page', 'Knight-Errant', 'Sworn Blade', 'Banneret', 'Paladin', 'Protector', 'High Champion', 'Paragon'],
  },
  explorer: {
    name: 'Explorer', hpDie: 8, startHp: 11, startPw: 1, gold: 40, aligns: ['lawful', 'neutral'],
    stats: { str: 7, tgh: 7, agi: 7, pow: 10, spi: 9, prw: 7 }, weights: { str: 20, tgh: 20, agi: 20, pow: 20, spi: 10, prw: 10 },
    blurb: 'A pick-axe (dig through walls and floors!), a tinning kit and a tin opener. Fast, and great at finding things.',
    kit: [['pickaxe', { wield: true, ench: 2 }], ['leather', { wear: true }], ['tinningkit', {}], ['tinopener', {}], ['ration', { qty: 3 }]],
    skills: S(3, 4, 2, 3, 2, 3, 1, 2, 3, 1), intr: { 1: ['fast'], 10: ['warning'] },
    ranks: ['Digger', 'Surveyor', 'Field Hand', 'Cartographer', 'Excavator', 'Antiquarian', 'Delver', 'Professor', 'Discoverer'],
  },
  tourist: {
    name: 'Tourist', hpDie: 6, startHp: 8, startPw: 1, gold: 700, aligns: ['neutral'],
    stats: { str: 7, tgh: 7, agi: 7, pow: 7, spi: 7, prw: 7 }, weights: { str: 15, tgh: 15, agi: 15, pow: 20, spi: 15, prw: 20 },
    blurb: 'Darts, a camera, magic maps, healing potions, snacks and lots of gold. Shopkeepers will overcharge you! The hard mode.',
    kit: [['dart', { qty: 25, ench: 2 }], ['camera', {}], ['creditcard', {}], ['s_map', { qty: 4, known: true }], ['p_xheal', { qty: 2, known: true }], ['cookie', { qty: 3 }], ['banana', { qty: 2 }], ['apple', { qty: 2 }]],
    skills: S(2, 2, 2, 2, 2, 4, 1, 1, 2, 1), touristPrices: true, intr: {},
    ranks: ['Sightseer', 'Daytripper', 'Traveler', 'Backpacker', 'Globetrotter', 'Voyager', 'Adventurer', 'Jetsetter', 'World Wanderer'],
  },
};
NH.rankTitle = (p) => { const r = NH.CLASSES[p.cls].ranks; const i = [3, 6, 10, 14, 18, 22, 26, 30].filter(x => p.lvl >= x).length; return r ? r[i] : NH.CLASSES[p.cls].name; };

// ---------- Races ----------
NH.RACES = {
  human: { name: 'Human', adj: 'human', hp: 2, pw: 1, caps: { str: 25, tgh: 18, agi: 18, pow: 18, spi: 18, prw: 18 }, roles: Object.keys(NH.CLASSES), aligns: ['lawful', 'neutral', 'chaotic'], blurb: 'No special powers, but no weaknesses either.' },
  elf:   { name: 'Elf', adj: 'elven', hp: 1, pw: 2, caps: { str: 18, tgh: 16, agi: 20, pow: 20, spi: 20, prw: 20 }, bonus: { agi: 1, pow: 1 }, roles: ['wizard', 'ranger', 'cleric'], aligns: ['chaotic'], intr: ['sleepRes'], blurb: 'Graceful and magical. Never falls asleep. Not very tough.' },
  dwarf: { name: 'Dwarf', adj: 'dwarvish', hp: 4, pw: 0, caps: { str: 25, tgh: 20, agi: 18, pow: 16, spi: 16, prw: 16 }, bonus: { str: 1, tgh: 1 }, roles: ['warrior', 'explorer'], aligns: ['lawful'], blurb: 'Short, stout and strong. Lots of hit points. Not much magic.' },
  gnome: { name: 'Gnome', adj: 'gnomish', hp: 1, pw: 2, caps: { str: 18, tgh: 18, agi: 18, pow: 19, spi: 18, prw: 19 }, bonus: { pow: 1, prw: 1 }, roles: ['wizard', 'healer', 'ranger', 'explorer'], aligns: ['neutral'], blurb: 'Small and clever. Good with magic and gadgets.' },
  orc:   { name: 'Orc', adj: 'orcish', hp: 1, pw: 1, caps: { str: 19, tgh: 18, agi: 18, pow: 16, spi: 16, prw: 16 }, bonus: { str: 1 }, roles: ['warrior', 'wizard', 'rogue', 'ranger'], aligns: ['chaotic'], intr: ['poisonRes'], noCannibal: true, blurb: 'Rough and hardy. Immune to poison, and can eat anything.' },
};
NH.ALIGNS = { lawful: 'Lawful', neutral: 'Neutral', chaotic: 'Chaotic' };
NH.GODS = { lawful: 'Aurel', neutral: 'Vael', chaotic: 'Morrow' };
// Any role, race and alignment can go together (Chris's house rule: a lawful dwarven rogue is fine!)
NH.validCombo = (role, race, align) => !!NH.CLASSES[role] && !!NH.RACES[race] && !!NH.ALIGNS[align];
NH.statCap = (k) => { const p = NH.G && NH.G.player; return p && p.race ? NH.RACES[p.race].caps[k] : 25; };

// ---------- Point buy ----------
// Every ability starts at your role's minimum (plus your race's bonus).
// You get a pool of points to spend, 1 point per +1, up to 18 (or your race's limit).
NH.POINT_TOTAL = 72;
NH.statBase = (role, race) => { const R = NH.CLASSES[role], RA = NH.RACES[race]; const b = {}; for (const k in R.stats) b[k] = Math.min(RA.caps[k], R.stats[k] + ((RA.bonus || {})[k] || 0)); return b; };
NH.statBuyMax = (race, k) => Math.min(18, NH.RACES[race].caps[k]);
NH.pointPool = (role) => NH.POINT_TOTAL - Object.values(NH.CLASSES[role].stats).reduce((a, b) => a + b, 0);
NH.pointsLeft = (role, race, st) => { const b = NH.statBase(role, race); return NH.pointPool(role) - Object.keys(b).reduce((s, k) => s + (st[k] - b[k]), 0); };
// A good starting spread for the role, used as the default (and by Random hero)
// "from" lets us finish spending a hero's leftover points, starting from what they picked.
NH.suggestStats = (role, race, jitter, from) => {
  const R = NH.CLASSES[role], st = from ? { ...from } : NH.statBase(role, race);
  let left = NH.pointsLeft(role, race, st), guard = 0;
  while (left > 0 && guard++ < 500) {
    const open = Object.keys(st).filter(k => st[k] < NH.statBuyMax(race, k));
    if (!open.length) break;
    const k = jitter ? NH.weighted(open.map(k => [k, R.weights[k]])) : open.sort((a, b) => R.weights[b] / (st[b] - R.stats[b] + 1) - R.weights[a] / (st[a] - R.stats[a] + 1))[0];
    st[k]++; left--;
  }
  return st;
};
NH.validStats = (role, race, st) => !!st && Object.keys(NH.statBase(role, race)).every(k => st[k] >= NH.statBase(role, race)[k] && st[k] <= NH.statBuyMax(race, k)) && NH.pointsLeft(role, race, st) >= 0;

// (Old) roll abilities the classic way: start at the role's minimums, then hand out
// the rest of the points one at a time using the role's weights (respecting race limits)
NH.rollStats = (role, race) => {
  const R = NH.CLASSES[role], RA = NH.RACES[race];
  const st = { ...R.stats };
  let left = 72 - Object.values(st).reduce((a, b) => a + b, 0);
  let guard = 0;
  while (left > 0 && guard++ < 1000) {
    const k = NH.weighted(Object.entries(R.weights));
    if (st[k] < RA.caps[k] && st[k] < 18) { st[k]++; left--; }
  }
  for (const [k, v] of Object.entries(RA.bonus || {})) st[k] = Math.min(RA.caps[k], st[k] + v);
  // a little extra luck of the dice
  for (const k of Object.keys(st)) if (NH.chance(20)) st[k] = NH.clamp(st[k] + (NH.chance(50) ? 1 : -1), 3, RA.caps[k]);
  return st;
};

// Set up skills for a new hero: Basic in what you start with, Unskilled where you could learn, Restricted otherwise
NH.initSkills = (p) => {
  const R = NH.CLASSES[p.cls];
  p.skills = {};
  for (const [k, max] of Object.entries(R.skills)) p.skills[k] = { lvl: max > 0 ? 1 : 0, practice: 0, max };
  for (const it of p.inv) { const d = NH.ITEMS[it.key]; if (d.cls === 'weapon' && d.family && p.skills[d.family].max >= 2) p.skills[d.family].lvl = 2; }
  if (R.cls === 'monk' || R.martialMaster) p.skills.martial.lvl = 2;
  if (p.inv.some(i => NH.ITEMS[i.key].family === 'throwables' || i.key === 'dagger') && p.skills.throwables.max >= 2) p.skills.throwables.lvl = 2;
  for (const sp of p.spells) { const sc = NH.SPELL_SCHOOL[sp]; if (sc && p.skills[sc].max >= 2) p.skills[sc].lvl = 2; }
  p.skillSlots = 0;
};
NH.skillLvl = (k) => { const s = NH.G.player.skills && NH.G.player.skills[k]; return s ? s.lvl : 1; };
// to-hit and damage bonus for a skill level (restricted, unskilled, basic, skilled, expert, master)
NH.skillHit = (k) => [-4, -4, 0, 2, 3, 4][NH.skillLvl(k)];
NH.skillDmg = (k) => [-2, -2, 0, 1, 2, 3][NH.skillLvl(k)];
NH.skillReflex = () => 1;   // (skill now works through attackDifficulty below)
// ATTACK MINIGAME DIFFICULTY = weapon power versus your skill (Chris's rule).
// A stronger weapon makes the minigame harder; more skill makes it easier.
// Skill "ease" by level: Restricted, Unskilled, Basic, Skilled, Expert, Master.
NH.SKILL_EASE = [-0.15, -0.1, 0, 0.15, 0.3, 0.45];
NH.attackDifficulty = (power, skillKey) => NH.clamp(power - (skillKey ? NH.SKILL_EASE[NH.skillLvl(skillKey)] : 0), 0, 1);
// Bare-handed damage: martial arts gets much better with skill (and monks are masters)
NH.martialDice = () => { const L = NH.skillLvl('martial'); return NH.CLASSES[NH.G.player.cls].martialMaster ? ['1d4', '1d4', '1d8', '2d6', '3d6', '4d6'][L] : ['1d2', '1d2', '1d3', '1d4', '1d6', '1d8'][L]; };
// Using a skill gives practice. When you could advance, you're told.
NH.practice = (k, n = 1) => {
  const p = NH.G.player, s = p.skills && p.skills[k];
  if (!s || s.lvl === 0 || s.lvl >= s.max) return;
  const before = NH.canAdvance(k);
  s.practice += n;
  if (!before && NH.canAdvance(k)) NH.msg('You feel more confident in your skills. (Press X to train them.)', 'good');
};
NH.canAdvance = (k) => {
  const p = NH.G.player, s = p.skills && p.skills[k];
  return !!s && s.lvl > 0 && s.lvl < s.max && s.practice >= NH.practiceNeeded(s.lvl) && p.skillSlots >= NH.slotCost(s.lvl);
};
NH.advanceSkill = (k) => {
  const p = NH.G.player, s = p.skills[k];
  if (!NH.canAdvance(k)) return false;
  p.skillSlots -= NH.slotCost(s.lvl); s.lvl++;
  NH.msg(`You are now ${NH.SKILL_NAMES[s.lvl].toLowerCase()} at ${(NH.FAMILIES[k] || { name: NH.SCHOOLS[k] }).name.toLowerCase()}!`, 'good');
  return true;
};
// Spell failure depends on Power, level, armor and how skilled you are in that school
NH.spellFailFor = (key) => {
  const sc = NH.SPELL_SCHOOL[key];
  return NH.clamp(NH.derived().spellFail - (NH.skillLvl(sc) - 1) * 10, 0, 95);
};

// ---------- Exercise: abilities grow when you use them ----------
// Strength: fighting in melee, pushing boulders.     Abused by starving.
// Agility: landing hits and dodging attacks.
// Toughness: eating well and recovering from wounds. Abused by starving, being sick or choking.
// Power: learning spells from books.
// Spirit: casting spells, praying when it's wise.    Abused by angering your god.
// Prowess: perfect timing in attack minigames.
NH.exercise = (k, n = 1) => { const p = NH.G.player; p.exer = p.exer || {}; p.exer[k] = (p.exer[k] || 0) + n; };
const EXER_UP = {
  str: 'You must have been working out! You feel stronger.', agi: 'You feel more nimble. All that dodging paid off.',
  tgh: 'You feel hardier. Your body is getting used to this.', pow: 'Your mind feels sharper.',
  spi: 'You feel wiser and calmer.', prw: 'Your reflexes feel sharper. You can see the timing better.',
};
const EXER_DOWN = { str: 'You feel weaker. You need to eat better.', tgh: 'You feel fragile.', spi: 'You feel foolish.', agi: 'You feel clumsy.' };
NH.exerciseTurn = () => {
  const G = NH.G, p = G.player;
  p.exer = p.exer || {};
  // ongoing things: eating well is good for Toughness; starving is bad for Strength and Toughness
  if (G.turn % 10 === 0) {
    if (p.nutrition > 150 && p.nutrition < 1000) NH.exercise('tgh', 1);
    else if (p.nutrition < 50) { NH.exercise('str', -2); NH.exercise('tgh', -2); }
    else if (p.nutrition > 1500) NH.exercise('tgh', -1);
  }
  if (G.turn % 600 !== 0) return;
  for (const [k] of NH.ABILITIES) {
    const e = p.exer[k] || 0;
    if (e > 0 && p.stats[k] < NH.statCap(k) && NH.chance(Math.min(75, e * 2 - (p.stats[k] - 10) * 3))) { p.stats[k]++; NH.msg(EXER_UP[k], 'good'); }
    else if (e < 0 && p.stats[k] > 3 && !NH.has('sustain') && NH.chance(Math.min(75, -e * 3))) { p.stats[k]--; NH.msg(EXER_DOWN[k] || 'You feel a little worse.', 'warn'); }
    p.exer[k] = Math.trunc(e / 2);
  }
};

// ---------- Powers that come with your role and race ----------
NH.roleIntrinsics = (lvl, quiet) => {
  const p = NH.G.player, R = NH.CLASSES[p.cls];
  for (const prop of (R.intr && R.intr[lvl]) || []) if (!p.intr[prop]) { p.intr[prop] = true; if (!quiet) NH.msg(`You feel a new power: ${NH.PROPS[prop]}!`, 'good'); }
};

// ---------- Alignment ----------
// Your standing with your god. Killing hostile monsters raises it; killing peaceful ones lowers it a lot.
NH.adjAlign = (n) => { const p = NH.G.player; p.alignRec = NH.clamp((p.alignRec ?? 10) + n, -50, 20 + p.lvl); };
NH.alignWord = (r) => r >= 20 ? 'Piously' : r > 13 ? 'Devoutly' : r > 8 ? 'Fervently' : r >= 3 ? 'Stridently' : r > 0 ? 'Haltingly' : r === 0 ? 'Nominally' : r >= -3 ? 'Strayed' : r >= -8 ? 'Sinned' : 'Transgressed';
