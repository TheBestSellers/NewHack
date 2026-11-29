// =============================================================
// life.js — living things and food:
//   * dogs you can find, tame with food, and train by fighting together
//   * eggs (lay your own while polymorphed!) that hatch into pets
//   * tins, tin openers and tinning kits
//   * eating too much (you can choke!)
//   * jelly cubes that swallow items and spit them out somewhere else
//   * spellbooks and the non-attack spells
// game.js calls the NH.xxx hooks defined here.
// =============================================================
window.NH = window.NH || {};

// ---------------------------------------------------------------
// Which monsters lay eggs, and what hatches from them
// ---------------------------------------------------------------
NH.laysEggs = (key) => {
  const def = NH.MONSTERS[key];
  return !!def && !def.boss && (['dragon', 'snake', 'bird', 'insect', 'spider', 'toad'].includes(def.shape) || key === 'cockatrice');
};
NH.hatchling = (key) => NH.MONSTERS['baby' + key] ? 'baby' + key : key;

// New tins and eggs get their contents when they are made
const baseMakeItem = NH.makeItem;
NH.makeItem = (key, opt = {}) => {
  const it = baseMakeItem(key, opt);
  if (key === 'tin') {
    it.tinOf = opt.tinOf || (NH.chance(15) ? 'spinach' : NH.pick(Object.keys(NH.MONSTERS).filter(k => NH.MONSTERS[k].freq > 0 && !NH.MONSTERS[k].boss && NH.MONSTERS[k].corpseChance !== 0)));
  }
  if (key === 'egg') {
    const layers = Object.keys(NH.MONSTERS).filter(k => NH.laysEggs(k) && NH.MONSTERS[k].freq > 0 && NH.MONSTERS[k].lvl <= (NH.G.depth || 1) + 3);
    it.eggOf = opt.eggOf !== undefined ? opt.eggOf : (NH.chance(50) && layers.length ? NH.pick(layers) : null);
    if (it.eggOf) it.hatchAt = NH.G.turn + (opt.hatchIn || 200 + NH.rn2(200));
  }
  if (key === 'tinningkit') it.charges = opt.charges ?? 15 + NH.rn2(20);
  return it;
};

// ---------------------------------------------------------------
// Every turn
// ---------------------------------------------------------------
NH.lifeTurn = async () => {
  const G = NH.G, p = G.player, L = NH.lvl();
  // spell powers wearing off
  for (const k of Object.keys(p.temp || {})) {
    if (p.temp[k] === G.turn) NH.msg(k === 'teleControl' ? 'You feel less sure of where you are going.' : 'You feel less in control of your shape.', 'warn');
    if (p.temp[k] < G.turn) delete p.temp[k];
  }
  // A stray little dog waits somewhere on the first floors (once per game)
  if (!G.strayPlaced && !L.strayChecked && G.depth >= 1 && G.depth <= 3) {
    L.strayChecked = true;
    if (G.depth === 3 || NH.chance(55)) {
      const s = NH.randomFloor(L, (x, y) => NH.monAt(x, y) || NH.dist({ x, y }, p) < 8);
      if (s) {
        const dog = NH.makeMonster('littledog', s.x, s.y);
        dog.peaceful = true; dog.stray = true;
        L.monsters.push(dog); G.strayPlaced = true;
      }
    }
  }
  // strays wander about and come closer if you have food
  for (const m of L.monsters) {
    if (!m.stray || m.pet || m.hp <= 0 || !m.peaceful) continue;
    const hasFood = p.inv.some(i => NH.ITEMS[i.key].cls === 'food' && i.key !== 'tin');
    const near = NH.dist(m, p) < 7 && hasFood;
    let best = null, bestScore = 1e9;
    for (const [dx, dy] of NH.shuffle(NH.DIR8)) {
      const nx = m.x + dx, ny = m.y + dy;
      if (!NH.walkable(L, nx, ny) || NH.monAt(nx, ny) || (nx === p.x && ny === p.y) || NH.boulderAt(nx, ny)) continue;
      const score = near ? NH.dist({ x: nx, y: ny }, p) : NH.rn2(10);
      if (score < bestScore) { bestScore = score; best = { x: nx, y: ny }; }
    }
    if (best && NH.chance(near ? 90 : 50)) { m.x = best.x; m.y = best.y; }
    if (near && NH.dist(m, p) <= 2 && !m.whined) { m.whined = true; NH.msg('The little dog wags its tail and stares at your food. (Throw it some food to make a friend!)', 'info'); }
  }
  // jelly cubes swallow what they roll over, and spit things out later
  for (const m of L.monsters) {
    if (m.hp <= 0 || !NH.MONSTERS[m.key].engulfsItems) continue;
    m.stolen = m.stolen || [];
    const here = L.items.filter(i => i.x === m.x && i.y === m.y && !['boulder', 'statue'].includes(NH.ITEMS[i.key].cls) && i.key !== 'amulet');
    for (const it of here) {
      L.items = L.items.filter(i => i !== it); m.stolen.push(it);
      if (NH.canSee(m.x, m.y)) NH.msg(`The jelly cube engulfs ${NH.itemName(it)}. You can see it floating inside.`, 'warn');
    }
    if (m.stolen.length && NH.chance(4)) {
      const it = m.stolen.splice(NH.rn2(m.stolen.length), 1)[0];
      NH.placeItem(it, m.x, m.y);
      if (NH.canSee(m.x, m.y)) NH.msg(`The jelly cube wobbles and spits out ${NH.itemName(it)}.`, 'plain');
    }
  }
  // eggs hatch (on the floor or in your bag)
  const hatch = (egg, x, y, carried) => {
    const key = NH.hatchling(egg.eggOf);
    const s = NH.monAt(x, y) || (x === p.x && y === p.y) ? NH.freeAdjacent(x, y) : { x, y };
    if (!s) return false;
    const m = NH.makeMonster(key, s.x, s.y);
    const tame = egg.laidByYou || carried || NH.dist(s, p) <= 1;
    if (tame) { m.pet = true; m.petXp = 0; }
    else m.aware = true;
    L.monsters.push(m);
    if (NH.canSee(s.x, s.y) || carried) NH.msg(`${carried ? 'An egg in your bag' : 'An egg'} cracks open... ${NH.an(NH.MONSTERS[key].name)} hatches!${tame ? ' It thinks you are its mother!' : ''}`, tame ? 'good' : 'warn');
    NH.render && NH.render.fx('wish', {});
    return true;
  };
  for (const egg of L.items.filter(i => i.key === 'egg' && i.hatchAt && i.hatchAt <= G.turn)) {
    if (hatch(egg, egg.x, egg.y, false)) L.items = L.items.filter(i => i !== egg); else egg.hatchAt += 10;
  }
  for (const egg of p.inv.filter(i => i.key === 'egg' && i.hatchAt && i.hatchAt <= G.turn)) {
    if (hatch(egg, p.x, p.y, true)) NH.takeFromInv(egg, 1); else egg.hatchAt += 10;
  }
  // pets snack on corpses they walk over (and grow from it)
  for (const m of L.monsters) {
    if (!m.pet || m.hp <= 0) continue;
    const c = L.items.find(i => i.key === 'corpse' && i.x === m.x && i.y === m.y && !NH.MONSTERS[i.corpseOf].corpse?.stone && !NH.corpseRotten(i));
    if (c && (m.hp < m.maxHp || NH.chance(30))) {
      L.items = L.items.filter(i => i !== c);
      m.hp = Math.min(m.maxHp, m.hp + 2 + NH.MONSTERS[c.corpseOf].lvl * 2);
      if (NH.canSee(m.x, m.y)) NH.msg(`${NH.cap(NH.monName(m))} eats ${NH.itemName(c)}.`, 'plain');
      NH.petGrow(m, null, 1 + NH.MONSTERS[c.corpseOf].lvl);
      continue;
    }
    // Fetch! Pets pick up small things, carry them around, and drop them near you.
    // Anything a pet carries out of a shop is yours for free. Practice makes them better at it.
    m.stolen = m.stolen || [];
    const skill = 20 + Math.min(50, (m.fetches || 0) * 5);
    const here = L.items.find(i => i.x === m.x && i.y === m.y && !['boulder', 'statue'].includes(NH.ITEMS[i.key].cls) && i.key !== 'corpse' && i.key !== 'amulet' && i.buc >= 0);
    if (!m.stolen.length && here && NH.chance(skill)) {
      L.items = L.items.filter(i => i !== here);
      m.stolen.push(here);
      if (NH.canSee(m.x, m.y)) NH.msg(`${NH.cap(NH.monName(m))} picks up ${NH.itemName(here)}.`, 'plain');
    } else if (m.stolen.length && NH.dist(m, p) <= 2 && NH.chance(25 + skill / 2)) {
      const it = m.stolen.pop();
      const inShop = NH.shopAt(m.x, m.y);
      const fromShop = it.forSale && !inShop;
      if (fromShop) delete it.forSale;
      NH.placeItem(it, m.x, m.y);
      m.fetches = (m.fetches || 0) + 1;
      if (NH.canSee(m.x, m.y)) NH.msg(`${NH.cap(NH.monName(m))} drops ${NH.itemName(it)} at your feet${fromShop ? '. It came from the shop, and nobody saw a thing! It\'s yours now.' : '.'}`, fromShop ? 'good' : 'plain');
      if (m.fetches === 3 || m.fetches === 8) NH.msg(`${NH.cap(NH.monName(m))} is getting better at fetching!`, 'good');
    }
  }
};

// ---------------------------------------------------------------
// Pets: taming with food, growing up, getting named
// ---------------------------------------------------------------
NH.tame = async (m, how) => {
  m.pet = true; m.peaceful = false; m.stray = false; m.aware = true; m.petXp = m.petXp || 0; m.sleep = 0;
  NH.msg(how, 'good');
  const name = NH.ui && NH.ui.askText ? await NH.ui.askText(`What do you want to call your new ${NH.MONSTERS[m.key].name}?`, 'Leave empty for no name') : null;
  if (name) { m.named = name.slice(0, 20); NH.msg(`${m.named} wags happily.`, 'good'); }
};
NH.throwAtMonster = (thrown, m) => {
  const def = NH.MONSTERS[m.key], f = NH.ITEMS[thrown.key];
  if (!def.domestic || f.cls !== 'food') return false;
  if (thrown.key === 'tin') { NH.msg(`${NH.cap(NH.monName(m))} sniffs the tin, then ignores it. Dogs can't open tins!`, 'plain'); NH.placeItem(thrown, m.x, m.y); return true; }
  if (thrown.key === 'corpse' && NH.MONSTERS[thrown.corpseOf].corpse?.stone) return false;
  m.hp = m.maxHp;
  NH.tame(m, `The ${def.name} catches the ${NH.itemName(thrown, { article: false })} and gobbles it up. It wags its tail. It's your friend now!`);
  return true;
};
// Pets learn by doing: every kill (or big meal) makes them tougher, and dogs grow up
NH.petGrow = (m, foe, bonus) => {
  if (m.hp <= 0) return;
  const gain = bonus || (foe ? 2 + NH.MONSTERS[foe.key].lvl * 3 : 1);
  m.petXp = (m.petXp || 0) + gain;
  m.kills = (m.kills || 0) + (foe ? 1 : 0);
  if (foe && NH.chance(50)) { m.maxHp++; m.hp++; }
  const def = NH.MONSTERS[m.key];
  if (def.grows && def.growXp && m.petXp >= def.growXp) {
    const old = def.name;
    m.key = def.grows; m.petXp = 0;
    const nd = NH.MONSTERS[m.key];
    const hp = Math.max(m.maxHp + 4, NH.roll(nd.hp));
    m.hp += hp - m.maxHp; m.maxHp = hp;
    NH.msg(`${m.named ? m.named + ', your ' + old + ',' : 'Your ' + old} grows up into ${NH.an(nd.name)}!`, 'good');
    NH.render && NH.render.fx('levelup', { x: m.x, y: m.y });
  }
};
// Sad news if a pet dies where you can't see it
const baseDeath = NH.onMonsterDeath;
NH.onMonsterDeath = (m, how) => {
  if (m.pet && !NH.canSee(m.x, m.y)) NH.msg('You have a sad feeling for a moment, then it passes.', 'warn');
  if (baseDeath) baseDeath(m, how);
};

// ---------------------------------------------------------------
// Laying eggs (only while polymorphed into something that lays them)
// ---------------------------------------------------------------
NH.doLayEgg = async () => {
  const G = NH.G, p = G.player;
  if (!p.form) { NH.msg("You aren't in a shape that can lay eggs. (Polymorph into a dragon, snake or bird first!)", 'plain'); return false; }
  const def = NH.MONSTERS[p.form];
  if (!NH.laysEggs(p.form)) { NH.msg(`${NH.cap(NH.an(def.name))} can't lay eggs.`, 'plain'); return false; }
  if (p.nutrition < 300) { NH.msg("You're too hungry to lay an egg.", 'warn'); return false; }
  p.nutrition -= 150;
  const egg = NH.makeItem('egg', { eggOf: p.form, hatchIn: 60 + NH.rn2(60), buc: 0 });
  egg.laidByYou = true; egg.bucKnown = true;
  NH.placeItem(egg, p.x, p.y);
  NH.msg(`You lay an egg! It is warm, and ${def.shape === 'dragon' ? 'glows faintly' : 'wiggles a little'}. Stay close and it will hatch into a pet.`, 'good');
  return true;
};

// ---------------------------------------------------------------
// Eating: tins, eggs, and eating too much
// ---------------------------------------------------------------
const TIN_STYLES = [['deep fried', 60], ['pickled', 40], ['boiled', 50], ['smoked', 50], ['dried', 55], ['in soup form', 20], ['stir fried', 80], ['candied', 100], ['szechuan', 70], ['rotten', -50]];
const tool = (key) => NH.G.player.inv.find(i => i.key === key);
const remove = (it, fromFloor) => { if (fromFloor) NH.lvl().items = NH.lvl().items.filter(i => i !== it); else NH.takeFromInv(it, 1); };

NH.eatSpecial = async (it, fromFloor) => {
  const G = NH.G, p = G.player;
  // full already? eating more might make you choke
  if (p.nutrition > 1500) {
    NH.msg("You're having a hard time getting all of it down.", 'warn');
    if (!await NH.ui.confirm("You're stuffed. Keep eating anyway? (You could choke!)")) { NH.msg('You stop eating.', 'plain'); return false; }
  }
  if (it.key === 'tin') {
    // open it: a tin opener is quick, a dagger is OK, bare hands are slow
    const w = NH.wielded();
    let turns, how;
    if (tool('tinopener')) { turns = 0; how = 'You open the tin with your tin opener.'; }
    else if (w && ['dagger', 'knife', 'elvendagger', 'shortsword'].includes(w.key)) { turns = 1 + NH.rn2(3); how = `Using your ${NH.ITEMS[w.key].name}, you pry the tin open.`; }
    else if (w && NH.ITEMS[w.key].family === 'smashing') { turns = 2 + NH.rn2(3); how = `You bash the tin open with your ${NH.ITEMS[w.key].name}.`; }
    else { turns = 5 + NH.rn2(10); how = 'You struggle with the tin for a long time, and finally rip it open with your bare hands.'; }
    remove(it, fromFloor);
    if (turns) { p.status.paralyzed = Math.max(p.status.paralyzed, turns); NH.msg(`It takes ${turns} turns. (A tin opener would be faster.)`, 'plain'); }
    NH.msg(how, 'plain');
    if (it.tinOf === 'spinach') {
      if (!await NH.ui.confirm('It contains spinach. Eat it?')) { NH.msg('You discard the open tin.', 'plain'); return true; }
      p.nutrition += 600;
      const up = NH.rnd(4);
      p.stats.str = Math.min(25, p.stats.str + up);
      NH.msg(`This makes you feel like a sailor man! Strength +${up}, now ${p.stats.str}.`, 'good');
      return true;
    }
    const mon = NH.MONSTERS[it.tinOf];
    const [style, food] = NH.pick(TIN_STYLES);
    if (!await NH.ui.confirm(`It smells like ${mon.name}${style === 'rotten' ? ', and it smells rotten' : ''}. Eat it?`)) { NH.msg('You discard the open tin.', 'plain'); return true; }
    NH.msg(style === 'rotten' ? 'Blecch! Rotten food! You feel sick.' : `It's ${style} ${mon.name} meat.`, style === 'rotten' ? 'bad' : 'plain');
    if (style === 'rotten') { p.status.confused = Math.max(p.status.confused, 5); return true; }
    // tinned meat works like the corpse (powers and all!) but never rots
    const fake = NH.makeItem('corpse', { corpseOf: it.tinOf });
    const n0 = p.nutrition;
    await NH.eatCorpse(fake);
    p.nutrition = n0 + food;
    return true;
  }
  if (it.key === 'egg') {
    remove(it, fromFloor);
    p.nutrition += NH.ITEMS.egg.nutrition;
    if (it.eggOf === 'cockatrice' || (it.eggOf && NH.MONSTERS[it.eggOf].corpse?.stone)) {
      NH.msg('You eat the egg. Hmm, it had a funny little beak inside...', 'bad');
      if (!p.status.stoning) p.status.stoning = 5;
      return true;
    }
    NH.msg(it.laidByYou ? 'You eat your own egg. Your motherly instincts feel a little guilty.' : it.eggOf && it.hatchAt && it.hatchAt - NH.G.turn < 50 ? 'Crunchy! That egg was almost ready to hatch.' : 'This egg tastes like egg.', 'plain');
    return true;
  }
  return undefined;   // anything else: game.js handles it
};
NH.afterEat = async (before) => {
  const p = NH.G.player;
  if (p.nutrition > 2000 && before > 1500) {
    NH.msg('You choke over your food!', 'bad');
    if (NH.chance(35)) {
      NH.msg('You stuff yourself and then vomit voluminously.', 'warn');
      p.nutrition = 1000; p.status.stunned = Math.max(p.status.stunned || 0, 5);
    } else NH.die('choked on too much food');
  } else if (p.nutrition > 1500 && before <= 1500) NH.msg("You're having a hard time getting all of it down. You are stuffed!", 'warn');
};

// ---------------------------------------------------------------
// Tools: tinning kit, whistles, tin opener
// ---------------------------------------------------------------
const baseApply = NH.applyMore;
NH.applyMore = async (it) => {
  const G = NH.G, p = G.player, L = NH.lvl();
  switch (it.key) {
    case 'tinningkit': {
      const c = NH.itemsAt(p.x, p.y).find(i => i.key === 'corpse');
      if (!c) { NH.msg('There is no corpse here to tin. Stand on one first.', 'plain'); return false; }
      if (it.charges <= 0) { NH.msg('The tinning kit is out of tins.', 'plain'); return true; }
      it.charges--;
      if (NH.corpseRotten(c)) { NH.msg("That corpse is too rotten to tin. You throw it away.", 'plain'); L.items = L.items.filter(i => i !== c); return true; }
      L.items = L.items.filter(i => i !== c);
      const tin = NH.makeItem('tin', { tinOf: c.corpseOf, buc: 0 }); tin.bucKnown = true;
      NH.addToInv(tin);
      NH.msg(`You seal the ${NH.MONSTERS[c.corpseOf].name} meat into a tin. It will never rot now.`, 'good');
      return true;
    }
    case 'tinwhistle': {
      NH.msg('You produce a high whistling sound.', 'plain');
      for (const m of L.monsters) if (NH.dist(m, p) < 12) { m.sleep = 0; if (!m.pet) m.aware = true; }
      return true;
    }
    case 'magicwhistle': {
      NH.msg('You produce a strange whistling sound.', 'info'); G.known.magicwhistle = true;
      let n = 0;
      for (const m of L.monsters.filter(m => m.pet && m.hp > 0)) { const s = NH.freeAdjacent(p.x, p.y); if (s) { m.x = s.x; m.y = s.y; n++; } }
      if (n) NH.msg(n === 1 ? 'Your pet appears at your side!' : 'Your pets appear at your side!', 'good');
      return true;
    }
    case 'tinopener': NH.msg('Eat a tin (e) and the tin opener opens it for you right away.', 'plain'); return false;
  }
  return baseApply ? baseApply(it) : undefined;
};

// ---------------------------------------------------------------
// Spellbooks and spells that aren't attacks
// ---------------------------------------------------------------
NH.readBook = async (it) => {
  const G = NH.G, p = G.player, def = NH.ITEMS[it.key];
  G.known[it.key] = true;
  if (p.spells.includes(def.spell)) { NH.msg(`You already know ${def.name}. You refresh your memory.`, 'plain'); return true; }
  // harder books are riskier. Power and level help, and wizards are good at this.
  const skill = p.lvl + NH.mod(NH.stat('pow')) * 2 + (p.cls === 'wizard' ? 6 : 0);
  const fail = it.buc < 0 ? 100 : it.buc > 0 ? 0 : NH.clamp((def.lvl * 4 - skill) * 10, 0, 90);
  if (NH.chance(fail)) {
    it.bucKnown = true;
    const r = NH.rn2(4);
    if (r === 0) { NH.msg('The words twist in front of your eyes and you freeze!', 'bad'); NH.paralyze(5 + NH.rn2(6)); }
    else if (r === 1) { NH.msg('You feel a wrenching sensation!', 'bad'); await NH.teleportPlayer(); }
    else if (r === 2) { NH.msg('These runes were too much for you. You feel dizzy.', 'bad'); p.status.confused = Math.max(p.status.confused, 15); }
    else { NH.msg('The book explodes in your face!', 'bad'); NH.takeFromInv(it, 1); NH.hurtPlayer(NH.rnd(8), 'an exploding spellbook'); }
    return true;
  }
  p.spells.push(def.spell);
  NH.msg(`You learn the spell of ${def.name}! Press Z to cast it.`, 'good');
  if (NH.chance(20)) { NH.msg('The spellbook crumbles to dust as you finish.', 'plain'); NH.takeFromInv(it, 1); }
  return true;
};
NH.castUtility = async (key) => {
  const G = NH.G, p = G.player;
  p.temp = p.temp || {};
  switch (key) {
    case 'healing': { const h = NH.roll('4d4') + Math.max(0, NH.derived().spell) + p.lvl; p.hp = Math.min(p.maxHp, p.hp + h); NH.msg('You feel much better.', 'good'); break; }
    case 'teleself': NH.msg('You vanish in a swirl of light!', 'info'); await NH.teleportPlayer(); break;
    case 'wayfinding': p.temp.teleControl = G.turn + 300; NH.msg('You feel in charge of where you go. (Teleport control for 300 turns)', 'good'); break;
    case 'shapemastery': p.temp.polyControl = G.turn + 300; NH.msg('You feel in control of your shape. (Polymorph control for 300 turns)', 'good'); break;
    case 'polyself': await NH.polymorph(); break;
  }
};
