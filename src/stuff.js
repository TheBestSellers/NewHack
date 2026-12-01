// =============================================================
// stuff.js — the weight of things:
//   * every item weighs something
//   * how much you can carry depends on Strength and Toughness
//   * carry too much and you slow down (Burdened, Stressed, Strained,
//     Overtaxed, Overloaded)
//   * chests and large boxes: some locked, some trapped, full of loot
// =============================================================
window.NH = window.NH || {};

// ---------- Weights ----------
// Game weights, not real ones (think Skyrim or Diablo): small magic things weigh next to nothing,
// weapons and armor are what fill your pack. Roughly: potion 2, scroll 1, sword 10, plate mail 55.
// You can carry about 250 (weak) to 400 (a strong warrior) before slowing down.
// Any item in the fun file can set its own "weight", which wins over these.
const W = {
  // weapons
  dagger: 2, shortsword: 6, longsword: 10, mace: 10, hammer: 14, staff: 6, spear: 8, club: 6, axe: 10, battleaxe: 20,
  broadsword: 12, curvedsword: 8, twohander: 22, saber: 8, morningstar: 16, flail: 8, halberd: 20, trident: 10, pickaxe: 12,
  bow: 6, arrow: 0.1, dart: 0.2, star: 0.2,
  // armor
  leather: 15, ringmail: 25, chainmail: 35, splintmail: 45, platemail: 55, moonsilver: 15,
  helmet: 5, helmbrill: 5, helmtele: 5, gloves: 2, gauntlets: 6, shield: 10, bigshield: 18,
  boots: 4, speedboots: 3, levboots: 3, cloakprot: 3, cloakdisp: 3, cloakinvis: 3,
  // food
  ration: 4, apple: 1, creampie: 1, cookie: 0.2, carrot: 1, banana: 1, wolfsbane: 0.2, royaljelly: 1, waybread: 2, tripe: 2, tin: 1, egg: 0.2,
  // tools
  bag: 3, stethoscope: 1, tinopener: 1, tinningkit: 5, tinwhistle: 1, magicwhistle: 1, unihorn: 4, blindfold: 0.5, oillamp: 3, magiclamp: 3,
  mirror: 2, camera: 3, marker: 1, skeletonkey: 1, lockpick: 0.5, creditcard: 0.1,
  // stones, big stuff (boulders and statues are too heavy to lift on purpose)
  luckstone: 1, loadstone: 200, boulder: 6000, statue: 2500, chest: 120, largebox: 80, amulet: 1,
};
const CLS_W = { potion: 2, scroll: 1, ring: 1, wand: 2, amulet: 1, book: 5, gem: 1, weapon: 10, armor: 15, food: 1, tool: 2, container: 80 };
NH.weight = (it) => {
  const def = NH.ITEMS[it.key];
  if (def.cls === 'gold') return Math.ceil(it.qty / 500);   // 500 coins weigh 1
  let w;
  if (it.key === 'corpse') { const m = NH.MONSTERS[it.corpseOf]; w = Math.min(300, (m.lvl + 1) * 6 * ((m.scale || 1) ** 2)); }   // big monsters make heavy corpses
  else w = def.weight ?? W[it.key] ?? CLS_W[def.cls] ?? 2;
  w *= it.qty || 1;
  if (it.contents) {
    const inside = it.contents.reduce((s, c) => s + NH.weight(c), 0);
    w += it.key === 'bag' ? Math.ceil(inside / (it.buc > 0 ? 4 : it.buc < 0 ? 0.5 : 2)) : inside;   // the magic bag makes things lighter
  }
  return Math.round(w);
};
NH.invWeight = () => NH.G.player.inv.reduce((s, i) => s + NH.weight(i), 0) + Math.ceil(NH.G.player.gold / 500);
// How much you can carry before you are slowed down
NH.capacity = () => Math.min(600, 10 * (NH.stat('str') + NH.stat('tgh')) + 50);
NH.BURDEN = ['Unencumbered', 'Burdened', 'Stressed', 'Strained', 'Overtaxed', 'Overloaded'];
// 0 = fine ... 5 = can't move. Pass extra weight to ask "what if I picked this up?"
NH.burden = (extra = 0) => {
  const wt = NH.invWeight() + extra - NH.capacity();
  if (wt <= 0) return 0;
  return Math.min(5, Math.floor(wt * 2 / NH.capacity()) + 1);
};
// Monsters get this many times more moves than usual when you're weighed down
NH.burdenSlow = () => [1, 4 / 3, 2, 3, 4, 8][NH.burden()];
NH.liftCheck = async (it) => {
  const now = NH.burden(), after = NH.burden(NH.weight(it));
  if (after >= 5) { NH.msg(`There is ${NH.itemName(it)} here, but you can't lift any more.`, 'warn'); return false; }
  if (after > now && after >= 1) {
    const how = ['', 'a little trouble', 'some trouble', 'a lot of trouble', 'great difficulty'][after];
    return NH.ui.confirm(`You have ${how} lifting ${NH.itemName(it)}. You will be ${NH.BURDEN[after]}. Continue?`);
  }
  return true;
};
NH.burdenTurn = () => {
  const G = NH.G, b = NH.burden(), lastBurden = G.lastBurden || 0;
  if (b !== lastBurden) {
    NH.msg(b > lastBurden ? `Your load is heavy. You are now ${NH.BURDEN[b]}.${b >= 2 ? ' You move slowly and cannot heal.' : ''}` : b === 0 ? 'Your movements are now unencumbered.' : `Your load is lighter. You are now ${NH.BURDEN[b]}.`, b > lastBurden ? 'warn' : 'good');
    G.lastBurden = b;
  }
};

// ---------- Chests and large boxes ----------
// Made when a floor is built. 1 in 3 chests (1 in 6 boxes) is locked; a few are trapped.
NH.makeContainer = (key, depth) => {
  const c = NH.makeItem(key, { buc: 0 });
  c.locked = NH.chance(key === 'chest' ? 35 : 18);
  c.trapped = NH.chance(4 + depth / 2);
  c.contents = [];
  const n = NH.rn2(key === 'chest' ? 6 : 4);
  for (let i = 0; i < n; i++) { let k; do { k = NH.randomItemKey(); } while (['boulder', 'container'].includes(NH.ITEMS[k].cls)); c.contents.push(NH.makeItem(k)); }
  if (NH.chance(50)) c.contents.push(NH.makeItem('gold', { qty: NH.rnd(30) + 15 * depth }));
  return c;
};
NH.placeContainers = (L, depth) => {
  const n = (NH.chance(60) ? 1 : 0) + (NH.chance(25) ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const s = NH.randomFloor(L, (x, y) => NH.roomAt(L, x, y)?.shop || NH.featureAt(L, x, y) || L.items.some(o => o.x === x && o.y === y));
    if (s) NH.placeItem(NH.makeContainer(NH.chance(45) ? 'chest' : 'largebox', depth), s.x, s.y);
  }
};
const cname = (c) => NH.ITEMS[c.key].name;
// Traps go off once: gas, a poison needle, or an explosion
const springTrap = (c) => {
  c.trapped = false;
  const p = NH.G.player, r = NH.rn2(3);
  if (r === 0) { NH.msg('A cloud of colorful gas billows out of the lid!', 'bad'); if (NH.mentalSave()) NH.msg('Your Spirit keeps your head clear.', 'good'); else { p.status.hallu += 40; p.status.confused += 8; } }
  else if (r === 1) { NH.msg('You feel a needle prick your finger!', 'bad'); if (NH.has('poisonRes')) NH.msg('The needle was poisoned, but you seem fine.', 'good'); else { NH.loseStat('str'); NH.hurtPlayer(NH.rnd(6), 'a poisoned needle in a chest'); } }
  else {
    NH.msg(`KABOOM!! The ${cname(c)} was booby-trapped and explodes!`, 'bad');
    NH.render && NH.render.fx('fire', { x: p.x, y: p.y });
    c.contents = c.contents.filter(() => NH.chance(30)); c.destroyed = true;
    NH.hurtPlayer(NH.roll('4d4'), `an exploding ${cname(c)}`);
  }
  return !c.destroyed;
};
// Smashing a lid open can break potions inside
const smashContents = (c) => { const before = c.contents.length; c.contents = c.contents.filter(i => NH.ITEMS[i.key].cls !== 'potion' || NH.chance(50)); if (c.contents.length < before) NH.msg('You hear the sound of breaking glass.', 'warn'); };

// The Open action (o): open the chest or box you're standing on
NH.doOpen = async () => {
  const G = NH.G, p = G.player, L = NH.lvl();
  let c = NH.itemsAt(p.x, p.y).find(i => NH.ITEMS[i.key].cls === 'container');
  if (!c && p.inv.some(i => NH.ITEMS[i.key].cls === 'container')) c = await NH.ui.chooseItem('Open which box?', i => NH.ITEMS[i.key].cls === 'container');
  if (!c) { NH.msg('There is no chest or box here to open. Stand on one first.', 'plain'); return false; }
  if (!NH.canUseHands()) { NH.msg('You have no hands to open it with!', 'warn'); return false; }
  if (c.locked) {
    c.lockKnown = true;
    const tools = p.inv.filter(i => ['skeletonkey', 'lockpick', 'creditcard'].includes(i.key));
    const w = NH.wielded();
    const opts = tools.map(t => ({ label: `Unlock it with your ${NH.ITEMS[t.key].name}`, value: t }));
    if (w && NH.ITEMS[w.key].cls === 'weapon' && !NH.ITEMS[w.key].launcher) opts.push({ label: `Force it open with your ${NH.ITEMS[w.key].name}`, value: 'force' });
    opts.push({ label: 'Leave it (you can also kick it open with K)', value: null });
    NH.msg(`The ${cname(c)} is locked.`, 'plain');
    const how = await NH.ui.chooseFrom(`This ${cname(c)} is locked`, opts);
    if (!how) return false;
    if (how === 'force') {
      const blade = NH.ITEMS[w.key].family !== 'smashing';
      if (blade && NH.chance(3) && !w.artifact) { NH.msg(`You pry at the lid... and your ${NH.ITEMS[w.key].name} snaps in two!`, 'bad'); NH.takeFromInv(w, 1); return true; }
      if (!NH.chance(blade ? 35 + w.ench * 5 : 45 + NH.mod(NH.stat('str')) * 8)) { NH.msg(blade ? 'You try to pry the lid open, but it holds.' : 'WHAMM! The lid holds.', 'plain'); NH.exercise('str', 1); return true; }
      NH.msg(blade ? 'You succeed in prying the lock open.' : `In fact, you've totally destroyed the lock.`, 'good');
      if (!blade) smashContents(c);
      c.locked = false; c.broken = true;
    } else {
      const chance = { skeletonkey: 70, lockpick: 45, creditcard: 25 }[how.key] + NH.mod(NH.stat('agi')) * 5 + (p.cls === 'rogue' ? 25 : 0);
      if (!NH.chance(chance)) { NH.msg(`You fiddle with the lock using your ${NH.ITEMS[how.key].name}, but it won't open yet.`, 'plain'); NH.exercise('agi', 1); return true; }
      NH.msg(`Click! You unlock the ${cname(c)}.`, 'good');
      c.locked = false;
      if (how.key === 'creditcard' && NH.chance(10)) { NH.msg('Your credit card bends and breaks.', 'warn'); NH.takeFromInv(how, 1); }
      return true;   // unlocking takes your turn; open it next turn
    }
  }
  if (c.trapped && !springTrap(c)) { L.items = L.items.filter(i => i !== c); if (NH.invItem(c.id)) NH.takeFromInv(c, 1); for (const it of c.contents) NH.placeItem(it, p.x, p.y); return true; }
  c.lockKnown = true; c.looked = true;
  if (G.over) return true;
  await NH.ui.showContainer(c);
  return true;
};
// Kicking a locked chest might burst it open
NH.kickContainer = (c) => {
  if (!c.locked) { NH.msg(`WHAMM! You kick the ${cname(c)}. The lid bounces.`, 'plain'); smashContents(c); return; }
  if (NH.chance(30 + NH.mod(NH.stat('str')) * 8)) { NH.msg(`WHAMM! The lock on the ${cname(c)} breaks open!`, 'good'); c.locked = false; c.broken = true; smashContents(c); }
  else NH.msg('WHAMM! Ouch, that hurt. The lock holds.', 'plain');
  NH.exercise('str', 1);
};
// Take things out of / put things into a container (used by the loot window)
NH.takeOut = async (c, it) => {
  if (!(await NH.liftCheck(it))) return false;
  c.contents = c.contents.filter(i => i !== it);
  const got = NH.addToInv(it);
  NH.msg(NH.ITEMS[it.key].cls === 'gold' ? `You take ${it.qty} gold.` : `${got.letter} - ${NH.itemName(got)}.`, 'plain');
  return true;
};
NH.putIn = (c, it) => {
  const p = NH.G.player;
  if (NH.isWornOrWielded(it)) { NH.msg("You can't put away something you're using.", 'warn'); return false; }
  const one = NH.takeFromInv(it, it.qty);
  c.contents.push(one);
  NH.msg(`You put ${NH.itemName(one)} into the ${cname(c)}.`, 'plain');
  return true;
};
