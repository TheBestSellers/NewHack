// =============================================================
// magic.js — rings, scrolls, eating corpses, and the strange
// powers ("intrinsics") you can pick up along the way.
// Also: polymorphing, boulders, stinking clouds and punishment.
// game.js calls into this file. Want a new scroll? Add it to
// data.js, then add a "case" to NH.readScroll below.
// =============================================================
window.NH = window.NH || {};

// ---------------------------------------------------------------
// Properties: powers you can have, from rings or from your own body
// ---------------------------------------------------------------
NH.PROPS = {
  fireRes: 'Fire resistance', coldRes: 'Cold resistance', shockRes: 'Shock resistance', poisonRes: 'Poison resistance',
  sleepRes: 'Sleep resistance', telepathy: 'Telepathy', teleportitis: 'Teleportitis', teleControl: 'Teleport control',
  seeInvis: 'See invisible', invis: 'Invisibility', fast: 'Speed', regen: 'Regeneration', float: 'Levitation',
  hunger: 'Hunger', slowDigest: 'Slow digestion', aggravate: 'Aggravate monster', conflict: 'Conflict', warning: 'Warning',
  stealth: 'Stealth', freeAction: 'Free action', sustain: 'Sustain ability', polymorphitis: 'Polymorphitis',
  polyControl: 'Polymorph control', shapeProt: 'Protection from shape changers',
};

// Rings you are wearing right now
NH.wornRings = () => NH.G.player.rings.map(NH.invItem).filter(Boolean);
// Do you have this power? (from your body, a ring, or the monster you've turned into)
NH.has = (prop) => {
  const p = NH.G.player;
  if (p.intr && p.intr[prop]) return true;
  if (p.temp && p.temp[prop] > NH.G.turn) return true;                   // from a spell, for a while
  if (prop === 'telepathy' && p.status.telepathy) return true;
  if (prop === 'fast' && p.form && NH.MONSTERS[p.form].spd >= 18) return true;
  if (prop === 'float' && p.status.floatTemp > 0) return true;           // potion of levitation
  if (NH.wornRings().some(r => NH.ITEMS[r.key].prop === prop)) return true;
  // worn armor (speed boots, cloak of invisibility...) and amulets
  for (const id of Object.values(p.worn)) { const a = NH.invItem(id); if (a && NH.ITEMS[a.key].prop === prop) return true; }
  const am = p.amulet && NH.invItem(p.amulet);
  return !!(am && NH.ITEMS[am.key].prop === prop);
};
// Total bonus from "+N" rings of one kind (str, hit, dmg, ac, ...)
NH.ringBonus = (kind) => NH.wornRings().reduce((s, r) => s + (NH.ITEMS[r.key].ench === kind ? r.ench : 0), 0);
// An ability score including ring bonuses
NH.stat = (k) => {
  const p = NH.G.player;
  const gl = NH.invItem(p.worn.hands), hm = NH.invItem(p.worn.head);
  if (k === 'str' && gl && NH.ITEMS[gl.key].power) return 25;           // gauntlets of power
  const brill = hm && NH.ITEMS[hm.key].brilliance && (k === 'pow' || k === 'spi') ? hm.ench : 0;  // helm of brilliance
  return NH.clamp(p.stats[k] + NH.ringBonus(k) + brill, 3, 25);
};

// Losing an ability point (poison and so on). Sustain ability stops it.
NH.loseStat = (k, n = 1) => {
  const p = NH.G.player, name = NH.ABILITIES.find(a => a[0] === k)[1];
  if (NH.has('sustain')) { NH.msg(`You feel your ${name} wobble, but it holds steady.`, 'info'); return; }
  if (!p.statsMax) p.statsMax = { ...p.stats };   // remember your best, so restore ability can bring it back
  p.stats[k] = Math.max(3, p.stats[k] - n);
  NH.msg(`Your ${name} drops to ${p.stats[k]}.`, 'bad');
};

// Being frozen or put to sleep. Free action stops paralysis; sleep resistance stops sleep.
NH.paralyze = (turns, kind = 'freeze') => {
  const p = NH.G.player;
  if (kind === 'sleep' && NH.has('sleepRes')) { NH.msg('You yawn, but stay wide awake.', 'good'); return false; }
  if (kind === 'freeze' && NH.has('freeAction')) { NH.msg('You stiffen for a moment, then shake it off.', 'good'); return false; }
  p.status.paralyzed = Math.max(p.status.paralyzed, turns);
  return true;
};

// Getting a new body power. Each one has its own message.
const GAIN_MSG = {
  fireRes: "Your skin feels cool, like heat can't quite reach you now.",
  coldRes: "A warm glow spreads out from your belly. The cold won't bother you much.",
  shockRes: 'Your hair stands on end, then settles. Lightning seems less scary now.',
  poisonRes: 'Your stomach rumbles bravely. You feel hardier against poison.',
  sleepRes: "You feel wide awake, like you'll never need a nap again.",
  telepathy: 'A strange tingle buzzes behind your eyes. You can sense minds nearby!',
  teleportitis: 'You feel twitchy, like you might pop somewhere else at any moment.',
  teleControl: 'You feel very much in charge of where you end up.',
  seeInvis: 'Your eyes sharpen. Hidden things seem less hidden.',
  invis: "You look down... and can't see your own hands!",
  aggravate: 'You feel like everything in the dungeon is glaring at you.',
};
NH.gainIntrinsic = (prop) => {
  const p = NH.G.player;
  p.intr = p.intr || {};
  if (p.intr[prop]) return false;
  p.intr[prop] = true;
  NH.msg(GAIN_MSG[prop] || `You feel ${NH.PROPS[prop].toLowerCase()}.`, prop === 'aggravate' ? 'bad' : 'good');
  return true;
};

// ---------------------------------------------------------------
// Rings
// ---------------------------------------------------------------
// What happens the moment you put a ring on (or take it off).
// Some rings tell you what they are right away, others stay a mystery.
NH.ringChanged = (it, on) => {
  const G = NH.G, def = NH.ITEMS[it.key], known = () => (G.known[it.key] = true);
  const statNames = { str: 'stronger', tgh: 'tougher', agi: 'nimbler', pow: 'more powerful', spi: 'calmer and steadier', prw: 'sharper' };
  const statLow = { str: 'weaker', tgh: 'frailer', agi: 'clumsier', pow: 'drained', spi: 'jittery', prw: 'slow-witted' };
  if (def.ench && statNames[def.ench] && it.ench !== 0) {
    const up = (it.ench > 0) === on;
    NH.msg(`You feel ${up ? statNames[def.ench] : statLow[def.ench]}!`, up ? 'good' : 'warn'); known(); it.enchKnown = true;
    return;
  }
  switch (it.key) {
    case 'r_float':
      if (on) { NH.msg('You float gently up into the air!', 'info'); known(); }
      else NH.msg('You float gently back down to the floor.', 'info');
      break;
    case 'r_prot': if (it.ench !== 0) { NH.msg(on ? 'You feel a protective shimmer around you.' : 'The shimmer around you fades.', 'info'); known(); it.enchKnown = true; } break;
    case 'r_invis':
      if (!NH.has('seeInvis')) { NH.msg(on ? "Suddenly you can't see yourself!" : 'Your body fades back into view.', 'info'); known(); }
      break;
    case 'r_seeinv': if (NH.has('invis')) { NH.msg(on ? 'You can see yourself again, faintly, like a ghost.' : 'You fade from view again.', 'info'); known(); } break;
    case 'r_hunger': case 'r_slowdig': case 'r_aggr': case 'r_stealth': case 'r_warn': case 'r_conflict':
      break; // these keep their secret until you notice the effect
  }
  if (on && it.buc < 0) NH.msg('The ring tightens around your finger.', 'warn');
};

// Drop a ring down a sink to learn what it was (but you lose it!)
NH.SINK_MSG = {
  r_str: 'The faucet handle bends like it is made of rubber.', r_tgh: 'The pipes stop rattling for a moment, sturdy as a rock.',
  r_agi: 'The water spins around the drain in a perfect little dance.', r_pow: 'The sink hums with a faint glow.',
  r_spi: 'The dripping slows into a calm, steady rhythm.', r_prw: 'The drops fall upward for an instant, then think better of it.',
  r_acc: 'Every drop lands exactly in the middle of the drain.', r_dmg: 'The sink basin gets a little dent in it.',
  r_prot: 'The sink glows silver for a moment.', r_regen: 'The sink looks as good as new.',
  r_float: 'The sink seems to float a little, then settles.', r_tele: 'The sink vanishes... no, wait, it is back.',
  r_telecon: 'The sink vanishes and returns exactly where it was. Neat.', r_hunger: 'The sink gurgles hungrily and swallows a nearby crumb.',
  r_slowdig: 'The ring just sits in the drain. Slowly. Very slowly. Then it is gone.', r_aggr: 'Somewhere far away, something growls.',
  r_conflict: 'You hear loud arguing coming from the pipes.', r_warn: 'The pipes give a nervous little shudder.',
  r_stealth: 'The ring slips down the drain without a sound.', r_free: 'The ring slides down perfectly smoothly.',
  r_sustain: 'The water level stays exactly the same.', r_poisres: 'The water smells clean and fresh for a moment.',
  r_fireres: 'The hot water tap runs icy cold.', r_coldres: 'The cold water tap runs steaming hot.',
  r_shockres: 'Static crackles across the faucet.', r_invis: 'You see the ring go in, and then you see... nothing at all.',
  r_seeinv: 'For a moment you can see a tiny goblin plumber living in the pipes.', r_poly: 'The faucet briefly turns into a garden hose.',
  r_polycon: 'The faucet turns into a garden hose and then, politely, back again.', r_shapeprot: 'The sink looks very sure of itself.',
};

// ---------------------------------------------------------------
// Teleporting
// ---------------------------------------------------------------
NH.teleportPlayer = async () => {
  const G = NH.G, p = G.player, L = NH.lvl();
  let spot = null;
  if (NH.has('teleControl') && NH.ui && NH.ui.chooseFrom) {
    const names = { downstairs: 'the stairs down', upstairs: 'the stairs up', altar: 'the altar', fountain: 'the fountain', sink: 'the sink' };
    const opts = [{ label: 'Somewhere random', value: 'random' }];
    for (const f of L.features) if (L.seen[NH.idx(f.x, f.y)] && names[f.type]) opts.push({ label: `Next to ${names[f.type]}`, value: f });
    const pick = await NH.ui.chooseFrom('Your teleport control kicks in. Where to?', opts);
    if (pick && pick !== 'random') spot = NH.freeAdjacent(pick.x, pick.y);
    if (NH.ITEMS.r_telecon && NH.wornRings().some(r => r.key === 'r_telecon')) G.known.r_telecon = true;
  }
  if (!spot) spot = NH.randomFloor(L, (x, y) => NH.monAt(x, y) || NH.boulderAt(x, y));
  p.x = spot.x; p.y = spot.y; p.stuckTo = null;
  NH.render && NH.render.fx('teleport', {});
};
NH.levelTeleport = async () => {
  const G = NH.G;
  let to = null;
  if (NH.has('teleControl')) {
    const t = await NH.ui.askText(`To which floor do you want to go? (1-${NH.DUNGEON_DEPTH})`, String(Math.min(NH.DUNGEON_DEPTH, G.depth + 1)));
    const n = parseInt(t, 10); if (n >= 1 && n <= NH.DUNGEON_DEPTH) to = n;
  }
  if (!to) { do to = NH.rnd(Math.min(NH.DUNGEON_DEPTH, G.depth + 3)); while (to === G.depth && NH.DUNGEON_DEPTH > 1); }
  if (to === G.depth) { NH.msg('You shiver for a moment.', 'plain'); return; }
  NH.msg('You feel a lurch, and the world swirls around you!', 'warn');
  G.player.stuckTo = null;
  NH.enterLevel(to, 'fall');
  NH.msg(`You land on floor ${to}.`, 'info');
};

// ---------------------------------------------------------------
// Polymorph: turn into a monster for a while
// ---------------------------------------------------------------
const POLY_OK = (k) => !NH.MONSTERS[k].boss && !['shopkeeper', 'waterspirit'].includes(k);
NH.polymorph = async () => {
  const G = NH.G, p = G.player;
  let key = null;
  if (NH.has('polyControl')) {
    const t = (await NH.ui.askText('You can control the change! Become what kind of monster? (e.g. "giant ant")', '') || '').toLowerCase().trim();
    if (t) key = Object.keys(NH.MONSTERS).find(k => NH.MONSTERS[k].name === t || k === t) || null;
    if (t && !key) NH.msg(`You don't know what a "${t}" is.`, 'plain');
    if (key && !POLY_OK(key)) { NH.msg('That shape is too much for you.', 'plain'); key = null; }
    if (t === 'human' || t === 'yourself') { if (p.form) NH.revertForm(); else NH.msg('You feel like a new person.', 'plain'); return; }
  }
  if (!key) {
    const pool = Object.keys(NH.MONSTERS).filter(k => POLY_OK(k) && k !== p.form && NH.MONSTERS[k].lvl <= p.lvl + 4);
    key = NH.pick(pool);
  }
  NH.becomeForm(key);
};
NH.becomeForm = (key) => {
  const p = NH.G.player, def = NH.MONSTERS[key];
  if (!p.form) p.normal = { hp: p.hp, maxHp: p.maxHp };
  p.form = key; p.formTurns = 150 + NH.rn2(200);
  p.maxHp = Math.max(4, NH.roll(`${def.lvl + 2}d8`)); p.hp = p.maxHp;
  NH.msg(`Your body twists and bubbles... You turn into ${NH.an(def.name)}!`, 'warn');
  // big bodies burst out of armor, small ones slip out of it
  const big = def.shape === 'dragon' || def.shape === 'ogre';
  const handy = def.shape === 'humanoid' || def.shape === 'ogre';
  for (const slot of ['body', 'shield']) {
    const a = NH.invItem(p.worn[slot]); if (!a) continue;
    if (big && slot === 'body') { NH.takeFromInv(a, a.qty); NH.msg(`You burst right out of your ${NH.ITEMS[a.key].name}!`, 'bad'); }
    else if (!handy) { delete p.worn[slot]; NH.msg(`Your ${NH.ITEMS[a.key].name} falls off.`, 'warn'); }
  }
  if (!handy && p.wield) { NH.msg('You drop your weapon. These paws are not made for holding things.', 'warn'); p.wield = null; }
  if (def.touchStone) NH.msg('Anything you bite now is in for a nasty surprise...', 'info');
  NH.render && NH.render.fx('teleport', {});
};
NH.revertForm = () => {
  const p = NH.G.player;
  if (!p.form) return;
  p.form = null;
  p.maxHp = p.normal.maxHp; p.hp = Math.max(1, p.normal.hp);
  NH.msg('You return to your normal form!', 'info');
  NH.render && NH.render.fx('teleport', {});
};
// Can your current body hold weapons and wear things?
NH.canUseHands = () => { const f = NH.G.player.form; return !f || ['humanoid', 'ogre'].includes(NH.MONSTERS[f].shape); };

// ---------------------------------------------------------------
// Boulders: push them around by walking into them
// ---------------------------------------------------------------
NH.boulderAt = (x, y) => NH.lvl().items.find(i => i.key === 'boulder' && i.x === x && i.y === y);
NH.pushBoulder = (b, dx, dy) => {
  const L = NH.lvl(), bx = b.x + dx, by = b.y + dy;
  const f = NH.featureAt(L, bx, by);
  if (!NH.walkable(L, bx, by) || NH.monAt(bx, by) || NH.boulderAt(bx, by) || (f && f.type !== 'sink')) {
    NH.msg('You try to move the boulder, but it won\'t budge.', 'plain');
    return false;
  }
  b.x = bx; b.y = by;
  if (!NH.G.pushedBoulder) { NH.G.pushedBoulder = true; NH.msg('With great effort you push the boulder.', 'plain'); }
  return true;
};
NH.smashBoulder = (b) => { NH.lvl().items = NH.lvl().items.filter(i => i !== b); NH.msg('The boulder shatters into gravel!', 'info'); };

// ---------------------------------------------------------------
// Stinking clouds: hurt and choke anything inside them
// ---------------------------------------------------------------
NH.cloudAt = (x, y) => (NH.lvl().clouds || []).some(c => Math.abs(c.x - x) <= c.r && Math.abs(c.y - y) <= c.r);
NH.tickClouds = () => {
  const L = NH.lvl(), p = NH.G.player;
  if (!L.clouds || !L.clouds.length) return;
  for (const m of L.monsters) if (m.hp > 0 && NH.cloudAt(m.x, m.y) && !m.pet) {
    m.hp -= NH.rnd(4); m.aware = true;
    if (m.hp <= 0) NH.killMonster(m, true); else if (NH.chance(20)) m.sleep = Math.max(m.sleep, 3);
  }
  if (NH.cloudAt(p.x, p.y)) {
    if (NH.has('poisonRes')) NH.msg('You hold your breath. The stink doesn\'t bother you.', 'plain');
    else { NH.msg('You cough and choke on the foul cloud!', 'bad'); NH.hurtPlayer(NH.rnd(3), 'choking in a stinking cloud'); }
  }
  for (const c of L.clouds) c.turns--;
  L.clouds = L.clouds.filter(c => c.turns > 0);
};

// ---------------------------------------------------------------
// Scrolls
// ---------------------------------------------------------------
const POSTCARDS = [
  '"Hi from the surface! The weather is lovely. Remember to eat something green now and then. Love, Mom."',
  '"Dear adventurer, your library book is now 300 years overdue. Please return it."',
  '"Wish you were here! (We are at the beach. There are no monsters at the beach.)"',
  '"Congratulations! You may already have won a lifetime supply of apples!"',
  '"Your houseplants miss you. One of them has started talking. Come home soon."',
  '"Do not trust the floating eye. It knows what it did."',
];
NH.readScroll = async (it) => {
  const G = NH.G, p = G.player, L = NH.lvl();
  const known = () => (G.known[it.key] = true);
  const conf = p.status.confused > 0, buc = it.buc;
  switch (it.key) {
    case 's_ident': {
      known(); NH.msg('This is a scroll of identify.', 'info');
      const n = buc > 0 ? NH.rnd(4) : 1;
      for (let i = 0; i < n; i++) {
        const target = await NH.ui.chooseItem('What would you like to identify?', o => !NH.isIdentified(o));
        if (!target) break;
        NH.identify(target); NH.msg(`${target.letter} - ${NH.itemName(target)}.`, 'good');
      }
      break;
    }
    case 's_light': {
      if (buc < 0) { NH.msg('Darkness gathers around you for a moment.', 'warn'); break; }
      for (let y = p.y - 5; y <= p.y + 5; y++) for (let x = p.x - 5; x <= p.x + 5; x++) if (NH.inBounds(x, y) && (NH.walkable(L, x, y) || NH.isWallFace(L, x, y))) L.seen[NH.idx(x, y)] = 1;
      NH.msg(conf ? 'Tiny colored lights sparkle in the air around you.' : 'A bright light fills the area around you!', 'info');
      NH.render.fx('heal', {}); known(); break;
    }
    case 's_enchw': {
      const w = NH.wielded();
      if (!w || w.key === 'corpse') { NH.msg('Your hands twitch.', 'plain'); break; }
      if (buc >= 0 && w.ench > 5 && NH.chance(60)) { NH.takeFromInv(w, w.qty); NH.msg(`Your ${NH.ITEMS[w.key].name} glows violently and evaporates!`, 'bad'); known(); break; }
      w.ench += buc < 0 ? -1 : buc > 0 ? NH.rnd(2) : 1; w.enchKnown = true;
      NH.msg(`${NH.cap(NH.itemName(w, { article: false }))} glows ${buc < 0 ? 'black' : 'blue'} for a moment.`, 'good'); known(); break;
    }
    case 's_encha': {
      const worn = Object.values(p.worn).map(NH.invItem).filter(Boolean);
      if (!worn.length) { NH.msg('Your skin glows, then fades.', 'plain'); break; }
      const a = NH.pick(worn);
      if (buc >= 0 && a.ench > 3 && NH.chance(60)) { NH.takeFromInv(a, a.qty); NH.msg(`Your ${NH.ITEMS[a.key].name} glows violently and evaporates!`, 'bad'); known(); break; }
      a.ench += buc < 0 ? -1 : buc > 0 ? NH.rnd(2) : 1; a.enchKnown = true;
      NH.msg(`${NH.cap(NH.itemName(a, { article: false }))} glows silver for a moment.`, 'good'); known(); break;
    }
    case 's_uncurse': {
      if (conf) { for (const o of p.inv) if (NH.chance(30)) o.buc = NH.pick([-1, 0, 1]); NH.msg('You feel like you need some help... or maybe less? Your pack shimmers oddly.', 'warn'); break; }
      const targets = buc > 0 ? p.inv : p.inv.filter(NH.isWornOrWielded);
      if (buc >= 0) for (const o of targets) if (o.buc < 0) o.buc = 0;
      if (buc >= 0 && p.punished) { p.punished = false; NH.msg('The iron ball falls off your leg with a clunk!', 'good'); }
      NH.msg(buc < 0 ? 'You feel like you need some help.' : 'You feel like someone is helping you.', 'good'); known(); break;
    }
    case 's_tele':
      known();
      if (conf || buc < 0) await NH.levelTeleport();
      else { await NH.teleportPlayer(); NH.msg('You feel very jumpy!', 'info'); }
      break;
    case 's_gold': case 's_food': {
      const want = it.key === 's_gold' ? (i => i.key === 'gold') : (i => NH.ITEMS[i.key].cls === 'food');
      const found = L.items.filter(want);
      L.detected = (L.detected || []).concat(found.map(i => i.id));
      if (!found.length) NH.msg(it.key === 's_gold' ? 'You feel materially poor.' : 'Your nose twitches, but smells nothing tasty.', 'plain');
      else { NH.msg(it.key === 's_gold' ? `You feel very greedy, and sense gold! (${found.length} piles)` : 'Your nose twitches. You can smell food around this floor!', 'good'); known(); }
      break;
    }
    case 's_map': {
      if (conf) { NH.msg('Your mind fills with crazy scribbled lines!', 'warn'); break; }
      for (let y = 0; y < NH.MAP_H; y++) for (let x = 0; x < NH.MAP_W; x++) if (NH.walkable(L, x, y) || NH.isWallFace(L, x, y)) L.seen[NH.idx(x, y)] = 1;
      NH.msg('A map of the whole floor appears in your mind!', 'good'); known(); break;
    }
    case 's_destroy': {
      const worn = Object.values(p.worn).map(NH.invItem).filter(Boolean);
      if (!worn.length) { NH.msg('Your skin itches.', 'plain'); break; }
      const a = NH.pick(worn); NH.takeFromInv(a, a.qty);
      NH.msg(`Your ${NH.ITEMS[a.key].name} crumbles away into dust!`, 'bad'); known(); break;
    }
    case 's_fire': {
      known();
      if (conf) { NH.msg('The scroll catches fire and you burn your fingers. Ouch!', 'bad'); if (!NH.has('fireRes')) NH.hurtPlayer(1, 'a scroll of fire'); break; }
      NH.msg('The scroll erupts in a tower of flame!', 'warn');
      NH.render.fx('fire', {});
      const power = buc > 0 ? 3 : 1;
      for (const m of L.monsters.slice()) if (m.hp > 0 && NH.dist(m, p) <= 1 && !m.pet) { m.hp -= NH.roll(`${power + 1}d4`); m.aware = true; if (m.hp <= 0) NH.killMonster(m, true); }
      if (NH.has('fireRes')) NH.msg("But the flames don't feel hot at all.", 'good');
      else if (buc <= 0) NH.hurtPlayer(NH.rnd(4), 'reading a scroll of fire');
      break;
    }
    case 's_confmon':
      if (buc < 0) { p.status.confused += NH.rnd(10); NH.msg('Your head spins.', 'warn'); break; }
      p.status.glowHands = (p.status.glowHands || 0) + (buc > 0 ? 3 + NH.rnd(4) : 1 + NH.rnd(2));
      NH.msg('Your hands begin to glow purple. Your next hits will confuse monsters.', 'good'); known(); break;
    case 's_scare': {
      if (conf || buc < 0) { NH.msg('You hear maniacal laughter in the distance.', 'warn'); for (const m of L.monsters) { m.sleep = 0; m.aware = true; } break; }
      let n = 0;
      for (const m of L.monsters) if (m.hp > 0 && !m.pet && NH.dist(m, p) <= 8 && !NH.MONSTERS[m.key].boss && m.key !== 'shopkeeper') { m.flee = 20 + NH.rn2(20); n++; }
      NH.msg(n ? 'You hear terrified screams! Nearby monsters run away.' : 'You hear distant screaming.', 'good'); known(); break;
    }
    case 's_blank': NH.msg('This scroll seems to be blank.', 'plain'); known(); break;
    case 's_create':
      if (conf) { NH.spawnNear('newt', 3 + NH.rnd(4)); NH.msg('A crowd of very confused newts appears!', 'warn'); }
      else { NH.spawnNear(NH.randomMonsterKey(G.depth), buc < 0 ? 3 : 1); NH.msg('A monster appears next to you!', 'warn'); }
      known(); break;
    case 's_earth': {
      known(); NH.msg('The ceiling rumbles... Boulders fall from above!', 'warn');
      for (const [dx, dy] of NH.DIR8) {
        const x = p.x + dx, y = p.y + dy;
        if (!NH.walkable(L, x, y) || NH.boulderAt(x, y) || NH.featureAt(L, x, y)) continue;
        const m = NH.monAt(x, y);
        if (m) { m.hp -= NH.rnd(20); m.aware = true; if (m.hp <= 0) NH.killMonster(m, true); else if (NH.canSee(x, y)) NH.msg(`${NH.cap(NH.monName(m))} is hit by a boulder!`, 'good'); }
        NH.placeItem(NH.makeItem('boulder'), x, y);
      }
      if (buc <= 0) {
        if (p.worn.head) { NH.msg('A boulder bounces off your helmet. Bonk!', 'warn'); NH.hurtPlayer(2, 'a falling boulder'); }
        else { NH.msg('A boulder lands right on your head! OUCH!', 'bad'); NH.hurtPlayer(NH.rnd(20), 'a falling boulder'); }
      }
      break;
    }
    case 's_taming': {
      const r = conf ? 5 : 1; let n = 0;
      for (const m of L.monsters) {
        if (m.hp <= 0 || m.pet || NH.dist(m, p) > r || NH.MONSTERS[m.key].boss) continue;
        if (buc < 0) { m.aware = true; m.sleep = 0; continue; }
        if (m.key === 'shopkeeper') { m.peaceful = true; m.angry = false; NH.msg(`${NH.cap(NH.monName(m))} calms down.`, 'good'); n++; continue; }
        m.pet = true; m.peaceful = false; m.sleep = 0; n++;
        NH.msg(`${NH.cap(NH.MONSTERS[m.key].name)} looks at you with friendly eyes. It's on your side now!`, 'good');
      }
      if (!n) NH.msg(buc < 0 ? 'You hear angry growling.' : 'You feel kind of lonely.', 'plain'); else known();
      break;
    }
    case 's_banish': {
      known();
      if (conf) {
        NH.msg('In your confusion, you write down your own name...', 'bad');
        return NH.die('banished by their own scroll of banishment, read while confused'), true;
      }
      const t = ((await NH.ui.askText('What kind of monster do you want to banish? (type its name)', '')) || '').toLowerCase().trim();
      const key = Object.keys(NH.MONSTERS).find(k => NH.MONSTERS[k].name === t || k === t);
      if (!key) { NH.msg(t ? `Nothing called a "${t}" lives here. The scroll fizzles.` : 'The scroll fizzles.', 'plain'); break; }
      if (key === 'shopkeeper' || NH.MONSTERS[key].boss) { NH.msg('The scroll refuses. Some things cannot be sent away.', 'plain'); break; }
      if (buc < 0) { NH.spawnNear(key, 4); NH.msg(`Oops! The scroll calls a bunch of ${NH.MONSTERS[key].name}s TO you!`, 'bad'); break; }
      G.banished = G.banished || [];
      if (!G.banished.includes(key)) G.banished.push(key);
      for (const lv of Object.values(G.levels)) for (const m of lv.monsters) if (m.key === key) m.hp = 0;
      L.monsters = L.monsters.filter(m => m.hp > 0);
      NH.msg(`Every ${NH.MONSTERS[key].name} in the dungeon vanishes in a puff of smoke!`, 'good');
      break;
    }
    case 's_charge': {
      if (conf) { p.pw = p.maxPw; NH.msg('You feel charged up!', 'good'); known(); break; }
      known(); NH.msg('This is a charging scroll.', 'info');
      const w = await NH.ui.chooseItem('Charge which wand?', o => NH.ITEMS[o.key].cls === 'wand');
      if (!w) { p.pw = Math.min(p.maxPw, p.pw + 5); NH.msg('You feel a little charged up.', 'plain'); break; }
      if (buc < 0) { w.charges = 0; NH.msg('The wand vibrates briefly, then goes still.', 'bad'); break; }
      w.recharged = (w.recharged || 0) + 1;
      if (w.recharged > 1 && NH.chance(30 * (w.recharged - 1))) { NH.takeFromInv(w, 1); NH.msg('The wand is overcharged and explodes!', 'bad'); NH.hurtPlayer(NH.roll('2d6'), 'an exploding wand'); break; }
      w.charges += (buc > 0 ? 5 + NH.rnd(5) : 2 + NH.rnd(4)) * (w.key === 'w_dig' ? 6 : 1); w.chargesKnown = true;   // digging wands hold far more
      NH.msg(`${NH.cap(NH.itemName(w, { article: false }))} glows with fresh energy.`, 'good'); break;
    }
    case 's_punish':
      known();
      if (buc > 0 || conf) { NH.msg('You feel guilty about something.', 'plain'); break; }
      if (p.punished) { NH.msg('Your iron ball gets even heavier!', 'bad'); break; }
      p.punished = true; NH.msg('You are being punished for your misbehavior! A heavy iron ball is chained to your leg.', 'bad');
      NH.msg('(Remove curse or prayer can free you.)', 'info'); break;
    case 's_cloud': {
      known();
      const dir = await NH.ui.chooseDir('Where should the stinking cloud go? Pick a direction.');
      const [dx, dy] = dir || [0, 0];
      let x = p.x, y = p.y;
      for (let i = 0; i < 3 && NH.walkable(L, x + dx, y + dy); i++) { x += dx; y += dy; }
      L.clouds = L.clouds || [];
      L.clouds.push({ x, y, r: buc > 0 ? 2 : 1, turns: 10 + NH.rnd(10) });
      NH.msg('A foul green cloud billows out!', 'info');
      break;
    }
    case 's_amnesia': {
      L.seen.fill(0);
      const ks = Object.keys(G.known).filter(k => k !== 'p_water');
      if (!NH.mentalSave()) for (let i = 0; i < 3 && ks.length; i++) delete G.known[ks.splice(NH.rn2(ks.length), 1)[0]];
      NH.msg('Your mind goes pleasantly blank. Wait, where were you going again?', 'warn'); G.known.s_amnesia = true; break;
    }
    case 's_postcard': NH.msg('It is a postcard! It reads: ' + NH.pick(POSTCARDS), 'info'); known(); break;
  }
  return true;
};

// ---------------------------------------------------------------
// Eating corpses: almost every monster does something to you!
// ---------------------------------------------------------------
NH.corpseRotten = (it) => !NH.MONSTERS[it.corpseOf].corpse?.neverRots && NH.G.turn - it.age > 50;
NH.eatCorpse = async (it) => {
  const G = NH.G, p = G.player, def = NH.MONSTERS[it.corpseOf], c = def.corpse || {};
  if (c.stone && !(p.form && NH.MONSTERS[p.form].stoneImmune)) { NH.msg('You bite into the cockatrice. Bold. Also fatal.', 'bad'); NH.die('turned to stone by eating a cockatrice corpse'); return; }
  if (NH.corpseRotten(it)) { NH.msg('Ulch! That meat was rotten.', 'bad'); NH.hurtPlayer(NH.rnd(6), 'food poisoning from a rotten corpse'); return; }
  p.nutrition += 50 + def.lvl * 50;
  if (c.cannibal && !NH.RACES[p.race || 'human'].noCannibal) {
    NH.msg('You cannibal! You feel deeply ashamed of yourself.', 'bad');
    p.luck -= 2; NH.gainIntrinsic('aggravate');
  } else NH.msg(`This ${def.name} corpse tastes ${NH.pick(['terrible', 'like chicken', 'oddly crunchy', 'surprisingly okay', 'a bit like old socks'])}.`, 'plain');
  if (c.acidic) {
    NH.msg('Ack! That was really sour. Your stomach burns.', 'bad');
    if (p.status.stoning) { p.status.stoning = 0; NH.msg('...but the acid dissolves the stone in your veins!', 'good'); }
    NH.hurtPlayer(NH.rnd(8), 'eating an acidic corpse'); if (G.over) return;
  }
  if (c.poisonous) {
    if (NH.has('poisonRes')) NH.msg('That one was poisonous, but you seem fine.', 'good');
    else { NH.msg('Ecch! That must have been poisonous!', 'bad'); if (NH.chance(50)) NH.loseStat('str'); else NH.hurtPlayer(NH.rnd(10), 'a poisonous corpse'); if (G.over) return; }
  }
  if (c.cureStone && p.status.stoning) { p.status.stoning = 0; NH.msg('You feel limber again! The stone fades from your skin.', 'good'); }
  if (c.unstun && p.status.stunned) { p.status.stunned = 0; NH.msg('You feel steady on your feet again.', 'good'); }
  if (c.power) { p.pw = Math.min(p.maxPw + 1, p.pw + NH.rnd(3)); if (p.pw > p.maxPw) p.maxPw = p.pw; NH.msg('You feel a little spark of magic.', 'good'); }
  if (c.stun) { p.status.stunned = (p.status.stunned || 0) + 20 + NH.rn2(20); NH.msg('You feel wobbly, and everything is seeing double.', 'warn'); }
  if (c.hallu) { const sv = NH.mentalSave(); p.status.hallu += sv ? 60 : 200; NH.msg('Oh wow! Everything looks so... cosmic!', 'info'); }
  if (c.strength) { if (p.stats.str < NH.statCap('str')) { p.stats.str++; NH.msg(`You feel strong! Strength is now ${p.stats.str}.`, 'good'); } }
  if (c.gainLevel) { NH.msg('That was a bad idea... no wait, you feel more experienced!', 'good'); NH.gainXp(Math.max(1, (NH.XP_LEVELS[p.lvl] || p.xp + 1) - p.xp)); }
  if (c.toggleFast) {
    p.intr = p.intr || {};
    p.intr.fast = !p.intr.fast;
    NH.msg(p.intr.fast ? 'You feel quick! Everything else seems slow.' : 'You feel sluggish. Your speed is gone.', p.intr.fast ? 'good' : 'warn');
  }
  for (const prop of ['fireRes', 'coldRes', 'shockRes', 'poisonRes', 'sleepRes', 'telepathy', 'teleportitis', 'teleControl', 'polyControl', 'seeInvis', 'invis']) {
    if (c[prop] && NH.chance(c[prop])) NH.gainIntrinsic(prop);
  }
  if (c.mimic) {
    NH.msg("You can't resist the urge to pretend to be a pile of gold coins.", 'warn');
    p.status.mimicking = 20; p.status.paralyzed = Math.max(p.status.paralyzed, 20);
  }
  if (c.polymorph) { NH.msg('You feel a change coming over you.', 'warn'); await NH.polymorph(); }
};

// ---------------------------------------------------------------
// Things that happen to you every turn because of your powers
// ---------------------------------------------------------------
NH.magicTurn = async () => {
  const G = NH.G, p = G.player;
  // hunger rings and slow digestion
  if (NH.has('hunger')) p.nutrition--;
  if (NH.has('slowDigest') && G.turn % 20 !== 0) p.nutrition++;
  // being polymorphed wears off eventually
  if (p.form && --p.formTurns <= 0) NH.revertForm();
  if (NH.has('polymorphitis') && NH.chance(1)) { NH.msg('You feel a sudden change...', 'warn'); NH.G.known.r_poly = NH.G.known.r_poly || p.rings.some(id => NH.invItem(id)?.key === 'r_poly'); await NH.polymorph(); }
  if (NH.has('teleportitis') && NH.chance(1.2)) { NH.msg('You feel a wrenching sensation!', 'warn'); if (p.rings.some(id => NH.invItem(id)?.key === 'r_tele')) G.known.r_tele = true; await NH.teleportPlayer(); }
  if (p.status.stunned > 0 && --p.status.stunned === 0) NH.msg('You feel a bit steadier now.', 'info');
  if (p.status.mimicking > 0 && --p.status.mimicking === 0) NH.msg('You stop pretending to be gold. That was weird.', 'info');
  NH.tickClouds();
};
