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
  ooze:       { name: 'black ooze', lvl: 5, spd: 3, ac: 6, hp: '6d8', atk: [{ dmg: '3d4', verb: 'engulfs' }], color: 0x22202a, shape: 'blob', pattern: 'rain', freq: 1, xp: 60, corpse: { acidic: true, poisonous: true } },
  waterspirit:{ name: 'water spirit', lvl: 6, spd: 12, ac: -2, hp: '6d8', atk: [{ dmg: '1d4', verb: 'lashes' }, { dmg: '1d4', verb: 'lashes' }], color: 0x6ad3ff, shape: 'spirit', pattern: 'rain', freq: 0, xp: 80 },
  drake:      { name: 'ember drake', lvl: 7, spd: 9, ac: 2, hp: '8d8', atk: [{ dmg: '2d6', verb: 'bites' }, { dmg: '3d6', verb: 'breathes fire at you', fire: true }], color: 0xff6a2b, shape: 'dragon', pattern: 'sweep', freq: 1, xp: 200, corpse: { fireRes: 60, strength: true } },
  shopkeeper: { name: 'shopkeeper', lvl: 20, spd: 18, ac: -4, hp: '30d8', regen: true, atk: [{ dmg: '4d6', verb: 'smacks' }, { dmg: '4d6', verb: 'smacks' }, { dmg: '0d0', verb: 'casts a spell at you', spell: true }], color: 0xe6c068, shape: 'humanoid', pattern: 'dart', freq: 0, xp: 300, noWard: true, human: true, corpse: { cannibal: true } },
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
  changeling: { name: 'changeling', lvl: 4, spd: 12, ac: 6, hp: '4d8', atk: [{ dmg: '1d6', verb: 'slaps' }], color: 0x9ad05a, shape: 'blob', pattern: 'spray', freq: 2, xp: 40, shifter: true, corpse: { polymorph: true, polyControl: 15 } },
  mimic:      { name: 'mimic', lvl: 5, spd: 3, ac: 7, hp: '5d8', atk: [{ dmg: '3d4', verb: 'crushes you', stick: true }], color: 0xa0784a, shape: 'chest', pattern: 'heavy', freq: 2, xp: 50, mimic: true, corpse: { mimic: true } },
  ogre:       { name: 'ogre', lvl: 5, spd: 10, ac: 5, hp: '5d8', atk: [{ dmg: '2d5', verb: 'clubs you' }], color: 0x8a9a5a, shape: 'ogre', pattern: 'heavy', freq: 2, xp: 50, noWard: false, corpse: { strength: true } },
  wraith:     { name: 'wraith', lvl: 6, spd: 12, ac: 4, hp: '6d8', atk: [{ dmg: '1d6', verb: 'touches you', cold: true }], color: 0x2a2a3a, shape: 'ghost', pattern: 'sweep', freq: 1, xp: 80, corpseChance: 35, corpse: { gainLevel: true } },
};

// ---------- The big roster (build 0.4) ----------
// A compact way to write lots of monsters: M(name, level, speed, AC, hp dice, attacks, color, shape, dodge pattern, how common, extras)
// Attacks are written like 'bite 1d6' or 'sting 1d4 poison'. Words after the dice are special effects:
//   poison fire cold shock stick sleepy hallu teleport blind paralyze drain lycan:wolf rust disenchant brain spell steal stealGold stone
const atkOf = (str) => str.split(',').map(a => {
  const w = a.trim().split(' '), i = w.findIndex(x => /^\d+d\d+$/.test(x));
  const o = { verb: w.slice(0, i).join(' '), dmg: w[i] };
  for (const f of w.slice(i + 1)) { const [k, v] = f.split(':'); o[k] = v || true; }
  return o;
});
const M = (name, lvl, spd, ac, hp, atk, color, shape, pattern, freq, extra = {}) =>
  ({ name, lvl, spd, ac, hp, atk: atk ? atkOf(atk) : [], color, shape, pattern, freq, xp: 1 + lvl * lvl + (extra.xpBonus || 0), ...extra });
Object.assign(NH.MONSTERS, {
  // --- critters and vermin ---
  giantrat:   M('giant rat', 1, 10, 7, '1d8', 'bites 1d3', 0x7a6050, 'quad', 'dart', 3, { group: true }),
  bat:        M('bat', 0, 22, 8, '1d4', 'bites 1d4', 0x5a4a60, 'bat', 'dart', 3, { erratic: true, corpse: { stun: true }, scale: 0.7 }),
  coyote:     M('coyote', 1, 12, 7, '1d8', 'bites 1d3', 0xb89a6a, 'quad', 'dart', 3, { group: true }),
  fox:        M('fox', 1, 14, 7, '1d8', 'bites 1d3', 0xe07a30, 'quad', 'dart', 3),
  gecko:      M('gecko', 1, 6, 8, '1d6', 'bites 1d3', 0x7ad050, 'lizard', 'drift', 3),
  killerbee:  M('killer bee', 1, 18, -1, '1d5', 'stings 1d3 poison', 0xffd020, 'insect', 'swarm', 2, { group: true, scale: 0.6, corpse: { poisonous: true, poisonRes: 30 } }),
  centipede:  M('centipede', 2, 4, 3, '2d6', 'bites 1d3 poison', 0xc0a030, 'worm', 'drift', 2, { corpse: { poisonous: true, poisonRes: 15 } }),
  cavespider: M('cave spider', 1, 12, 3, '1d6', 'bites 1d2', 0x8a8a90, 'spider', 'swarm', 3, { group: true, scale: 0.6 }),
  giantspider:M('giant spider', 5, 15, 4, '5d8', 'bites 2d4 poison', 0x2a2030, 'spider', 'swarm', 2, { corpse: { poisonous: true, poisonRes: 33 } }),
  scorpion:   M('scorpion', 5, 15, 3, '5d8', 'pinches 1d2, stings 1d4 poison', 0xc03020, 'insect', 'swarm', 2, { corpse: { poisonous: true, poisonRes: 50 } }),
  giantbeetle:M('giant beetle', 5, 6, 4, '5d8', 'bites 3d6', 0x1a1a24, 'insect', 'heavy', 2, { scale: 1.3, corpse: { poisonous: true } }),
  snake:      M('snake', 4, 15, 3, '4d8', 'bites 1d6 poison', 0x8a6a3a, 'snake', 'dart', 2, { corpse: { poisonous: true, poisonRes: 27 } }),
  cobra:      M('cobra', 6, 18, 2, '6d8', 'bites 2d4 poison, spits venom 0d0 blind', 0x2a4a2a, 'snake', 'dart', 1, { corpse: { poisonous: true, poisonRes: 40 } }),
  crocodile:  M('crocodile', 6, 9, 5, '6d8', 'bites 4d2, lashes its tail 1d12', 0x4a7a3a, 'lizard', 'heavy', 1, { scale: 1.8 }),
  raven:      M('raven', 4, 20, 6, '4d6', 'pecks 1d4, claws at your eyes 0d0 blind', 0x1a1a2a, 'bird', 'dart', 2, { erratic: true }),
  vampbat:    M('vampire bat', 5, 20, 6, '5d6', 'bites 1d6 poison', 0x3a1a2a, 'bat', 'dart', 1, { erratic: true, corpse: { stun: true, poisonous: true } }),
  // --- dogs and big beasts ---
  // Dogs can be tamed by throwing them food. A tame dog grows up as it fights: little dog -> dog -> large dog.
  littledog:  M('little dog', 2, 18, 6, '2d8', 'bites 1d6', 0xd8c0a0, 'quad', 'dart', 1, { domestic: true, grows: 'dog', growXp: 25, scale: 0.75 }),
  dog:        M('dog', 4, 16, 5, '4d8', 'bites 1d6', 0xb89870, 'quad', 'dart', 1, { domestic: true, grows: 'largedog', growXp: 70 }),
  largedog:   M('large dog', 6, 15, 4, '6d8', 'bites 2d4', 0x8a6a4a, 'quad', 'dart', 1, { domestic: true, scale: 1.25 }),
  wolf:       M('wolf', 5, 12, 4, '5d8', 'bites 2d4', 0x8a8a8a, 'quad', 'dart', 2, { group: true }),
  warg:       M('warg', 7, 12, 4, '7d8', 'bites 2d6', 0x4a4038, 'quad', 'dart', 1, { scale: 1.4 }),
  winterwolf: M('winter wolf', 7, 12, 4, '7d8', 'bites 2d6, breathes frost at you 2d6 cold', 0xd8f0ff, 'quad', 'rain', 1, { scale: 1.3, corpse: { coldRes: 47 } }),
  hellhound:  M('hell hound', 12, 14, 2, '12d8', 'bites 3d6, breathes fire at you 3d6 fire', 0xa02010, 'quad', 'sweep', 1, { scale: 1.4, corpse: { fireRes: 80 } }),
  leocrotta:  M('leocrotta', 6, 18, 4, '6d8', 'claws 2d6, bites 2d6, claws 2d6', 0xc0a070, 'quad', 'dart', 1, { scale: 1.3 }),
  unicorn:    M('unicorn', 4, 24, 2, '4d10', 'butts 1d12, kicks 1d6', 0xf8f8ff, 'quad', 'dart', 1, { horn: true, drops: 'unihorn', shy: true, corpse: { poisonRes: 27 } }),
  ape:        M('ape', 4, 12, 6, '4d8', 'claws 1d3, claws 1d3, bites 1d6', 0x6a4a30, 'ogre', 'heavy', 2, { scale: 0.8 }),
  yeti:       M('yeti', 5, 15, 6, '5d8', 'claws 1d6, claws 1d6, bites 1d4', 0xf0f4ff, 'ogre', 'heavy', 1, { corpse: { coldRes: 33 } }),
  thunderbeast: M('thunder beast', 12, 12, 6, '12d8', 'tramples 2d8', 0x6a6a74, 'quad', 'heavy', 1, { scale: 2.0 }),
  mammoth:    M('war mammoth', 20, 12, 5, '20d8', 'butts 4d8, butts 4d8', 0x8a7060, 'quad', 'heavy', 1, { scale: 2.4, tusks: true }),
  // --- fungus, molds and jellies (don't touch!) ---
  yellowmold: M('yellow mold', 1, 0, 9, '1d8', '', 0xe0d040, 'fungus', 'drift', 2, { passive: 'poison', passiveDmg: '1d4', corpse: { poisonous: true, stun: true } }),
  brownmold:  M('brown mold', 1, 0, 9, '1d8', '', 0x8a6030, 'fungus', 'drift', 1, { passive: 'cold', passiveDmg: '6d4', corpse: { coldRes: 50 } }),
  greenmold:  M('green mold', 1, 0, 9, '1d8', '', 0x50c040, 'fungus', 'drift', 1, { passive: 'acid', passiveDmg: '4d6', corpse: { acidic: true } }),
  redmold:    M('red mold', 3, 0, 9, '3d8', '', 0xd03020, 'fungus', 'drift', 1, { passive: 'fire', passiveDmg: '0d4', corpse: { fireRes: 30 } }),
  shrieker:   M('shrieker', 2, 1, 7, '2d8', '', 0xa060c0, 'fungus', 'drift', 2, { shrieks: true }),
  boomspore:  M('boom spore', 1, 3, 10, '1d8', '', 0x9a9aa0, 'eye', 'drift', 2, { explode: '4d6', corpseChance: 0 }),
  acidblob:   M('acid blob', 1, 3, 8, '1d8', '', 0x9ad040, 'blob', 'drift', 2, { passive: 'acid', passiveDmg: '1d8', scale: 0.6, corpse: { acidic: true, neverRots: true } }),
  quivblob:   M('quivering blob', 5, 1, 8, '5d8', 'touches 1d8', 0xf0f0f0, 'blob', 'drift', 1, { corpse: { poisonRes: 50 } }),
  bluejelly:  M('blue jelly', 4, 0, 8, '4d8', '', 0x4a8aff, 'jelly', 'rain', 1, { passive: 'cold', passiveDmg: '0d6', corpse: { coldRes: 13, poisonRes: 13 } }),
  spottedjelly: M('spotted jelly', 5, 0, 8, '5d8', '', 0x6ad06a, 'jelly', 'rain', 1, { passive: 'acid', passiveDmg: '0d6', corpse: { acidic: true } }),
  jellycube:  M('jelly cube', 6, 6, 8, '6d8', 'engulfs 2d4 paralyze', 0x8ae0d0, 'jelly', 'rain', 1, { scale: 1.6, passive: 'paralyze', passiveDmg: '1d4', engulfsItems: true, corpse: { acidic: true, fireRes: 10, coldRes: 10, shockRes: 10, sleepRes: 10 } }),
  // --- kobolds, orcs, gnomes, dwarves, halflings, elves ---
  largekobold:M('large kobold', 1, 6, 10, '1d8', 'hits 2d4', 0xc05a3b, 'humanoid', 'spray', 3, { corpse: { poisonous: true } }),
  koboldshaman: M('kobold shaman', 2, 6, 6, '2d8', 'casts a spell 0d0 spell', 0x5a8ad0, 'humanoid', 'rain', 2, { corpse: { poisonous: true } }),
  halfling:   M('halfling', 1, 9, 10, '1d6', 'hits 1d6', 0x5a9a4a, 'humanoid', 'spray', 2, { scale: 0.8 }),
  orcshaman:  M('orc shaman', 3, 9, 5, '3d8', 'casts a spell 0d0 spell', 0x7a9ad0, 'humanoid', 'rain', 2),
  greatorc:   M('great orc', 3, 7, 10, '3d8', 'hits 1d8', 0x2a3a2a, 'humanoid', 'spray', 2, { group: true, scale: 1.1 }),
  orccaptain: M('orc captain', 5, 5, 10, '5d8', 'hits 2d4, hits 2d4', 0x4a5a2a, 'humanoid', 'heavy', 1, { scale: 1.2 }),
  gnomelord:  M('gnome lord', 2, 8, 10, '2d8', 'hits 1d8', 0x2a5ad0, 'humanoid', 'spray', 2),
  gnomeking:  M('gnome king', 5, 10, 10, '5d8', 'hits 2d6', 0xd02a6a, 'humanoid', 'heavy', 1, { crown: true }),
  dwarflord:  M('dwarf lord', 4, 6, 10, '4d8', 'swings at 2d4, swings at 2d4', 0x2a5ad0, 'humanoid', 'heavy', 1, { drops: 'pickaxe' }),
  dwarfking:  M('dwarf king', 6, 6, 10, '6d8', 'swings at 2d6, swings at 2d6', 0xd02a6a, 'humanoid', 'heavy', 1, { crown: true, drops: 'pickaxe' }),
  woodelf:    M('wood elf', 4, 12, 5, '4d8', 'hits 2d4', 0x3a8a3a, 'humanoid', 'dart', 2, { group: true, corpse: { sleepRes: 70 } }),
  greyelf:    M('grey elf', 6, 12, 5, '6d8', 'hits 2d6', 0xa0a0b0, 'humanoid', 'dart', 1, { corpse: { sleepRes: 70 } }),
  elflord:    M('elf lord', 8, 12, 10, '8d8', 'hits 2d4, hits 2d4', 0x4a6ad0, 'humanoid', 'dart', 1, { crown: true, corpse: { sleepRes: 70 } }),
  // --- people ---
  soldier:    M('soldier', 6, 10, 10, '6d8', 'hits 1d8', 0x8a7a4a, 'humanoid', 'spray', 1, { group: true, human: true, corpse: { cannibal: true }, drops: 'random' }),
  sergeant:   M('sergeant', 8, 10, 10, '8d8', 'hits 2d6', 0xa03a3a, 'humanoid', 'heavy', 1, { human: true, corpse: { cannibal: true }, drops: 'random' }),
  nurse:      M('nurse', 11, 6, 0, '11d8', 'tends to you 2d6 nurse', 0xf8f8ff, 'humanoid', 'drift', 1, { human: true, corpse: { cannibal: true } }),
  wererat:    M('wererat', 2, 12, 6, '2d8', 'bites 1d4 lycan:giantrat', 0x8a6a50, 'humanoid', 'dart', 1, { human: true, corpse: { cannibal: true } }),
  werewolf:   M('werewolf', 5, 12, 5, '5d8', 'bites 2d4 lycan:wolf', 0x6a6050, 'humanoid', 'dart', 1, { human: true, corpse: { cannibal: true } }),
  brainleech: M('brain leech', 9, 12, 5, '9d8', 'hits 1d4, reaches for your brain 2d1 brain', 0xa060c0, 'humanoid', 'hands', 1, { tentacles: true, corpse: { telepathy: 100 } }),
  elderleech: M('elder brain leech', 13, 12, 0, '13d8', 'hits 1d8, reaches for your brain 2d1 brain, reaches for your brain 2d1 brain', 0x7a30a0, 'humanoid', 'hands', 1, { tentacles: true, crown: true, corpse: { telepathy: 100 } }),
  tengu:      M('tengu', 6, 13, 5, '6d8', 'bites 1d7', 0xd04030, 'humanoid', 'dart', 1, { blinks: true, corpse: { teleportitis: 10, teleControl: 17 } }),
  homunculus: M('homunculus', 2, 12, 6, '2d8', 'bites 1d3 sleepy', 0x6ab05a, 'spirit', 'drift', 2, { scale: 0.6, corpse: { sleepRes: 10, poisonous: true } }),
  imp:        M('imp', 3, 12, 2, '3d8', 'claws 1d4', 0xc03030, 'spirit', 'dart', 2, { regen: true, scale: 0.7, corpseChance: 0 }),
  // --- the undead ---
  gnomezombie:M('gnome zombie', 1, 6, 10, '2d8', 'claws 1d6', 0x8a9a7a, 'humanoid', 'drift', 2, { undead: true, corpse: { rotten: true } }),
  orczombie:  M('orc zombie', 2, 6, 9, '2d8', 'claws 1d6', 0x6a7a5a, 'humanoid', 'drift', 2, { undead: true, corpse: { rotten: true } }),
  humanzombie:M('human zombie', 4, 6, 8, '4d8', 'claws 1d8', 0x9aa08a, 'humanoid', 'drift', 2, { undead: true, corpse: { rotten: true } }),
  giantzombie:M('giant zombie', 8, 8, 6, '8d8', 'claws 2d8, claws 2d8', 0x7a8a6a, 'ogre', 'heavy', 1, { undead: true, scale: 1.5, corpse: { rotten: true } }),
  ghoul:      M('ghoul', 3, 6, 4, '3d8', 'claws 1d2 paralyze, claws 1d3', 0x5a6a4a, 'humanoid', 'hands', 2, { undead: true, corpseChance: 0 }),
  mummy:      M('mummy', 6, 12, 4, '6d8', 'claws 2d4', 0xd8ccb0, 'humanoid', 'heavy', 1, { undead: true, bandages: true, corpse: { rotten: true } }),
  giantmummy: M('giant mummy', 8, 14, 3, '8d8', 'claws 3d4, claws 3d4', 0xc8bca0, 'ogre', 'heavy', 1, { undead: true, bandages: true, scale: 1.5, corpse: { rotten: true } }),
  skeleton:   M('skeleton', 12, 8, 4, '12d8', 'hits 2d6', 0xf0ecdc, 'humanoid', 'spray', 1, { undead: true, bony: true, corpseChance: 0 }),
  vampire:    M('vampire', 10, 12, 1, '10d8', 'claws 1d6, bites 1d6 drain', 0x6a1020, 'humanoid', 'hands', 1, { undead: true, regen: true, cape: true, corpseChance: 0 }),
  vampirelord:M('vampire lord', 12, 14, 0, '12d8', 'claws 1d8, bites 1d8 drain', 0x4a0010, 'humanoid', 'hands', 1, { undead: true, regen: true, cape: true, crown: true, corpseChance: 0 }),
  lich:       M('lich', 11, 6, 0, '11d8', 'touches you 1d10 cold, casts a spell 0d0 spell', 0xb0c0d0, 'humanoid', 'rain', 1, { undead: true, crown: true, corpse: { coldRes: 33 } }),
  demilich:   M('demilich', 14, 9, -2, '14d8', 'touches you 3d4 cold, casts a spell 0d0 spell', 0x90a0c0, 'humanoid', 'rain', 1, { undead: true, crown: true, corpse: { coldRes: 66 } }),
  // --- golems (no corpse) ---
  strawgolem: M('straw golem', 3, 12, 10, '3d8', 'claws 1d2, claws 1d2', 0xe0c060, 'golem', 'spray', 2, { corpseChance: 0 }),
  papergolem: M('paper golem', 3, 12, 10, '3d8', 'hits 1d3', 0xf8f8f0, 'golem', 'spray', 2, { corpseChance: 0, drops: 's_blank' }),
  ropegolem:  M('rope golem', 4, 9, 8, '4d8', 'chokes you 1d4 stick', 0xa08050, 'golem', 'hands', 1, { corpseChance: 0 }),
  claygolem:  M('clay golem', 11, 7, 7, '11d8', 'hits 3d10', 0xa06a40, 'golem', 'heavy', 1, { corpseChance: 0, scale: 1.4 }),
  stonegolem: M('stone golem', 14, 6, 5, '14d8', 'hits 3d8', 0x8a8a8a, 'golem', 'heavy', 1, { corpseChance: 0, scale: 1.5 }),
  glassgolem: M('glass golem', 16, 6, 1, '16d8', 'hits 2d8, hits 2d8', 0xc0f0ff, 'golem', 'heavy', 1, { corpseChance: 0, scale: 1.5, glassy: true }),
  irongolem:  M('iron golem', 18, 6, 3, '18d8', 'hits 4d10, breathes poison at you 4d6 poison', 0x6a6a78, 'golem', 'heavy', 1, { corpseChance: 0, scale: 1.7 }),
  // --- trolls, giants, ogres ---
  troll:      M('troll', 7, 12, 4, '7d8', 'hits 4d2, claws 4d2, bites 2d6', 0x5a8a4a, 'ogre', 'heavy', 1, { regen: true, revives: true }),
  icetroll:   M('ice troll', 9, 10, 2, '9d8', 'hits 2d6, claws 2d6 cold, bites 2d6', 0xc0e0ff, 'ogre', 'heavy', 1, { regen: true, revives: true, corpse: { coldRes: 60 } }),
  rocktroll:  M('rock troll', 9, 12, 0, '9d8', 'hits 3d6, claws 2d8, bites 2d6', 0x7a7070, 'ogre', 'heavy', 1, { regen: true, revives: true }),
  ogrelord:   M('ogre lord', 7, 12, 3, '7d8', 'clubs you 2d6', 0x7a8a4a, 'ogre', 'heavy', 1, { scale: 1.1, corpse: { strength: true } }),
  ogreking:   M('ogre king', 9, 14, 4, '9d8', 'clubs you 3d5', 0x9a6a3a, 'ogre', 'heavy', 1, { crown: true, scale: 1.2, corpse: { strength: true } }),
  hillgiant:  M('hill giant', 8, 10, 6, '8d8', 'hits 2d8', 0x9a7a5a, 'ogre', 'heavy', 1, { scale: 1.8, corpse: { strength: true } }),
  firegiant:  M('fire giant', 9, 12, 4, '9d8', 'hits 2d10 fire', 0xd05a2a, 'ogre', 'heavy', 1, { scale: 1.9, corpse: { strength: true, fireRes: 30 } }),
  frostgiant: M('frost giant', 10, 12, 3, '10d8', 'hits 2d12 cold', 0xa0c8ff, 'ogre', 'heavy', 1, { scale: 1.9, corpse: { strength: true, coldRes: 33 } }),
  ettin:      M('ettin', 10, 12, 3, '10d8', 'hits 2d8, hits 3d6', 0x8a7a6a, 'ogre', 'heavy', 1, { scale: 1.9, twoHeads: true }),
  stormgiant: M('storm giant', 16, 12, 3, '16d8', 'hits 2d12 shock', 0x6a8ad0, 'ogre', 'heavy', 1, { scale: 2.1, corpse: { strength: true, shockRes: 50 } }),
  titan:      M('titan', 16, 18, -3, '16d8', 'hits 2d8, casts a spell 0d0 spell', 0xf0e0a0, 'ogre', 'sweep', 1, { scale: 2.2, crown: true, corpse: { strength: true } }),
  minotaur:   M('minotaur', 15, 15, 6, '15d8', 'claws 3d10, claws 3d10, butts 2d8', 0x6a4028, 'ogre', 'heavy', 1, { scale: 1.8, horns: true }),
  centaur:    M('forest centaur', 5, 18, 3, '5d8', 'hits 1d8', 0x6a9a4a, 'centaur', 'dart', 1),
  mtncentaur: M('mountain centaur', 6, 20, 2, '6d8', 'hits 1d6, kicks 1d6', 0x7a7aa0, 'centaur', 'dart', 1),
  // --- strange things ---
  rustbeetle: M('rust beetle', 5, 18, 2, '5d8', 'touches you 0d0 rust, touches you 0d0 rust', 0xc0602a, 'insect', 'swarm', 1, { scale: 1.3 }),
  sapper:     M('sapper', 12, 12, -10, '12d8', 'claws 4d4 disenchant', 0x5a6ad0, 'quad', 'hands', 1),
  tunnelbrute:M('tunnel brute', 9, 6, 2, '9d8', 'claws 3d4, claws 3d4, bites 2d5', 0x3a2a20, 'ogre', 'heavy', 1, { digs: true, scale: 1.4 }),
  stonemuncher: M('stone muncher', 8, 9, -2, '8d8', 'bites 4d6', 0x7a7a6a, 'blob', 'heavy', 1, { phase: true, corpseChance: 0 }),
  devourer:   M('violet devourer', 15, 9, 6, '15d8', 'bites 2d8, swallows you 1d10 stick', 0x8040c0, 'worm', 'sweep', 1, { scale: 2.0 }),
  ceilinglurker: M('ceiling lurker', 10, 3, 3, '10d8', 'drops on you 1d8 stick', 0x3a3a3a, 'blob', 'rain', 1, { scale: 1.3 }),
  gorgon:     M('gorgon', 20, 12, 2, '20d8', 'bites 1d8 poison, stares at you 0d0 stone', 0x6a9a5a, 'humanoid', 'stonezone', 1, { snakeHair: true, corpseChance: 0 }),
  jabberwock: M('jabberwock', 15, 12, -2, '15d8', 'bites 2d10, claws 2d10', 0xe08a20, 'dragon', 'sweep', 1),
  // --- lights, vortices and elementals (no corpse) ---
  blindwisp:  M('blinding wisp', 3, 13, 0, '3d8', '', 0xfff060, 'spirit', 'drift', 2, { explode: 'blind', corpseChance: 0, scale: 0.7, erratic: true }),
  dustvortex: M('dust vortex', 4, 20, 2, '4d8', 'engulfs 0d0 blind', 0xb0a080, 'vortex', 'sweep', 2, { erratic: true, corpseChance: 0 }),
  icevortex:  M('ice vortex', 5, 20, 2, '5d8', 'engulfs 1d6 cold', 0xc0f0ff, 'vortex', 'sweep', 1, { erratic: true, corpseChance: 0 }),
  energyvortex: M('energy vortex', 6, 20, 2, '6d8', 'engulfs 1d6 shock', 0x80c0ff, 'vortex', 'sweep', 1, { erratic: true, corpseChance: 0 }),
  fireelem:   M('fire elemental', 8, 12, 2, '8d8', 'claws 3d4 fire', 0xff8030, 'spirit', 'sweep', 1, { scale: 1.6, corpseChance: 0 }),
  earthelem:  M('earth elemental', 8, 6, 2, '8d8', 'claws 4d6', 0x8a6a40, 'golem', 'heavy', 1, { scale: 1.7, phase: true, corpseChance: 0 }),
  airelem:    M('air elemental', 8, 36, 2, '8d8', 'engulfs 1d10', 0xe0f0ff, 'vortex', 'sweep', 1, { scale: 1.6, corpseChance: 0 }),
  waterelem:  M('water elemental', 8, 6, 2, '8d8', 'claws 5d6', 0x4a8aff, 'spirit', 'rain', 1, { scale: 1.6, corpseChance: 0 }),
  // --- dragons (eat one for its power!) ---
  reddragon:  M('red dragon', 15, 9, -1, '15d8', 'bites 3d8, breathes fire at you 6d6 fire', 0xd02a1a, 'dragon', 'sweep', 1, { corpse: { fireRes: 100, strength: true } }),
  whitedragon:M('white dragon', 15, 9, -1, '15d8', 'bites 3d8, breathes frost at you 4d6 cold', 0xf0f8ff, 'dragon', 'sweep', 1, { corpse: { coldRes: 100 } }),
  bluedragon: M('blue dragon', 15, 9, -1, '15d8', 'bites 3d8, breathes lightning at you 4d6 shock', 0x2a5ad0, 'dragon', 'sweep', 1, { corpse: { shockRes: 100 } }),
  greendragon:M('green dragon', 15, 9, -1, '15d8', 'bites 3d8, breathes poison gas at you 4d6 poison', 0x2a9a3a, 'dragon', 'sweep', 1, { corpse: { poisonRes: 100, poisonous: true } }),
  shadowdragon: M('shadow dragon', 15, 9, -1, '15d8', 'bites 3d8, breathes darkness at you 0d0 blind', 0x1a1a24, 'dragon', 'sweep', 1, { corpse: { seeInvis: 100 } }),
  // baby dragons hatch from dragon eggs and grow into adults
  babyreddragon:   M('baby red dragon', 6, 9, 2, '6d8', 'bites 2d6', 0xd02a1a, 'dragon', 'sweep', 0, { scale: 0.55, grows: 'reddragon', growXp: 300, corpse: { fireRes: 30 } }),
  babywhitedragon: M('baby white dragon', 6, 9, 2, '6d8', 'bites 2d6', 0xf0f8ff, 'dragon', 'sweep', 0, { scale: 0.55, grows: 'whitedragon', growXp: 300, corpse: { coldRes: 30 } }),
  babybluedragon:  M('baby blue dragon', 6, 9, 2, '6d8', 'bites 2d6', 0x2a5ad0, 'dragon', 'sweep', 0, { scale: 0.55, grows: 'bluedragon', growXp: 300, corpse: { shockRes: 30 } }),
  babygreendragon: M('baby green dragon', 6, 9, 2, '6d8', 'bites 2d6', 0x2a9a3a, 'dragon', 'sweep', 0, { scale: 0.55, grows: 'greendragon', growXp: 300, corpse: { poisonRes: 30 } }),
  babyshadowdragon:M('baby shadow dragon', 6, 9, 2, '6d8', 'bites 2d6', 0x1a1a24, 'dragon', 'sweep', 0, { scale: 0.55, grows: 'shadowdragon', growXp: 300, corpse: { seeInvis: 30 } }),
  // --- mimics ---
  largemimic: M('large mimic', 8, 3, 7, '8d8', 'crushes you 3d4 stick', 0x9a6a3a, 'chest', 'heavy', 1, { mimic: true, scale: 1.3, corpse: { mimic: true } }),
  giantmimic: M('giant mimic', 9, 3, 7, '9d8', 'crushes you 3d6 stick, crushes you 3d6 stick', 0x8a5a2a, 'chest', 'heavy', 1, { mimic: true, scale: 1.6, corpse: { mimic: true } }),
});

// ---------- Bosses: one waits at the bottom of every fifth floor ----------
// They seal the stairs down until they are beaten. Each has its own special trick.
NH.BOSSES = {
  5:  'goblinking', 10: 'silkmother', 15: 'thornmaw', 20: 'vesper', 25: 'pyraxis',
};
Object.assign(NH.MONSTERS, {
  goblinking: M('Grubnak the Goblin King', 8, 10, 4, '14d8', 'swings his cleaver at you 2d6, kicks 1d8', 0x6a9a3a, 'ogre', 'heavy', 0,
    { boss: true, unique: true, crown: true, scale: 1.4, summons: ['goblin', 'hillorc', 'greatorc'], intro: 'GRUBNAK THE GOBLIN KING', taunt: '"Who dares enter my throne room? Boys, get \'em!"', corpseChance: 0, xpBonus: 300 }),
  silkmother: M('the Silkmother', 13, 12, 1, '20d8', 'bites 2d8 poison, wraps you in silk 1d4 stick', 0x3a2a4a, 'spider', 'swarm', 0,
    { boss: true, unique: true, scale: 2.4, summons: ['cavespider', 'giantspider'], intro: 'THE SILKMOTHER, QUEEN OF WEBS', taunt: 'Thousands of tiny legs skitter in the dark...', corpseChance: 0, xpBonus: 800 }),
  thornmaw:   M('Thornmaw the Grotto Hydra', 17, 9, -1, '26d8', 'bites 2d8, bites 2d8, bites 2d8', 0x3a9a5a, 'dragon', 'sweep', 0,
    { boss: true, unique: true, regen: true, scale: 1.9, heads: 3, intro: 'THORNMAW, THE GROTTO HYDRA', taunt: 'Three heads rise out of the moss and hiss in harmony.', corpseChance: 0, xpBonus: 1500 }),
  vesper:     M('Vesper the Crystal Lich', 21, 12, -4, '30d8', 'touches you 3d6 cold, casts a spell 0d0 spell, casts a spell 0d0 spell', 0xc0a0ff, 'humanoid', 'rain', 0,
    { boss: true, unique: true, undead: true, crown: true, scale: 1.6, glassy: true, summons: ['skeleton', 'humanzombie', 'mummy'], intro: 'VESPER, THE CRYSTAL LICH', taunt: '"Another bright little spark, come to be preserved forever."', corpseChance: 0, xpBonus: 3000 }),
  pyraxis:    M('Pyraxis the Ember Wyrm', 25, 12, -5, '40d8', 'bites 3d8, claws 2d8, breathes a river of fire at you 6d6 fire', 0xff4a1a, 'dragon', 'sweep', 0,
    { boss: true, unique: true, scale: 2.4, intro: 'PYRAXIS, THE EMBER WYRM', taunt: 'The Amulet glows behind a mountain of scales. Two burning eyes open.', corpseChance: 0, xpBonus: 6000 }),
});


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
  club:       { cls: 'weapon', name: 'club', family: 'smashing', dmg: '1d6', freq: 3 },
  axe:        { cls: 'weapon', name: 'axe', family: 'swords', dmg: '1d6+1', freq: 3 },
  battleaxe:  { cls: 'weapon', name: 'battle-axe', family: 'swords', dmg: '2d6', freq: 1, minDepth: 6 },
  broadsword: { cls: 'weapon', name: 'broadsword', family: 'swords', dmg: '2d4', freq: 2, minDepth: 4 },
  curvedsword:{ cls: 'weapon', name: 'curved sword', family: 'swords', dmg: '1d10', freq: 1, minDepth: 6 },
  twohander:  { cls: 'weapon', name: 'two-handed sword', family: 'swords', dmg: '1d12+1', freq: 1, minDepth: 8 },
  saber:      { cls: 'weapon', name: 'silver saber', family: 'swords', dmg: '1d8+1', silver: true, freq: 1, minDepth: 10 },
  morningstar:{ cls: 'weapon', name: 'morning star', family: 'smashing', dmg: '2d4', freq: 2, minDepth: 4 },
  flail:      { cls: 'weapon', name: 'flail', family: 'smashing', dmg: '1d6+2', freq: 2, minDepth: 3 },
  halberd:    { cls: 'weapon', name: 'halberd', family: 'polearms', dmg: '1d10+1', freq: 1, minDepth: 6 },
  trident:    { cls: 'weapon', name: 'trident', family: 'polearms', dmg: '1d6+2', freq: 1, minDepth: 4 },
  pickaxe:    { cls: 'weapon', name: 'pick-axe', family: 'smashing', dmg: '1d6', freq: 1, digs: true },
  bow:        { cls: 'weapon', name: 'bow', family: 'projectiles', dmg: '1d2', launcher: true, freq: 2 },
  arrow:      { cls: 'weapon', name: 'arrow', family: 'projectiles', dmg: '1d6', ammo: true, freq: 3, stack: 10 },
  dart:       { cls: 'weapon', name: 'dart', family: 'throwables', dmg: '1d3', freq: 3, stack: 8 },
  star:       { cls: 'weapon', name: 'throwing star', family: 'throwables', dmg: '1d8', freq: 1, stack: 4 },
  // armor
  leather:    { cls: 'armor', name: 'leather armor', slot: 'body', ac: 2, freq: 4 },
  ringmail:   { cls: 'armor', name: 'ring mail', slot: 'body', ac: 3, freq: 3 },
  helmet:     { cls: 'armor', name: 'helmet', slot: 'head', ac: 1, freq: 4 },
  gloves:     { cls: 'armor', name: 'leather gloves', slot: 'hands', ac: 1, freq: 5 },
  shield:     { cls: 'armor', name: 'small shield', slot: 'shield', ac: 1, freq: 3 },
  bigshield:  { cls: 'armor', name: 'large shield', slot: 'shield', ac: 2, freq: 1, minDepth: 5 },
  chainmail:  { cls: 'armor', name: 'chain mail', slot: 'body', ac: 5, freq: 2, minDepth: 3 },
  splintmail: { cls: 'armor', name: 'splint mail', slot: 'body', ac: 6, freq: 1, minDepth: 7 },
  platemail:  { cls: 'armor', name: 'plate mail', slot: 'body', ac: 7, freq: 1, minDepth: 10 },
  moonsilver: { cls: 'armor', name: 'moonsilver mail', slot: 'body', ac: 6, freq: 1, minDepth: 12 },
  cloakprot:  { cls: 'armor', name: 'cloak of protection', slot: 'cloak', ac: 3, freq: 1, minDepth: 4 },
  cloakdisp:  { cls: 'armor', name: 'cloak of displacement', slot: 'cloak', ac: 1, prop: 'displace', freq: 1, minDepth: 4 },
  cloakinvis: { cls: 'armor', name: 'cloak of invisibility', slot: 'cloak', ac: 1, prop: 'invis', freq: 1, minDepth: 4 },
  boots:      { cls: 'armor', name: 'leather boots', slot: 'feet', ac: 1, freq: 3 },
  speedboots: { cls: 'armor', name: 'speed boots', slot: 'feet', ac: 1, prop: 'fast', freq: 1, minDepth: 6 },
  levboots:   { cls: 'armor', name: 'levitation boots', slot: 'feet', ac: 1, prop: 'float', freq: 1 },
  helmbrill:  { cls: 'armor', name: 'helm of brilliance', slot: 'head', ac: 1, brilliance: true, freq: 1, minDepth: 6 },
  helmtele:   { cls: 'armor', name: 'helm of telepathy', slot: 'head', ac: 1, prop: 'telepathy', freq: 1, minDepth: 6 },
  gauntlets:  { cls: 'armor', name: 'gauntlets of power', slot: 'hands', ac: 1, power: true, freq: 1, minDepth: 8 },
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
  p_speed:    { cls: 'potion', name: 'speed', freq: 2 },
  p_seeinv:   { cls: 'potion', name: 'see invisible', freq: 2 },
  p_lev:      { cls: 'potion', name: 'levitation', freq: 2 },
  p_enlight:  { cls: 'potion', name: 'enlightenment', freq: 1 },
  p_poly:     { cls: 'potion', name: 'polymorph', freq: 1 },
  p_booze:    { cls: 'potion', name: 'booze', freq: 2 },
  p_sick:     { cls: 'potion', name: 'sickness', freq: 2 },
  p_blind:    { cls: 'potion', name: 'blindness', freq: 2 },
  p_restore:  { cls: 'potion', name: 'restore ability', freq: 2 },
  p_energy:   { cls: 'potion', name: 'gain energy', freq: 2 },
  p_fullheal: { cls: 'potion', name: 'full healing', freq: 1 },
  p_objdet:   { cls: 'potion', name: 'object detection', freq: 2 },
  p_mondet:   { cls: 'potion', name: 'monster detection', freq: 2 },
  p_acid:     { cls: 'potion', name: 'acid', freq: 2 },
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
  w_missile:  { cls: 'wand', name: 'magic missile', dmg: '2d6', freq: 3 },
  w_cold:     { cls: 'wand', name: 'cold', dmg: '6d6', freq: 1 },
  w_lightning:{ cls: 'wand', name: 'lightning', dmg: '6d6', freq: 1 },
  w_tele:     { cls: 'wand', name: 'teleportation', freq: 2 },
  w_poly:     { cls: 'wand', name: 'polymorph', freq: 1 },
  w_slow:     { cls: 'wand', name: 'slow monster', freq: 2 },
  w_speed:    { cls: 'wand', name: 'speed monster', freq: 2 },
  w_invis:    { cls: 'wand', name: 'make invisible', freq: 2 },
  w_undead:   { cls: 'wand', name: 'undead turning', freq: 2 },
  w_light:    { cls: 'wand', name: 'light', freq: 3 },
  w_nothing:  { cls: 'wand', name: 'nothing', freq: 1 },
  w_wish:     { cls: 'wand', name: 'wishing', freq: 0.3, minDepth: 8 },
  // amulets (put on with P, only one at a time)
  a_life:     { cls: 'amulet', name: 'life saving', freq: 1 },
  a_esp:      { cls: 'amulet', name: 'ESP', prop: 'telepathy', freq: 2 },
  a_strangle: { cls: 'amulet', name: 'strangulation', freq: 1 },
  a_reflect:  { cls: 'amulet', name: 'reflection', prop: 'reflect', freq: 1 },
  a_poison:   { cls: 'amulet', name: 'versus poison', prop: 'poisonRes', freq: 2 },
  // gems: real ones are worth a fortune, glass is worth nothing. Unicorns love real gems!
  g_ruby:     { cls: 'gem', name: 'ruby', color: 'red', real: true, freq: 1 },
  g_sapphire: { cls: 'gem', name: 'sapphire', color: 'blue', real: true, freq: 1 },
  g_emerald:  { cls: 'gem', name: 'emerald', color: 'green', real: true, freq: 1 },
  g_diamond:  { cls: 'gem', name: 'diamond', color: 'white', real: true, freq: 1 },
  g_glassr:   { cls: 'gem', name: 'worthless piece of red glass', color: 'red', freq: 2 },
  g_glassb:   { cls: 'gem', name: 'worthless piece of blue glass', color: 'blue', freq: 2 },
  g_glassg:   { cls: 'gem', name: 'worthless piece of green glass', color: 'green', freq: 2 },
  g_glassw:   { cls: 'gem', name: 'worthless piece of white glass', color: 'white', freq: 2 },
  luckstone:  { cls: 'gem', name: 'luckstone', color: 'gray', stone: true, freq: 1 },
  loadstone:  { cls: 'gem', name: 'loadstone', color: 'gray', stone: true, freq: 1 },
  // food
  ration:     { cls: 'food', name: 'food ration', nutrition: 800, freq: 4 },
  apple:      { cls: 'food', name: 'apple', nutrition: 50, freq: 4 },
  creampie:   { cls: 'food', name: 'cream pie', nutrition: 100, freq: 3 },
  cookie:     { cls: 'food', name: 'fortune cookie', nutrition: 40, freq: 3 },
  carrot:     { cls: 'food', name: 'carrot', nutrition: 50, freq: 2 },
  banana:     { cls: 'food', name: 'banana', nutrition: 80, freq: 2 },
  wolfsbane:  { cls: 'food', name: 'sprig of wolfsbane', nutrition: 40, freq: 1 },
  royaljelly: { cls: 'food', name: 'lump of royal jelly', nutrition: 200, freq: 1 },
  waybread:   { cls: 'food', name: 'waybread wafer', nutrition: 800, freq: 1 },
  tripe:      { cls: 'food', name: 'tripe ration', nutrition: 200, freq: 2 },
  // tools (use them with Apply, the a key)
  bag:        { cls: 'tool', name: 'magic bag', freq: 1 },
  stethoscope:{ cls: 'tool', name: 'stethoscope', freq: 2 },
  tinopener:  { cls: 'tool', name: 'tin opener', freq: 2 },
  tinningkit: { cls: 'tool', name: 'tinning kit', freq: 1 },
  tinwhistle: { cls: 'tool', name: 'tin whistle', freq: 2 },
  magicwhistle:{ cls: 'tool', name: 'magic whistle', freq: 1 },
  // food you have to open or that can hatch
  tin:        { cls: 'food', name: 'tin', nutrition: 0, freq: 3 },
  egg:        { cls: 'food', name: 'egg', nutrition: 80, freq: 3 },
  // spellbooks: read them (r) to learn a spell, then cast it (Z)
  b_force:    { cls: 'book', name: 'force bolt', spell: 'forcebolt', lvl: 1, freq: 2 },
  b_heal:     { cls: 'book', name: 'healing', spell: 'healing', lvl: 1, freq: 2 },
  b_tele:     { cls: 'book', name: 'teleport away', spell: 'teleself', lvl: 3, freq: 1 },
  b_way:      { cls: 'book', name: 'wayfinding', spell: 'wayfinding', lvl: 4, freq: 1 },
  b_poly:     { cls: 'book', name: 'polymorph self', spell: 'polyself', lvl: 5, freq: 1 },
  b_shape:    { cls: 'book', name: 'shape mastery', spell: 'shapemastery', lvl: 5, freq: 1 },
  unihorn:    { cls: 'tool', name: 'unicorn horn', freq: 0 },
  blindfold:  { cls: 'tool', name: 'blindfold', freq: 2 },
  oillamp:    { cls: 'tool', name: 'oil lamp', looks: 'lamp', freq: 2 },
  magiclamp:  { cls: 'tool', name: 'magic lamp', looks: 'lamp', freq: 0.4 },
  mirror:     { cls: 'tool', name: 'mirror', freq: 2 },
  camera:     { cls: 'tool', name: 'flash camera', freq: 1 },
  marker:     { cls: 'tool', name: 'magic marker', freq: 0.5, minDepth: 5 },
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
  tinopener: 30, tinningkit: 30, tinwhistle: 10, magicwhistle: 10, tin: 5, egg: 9,
  b_force: 100, b_heal: 100, b_tele: 300, b_way: 400, b_poly: 500, b_shape: 500,
  club: 3, axe: 8, battleaxe: 40, broadsword: 10, curvedsword: 80, twohander: 50, saber: 75, morningstar: 10, flail: 4, halberd: 10, trident: 5,
  pickaxe: 50, bow: 60, arrow: 2, dart: 2, star: 5,
  bigshield: 10, chainmail: 75, splintmail: 80, platemail: 600, moonsilver: 240, cloakprot: 50, cloakdisp: 50, cloakinvis: 60,
  boots: 8, speedboots: 50, levboots: 30, helmbrill: 50, helmtele: 50, gauntlets: 50,
  p_speed: 200, p_seeinv: 50, p_lev: 200, p_enlight: 200, p_poly: 200, p_booze: 50, p_sick: 50, p_blind: 150, p_restore: 100,
  p_energy: 150, p_fullheal: 200, p_objdet: 150, p_mondet: 150, p_acid: 250,
  w_missile: 150, w_cold: 175, w_lightning: 175, w_tele: 200, w_poly: 200, w_slow: 150, w_speed: 150, w_invis: 150,
  w_undead: 150, w_light: 100, w_nothing: 100, w_wish: 500,
  a_life: 150, a_esp: 150, a_strangle: 150, a_reflect: 150, a_poison: 150,
  g_ruby: 3500, g_sapphire: 3000, g_emerald: 2500, g_diamond: 4000, g_glassr: 3500, g_glassb: 3000, g_glassg: 2500, g_glassw: 4000,
  luckstone: 60, loadstone: 1,
  cookie: 7, carrot: 7, banana: 9, wolfsbane: 7, royaljelly: 15, waybread: 45, tripe: 15,
  unihorn: 100, blindfold: 20, oillamp: 10, magiclamp: 10, mirror: 10, camera: 200, marker: 50,
};
// Kinds of shops. cls = which item classes they sell (none = everything)
NH.SHOP_KINDS = [
  { name: 'general store', freq: 35 },
  { name: 'weapon shop', cls: ['weapon'], freq: 10 },
  { name: 'armor shop', cls: ['armor'], freq: 10 },
  { name: 'apothecary', cls: ['potion'], freq: 10 },
  { name: 'bookstore', cls: ['scroll', 'book'], freq: 10 },
  { name: 'delicatessen', cls: ['food'], freq: 8 },
  { name: 'magic shop', cls: ['ring', 'wand', 'amulet'], freq: 8 },
  { name: 'tool shop', cls: ['tool'], freq: 5 },
  { name: 'gem shop', cls: ['gem'], freq: 4 },
];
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
