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
const W = {
  dagger: 10, shortsword: 30, longsword: 40, mace: 30, hammer: 50, staff: 40, spear: 30, club: 30, axe: 60, battleaxe: 120,
  broadsword: 70, curvedsword: 40, twohander: 150, saber: 40, morningstar: 120, flail: 15, halberd: 150, trident: 25, pickaxe: 100,
  bow: 30, arrow: 1, dart: 1, star: 1,
  leather: 150, ringmail: 250, helmet: 30, gloves: 10, shield: 30, bigshield: 100, chainmail: 300, splintmail: 400, platemail: 450,
  moonsilver: 150, cloakprot: 10, cloakdisp: 10, cloakinvis: 10, boots: 20, speedboots: 20, levboots: 15, helmbrill: 50, helmtele: 50, gauntlets: 30,
  ration: 20, apple: 2, creampie: 10, cookie: 1, carrot: 2, banana: 2, wolfsbane: 1, royaljelly: 2, waybread: 15, tripe: 10, tin: 10, egg: 1,
  bag: 15, stethoscope: 2, tinopener: 4, tinningkit: 100, tinwhistle: 3, magicwhistle: 3, unihorn: 20, blindfold: 2, oillamp: 20, magiclamp: 20,
  mirror: 13, camera: 12, marker: 2, skeletonkey: 3, lockpick: 4, creditcard: 1,
  luckstone: 10, loadstone: 500, boulder: 6000, statue: 2500, chest: 350, largebox: 250, amulet: 20,
};
const CLS_W = { potion: 20, scroll: 5, ring: 3, wand: 7, amulet: 20, book: 50, gem: 1, weapon: 40, armor: 100, food: 10, tool: 10 };
NH.weight = (it) => {
  const def = NH.ITEMS[it.key];
  if (def.cls === 'gold') return Math.ceil(it.qty / 100);
  let w;
  if (it.key === 'corpse') { const m = NH.MONSTERS[it.corpseOf]; w = Math.min(1500, (m.lvl + 1) * 30 * ((m.scale || 1) ** 2)); }
  else w = W[it.key] ?? CLS_W[def.cls] ?? 10;
  w *= it.qty || 1;
  if (it.contents) {
    const inside = it.contents.reduce((s, c) => s + NH.weight(c), 0);
    w += it.key === 'bag' ? Math.ceil(inside / (it.buc > 0 ? 4 : it.buc < 0 ? 0.5 : 2)) : inside;   // the magic bag makes things lighter
  }
  return Math.round(w);
};
NH.invWeight = () => NH.G.player.inv.reduce((s, i) => s + NH.weight(i), 0) + Math.ceil(NH.G.player.gold / 100);
// How much you can carry before you are slowed down
NH.capacity = () => Math.min(1000, 25 * (NH.stat('str') + NH.stat('tgh')) + 50);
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
