// =============================================================
// powers.js — special monster powers, the five bosses, and the
// newer items: amulets, wands, potions, tools, gems, bows and food.
// game.js calls these "hooks" at the right moments.
// =============================================================
window.NH = window.NH || {};

// ---------------------------------------------------------------
// Bosses
// ---------------------------------------------------------------
NH.placeBoss = (L, depth) => {
  const key = NH.BOSSES[depth];
  const r = L.rooms[L.rooms.length - 1];
  const cx = r.x + Math.floor(r.w / 2), cy = r.y + Math.floor(r.h / 2);
  r.lit = true;
  // clear the boss room of boulders so the fight has space
  L.items = L.items.filter(i => !(i.key === 'boulder' && i.x >= r.x && i.x < r.x + r.w && i.y >= r.y && i.y < r.y + r.h));
  const spot = NH.walkable(L, cx, cy) && !NH.featureAt(L, cx, cy) ? { x: cx, y: cy } : { x: r.x, y: r.y };
  const boss = NH.makeMonster(key, spot.x, spot.y);
  L.monsters.push(boss);
  L.boss = boss.id;
  if (depth === NH.DUNGEON_DEPTH) {
    // the Shimmering Amulet waits behind the last boss
    const a = { x: r.x + r.w - 1, y: r.y + r.h - 1 };
    NH.placeItem(NH.makeItem('amulet', { buc: 1 }), a.x, a.y);
  } else L.sealed = true;
};
NH.bossIntro = (m) => {
  const def = NH.MONSTERS[m.key];
  if (m.introduced) return;
  m.introduced = true;
  NH.msg(def.taunt, 'bad');
  NH.render && NH.render.fx('bossIntro', { title: def.intro, x: m.x, y: m.y, color: def.color });
  NH.ui && NH.ui.bossBanner && NH.ui.bossBanner(def.intro, NH.TIERS[NH.tierOf(NH.G.depth)].name);
};
NH.currentBoss = () => {
  const L = NH.lvl();
  const b = L.boss && L.monsters.find(m => m.id === L.boss && m.hp > 0);
  return b && b.introduced ? b : null;
};
// When a boss falls: unseal the stairs and drop loot
NH.bossDefeated = (m) => {
  const G = NH.G, L = NH.lvl(), def = NH.MONSTERS[m.key];
  L.sealed = false;
  NH.msg(`${NH.cap(def.name)} is defeated! The seal on the stairs shatters.`, 'good');
  NH.render && NH.render.fx('wish', {});
  NH.placeItem(NH.makeItem('gold', { qty: 150 * Math.ceil(G.depth / 5) + NH.rn2(200) }), m.x, m.y);
  // one great piece of gear, and one magic item
  const gearPool = Object.keys(NH.ITEMS).filter(k => ['weapon', 'armor'].includes(NH.ITEMS[k].cls) && NH.ITEMS[k].freq > 0 && !NH.ITEMS[k].ammo);
  const gear = NH.makeItem(NH.pick(gearPool), { buc: 1, ench: 1 + NH.rnd(2) + Math.floor(G.depth / 10) }); gear.bucKnown = true;
  const magicPool = ['p_fullheal', 'p_gainlvl', 'p_gainab', 'a_life', 'a_reflect', 'r_free', 'r_regen', 'w_wish', 's_encha', 's_enchw', 'unihorn'];
  const magic = NH.makeItem(NH.pick(magicPool), { buc: 1 });
  for (const it of [gear, magic]) { const s = NH.freeAdjacent(m.x, m.y) || m; NH.placeItem(it, s.x, s.y); }
  G.bossesBeaten = (G.bossesBeaten || 0) + 1;
};

// ---------------------------------------------------------------
// Monster powers that happen on the monster's turn.
// Return true if the monster used its turn up.
// ---------------------------------------------------------------
NH.monsterSpecial = (m) => {
  const G = NH.G, p = G.player, L = NH.lvl(), def = NH.MONSTERS[m.key];
  if (def.regen && m.hp < m.maxHp) m.hp++;
  if (def.boss && NH.canSee(m.x, m.y) && NH.dist(m, p) <= 9) { m.aware = true; NH.bossIntro(m); }
  // bosses call for help now and then
  if (def.summons && m.aware && m.introduced && G.turn % 7 === 0) {
    const helpers = L.monsters.filter(o => o.summoner === m.id && o.hp > 0).length;
    if (helpers < 6) {
      const n = 1 + NH.rn2(2);
      for (let i = 0; i < n; i++) { const s = NH.freeAdjacent(m.x, m.y); if (s) { const h = NH.makeMonster(NH.pick(def.summons), s.x, s.y); h.aware = true; h.summoner = m.id; L.monsters.push(h); } }
      if (NH.canSee(m.x, m.y)) NH.msg(`${NH.cap(NH.monName(m))} calls for help!`, 'warn');
    }
  }
  // shriekers wake the whole floor
  if (def.shrieks && NH.dist(m, p) <= 8 && NH.canSee(m.x, m.y) && NH.chance(25)) {
    NH.msg('You hear a loud shriek!', 'warn');
    for (const o of L.monsters) { o.sleep = 0; o.deep = false; o.aware = true; }
    if (NH.chance(15)) NH.spawnRandomMonster(true);
    return true;
  }
  // Shy monsters run away from you. They never start a fight: if cornered they cower,
  // and only bite back once you've hurt them AND they have nowhere to run.
  if (def.shy && !m.pet && NH.dist(m, p) <= 6) {
    if (NH.stepMonster(m, Math.sign(m.x - p.x), Math.sign(m.y - p.y), true)) return true;
    if (m.hp >= m.maxHp || NH.dist(m, p) > 1) return true;   // stuck but unhurt: it just trembles
  }
  // diggers tunnel through rock, phasers walk straight through it
  if ((def.digs || def.phase) && m.aware && NH.dist(m, p) > 1) {
    const dx = Math.sign(p.x - m.x), dy = Math.sign(p.y - m.y), nx = m.x + dx, ny = m.y + dy;
    if (NH.inBounds(nx, ny) && nx > 0 && ny > 0 && nx < NH.MAP_W - 1 && ny < NH.MAP_H - 1 && !NH.walkable(L, nx, ny) && !NH.monAt(nx, ny)) {
      if (def.digs) { L.tiles[NH.idx(nx, ny)] = NH.T.CORRIDOR; L.needsRebuild = true; if (NH.dist(m, p) < 8) NH.msg('You hear the sound of crashing rock.', 'plain'); }
      m.x = nx; m.y = ny; return true;
    }
  }
  if (def.phase && !NH.walkable(L, m.x, m.y) && !m.aware) return true;
  return false;
};

// Extra effects when a monster's attack hits you. Return true to skip normal damage.
const SPELLS = ['psi', 'confuse', 'blind', 'summon', 'heal', 'cold', 'haste'];
NH.monsterHitsMore = (m, atk) => {
  const G = NH.G, p = G.player, def = NH.MONSTERS[m.key], name = NH.cap(NH.monName(m));
  if (atk.spell) {
    const sp = NH.pick(SPELLS);
    switch (sp) {
      case 'psi': NH.msg(`${name} casts a spell. You get a splitting headache!`, 'bad'); NH.hurtPlayer(NH.rnd(Math.max(4, def.lvl)), `a spell from ${NH.an(def.name)}`); break;
      case 'confuse': if (NH.mentalSave()) NH.msg(`${name} casts a spell, but your Spirit shrugs it off.`, 'good'); else { p.status.confused += 5 + NH.rnd(5); NH.msg(`${name} casts a spell. You feel dizzy!`, 'bad'); } break;
      case 'blind': p.status.blind = Math.max(p.status.blind, 5 + NH.rnd(8)); NH.msg(`${name} casts a spell. Scales fall over your eyes!`, 'bad'); break;
      case 'summon': { const k = def.summons ? NH.pick(def.summons) : NH.randomMonsterKey(G.depth); NH.spawnNear(k, 1); NH.msg(`${name} summons help!`, 'warn'); break; }
      case 'heal': m.hp = Math.min(m.maxHp, m.hp + NH.rnd(8) * 2); NH.msg(`${name} looks better.`, 'warn'); break;
      case 'cold': if (NH.has('coldRes')) NH.msg(`${name} casts a cone of cold, but you don't feel cold!`, 'good'); else { NH.msg(`${name} casts a cone of cold at you!`, 'bad'); NH.hurtPlayer(NH.roll('3d6'), `a cone of cold from ${NH.an(def.name)}`); } break;
      case 'haste': NH.msg(`${name} seems to move faster.`, 'warn'); m.energy += 12; break;
    }
    return true;
  }
  if (atk.nurse) {
    const unarmored = !Object.keys(p.worn).length && !p.wield;
    if (unarmored) {
      p.hp = Math.min(p.maxHp, p.hp + NH.roll('2d6'));
      if (NH.chance(30)) { p.maxHp++; p.hp++; }
      NH.msg(`${name} gives you a check-up. You feel better!`, 'good');
      return true;
    }
    NH.msg(`${name} hits you! "Take off that armor and put down your weapon, and I'll fix you right up."`, 'warn');
    NH.hurtPlayer(NH.rnd(3), 'an annoyed nurse');
    return true;
  }
  if (atk.blind) {
    if (atk.dmg === '0d0') { p.status.blind = Math.max(p.status.blind, 4 + NH.rnd(8)); NH.msg(`${name} ${atk.verb}! You can't see!`, 'bad'); return true; }
  }
  if (atk.paralyze && NH.chance(50)) { if (NH.paralyze(NH.rnd(4) + 1)) NH.msg('You are frozen stiff!', 'bad'); }
  if (atk.drain && NH.chance(40)) {
    if (p.lvl > 1) {
      p.lvl--; const lost = Math.max(1, NH.rnd(NH.CLASSES[p.cls].hpDie));
      p.maxHp = Math.max(4, p.maxHp - lost); p.hp = Math.min(p.hp, p.maxHp); p.xp = NH.XP_LEVELS[p.lvl - 1];
      NH.msg(`${name} drains your life force! You are now level ${p.lvl}.`, 'bad');
    }
  }
  if (atk.lycan && !p.intr.lycan && NH.chance(30)) { p.intr.lycan = atk.lycan; NH.msg('You feel feverish.', 'bad'); }
  if (atk.rust) {
    const a = NH.invItem(p.worn.body) || NH.invItem(NH.pick(Object.values(p.worn)));
    if (a && a.ench > -3) { a.ench--; NH.msg(`${name} touches your ${NH.ITEMS[a.key].name}. It rusts!`, 'bad'); }
    else NH.msg(`${name} touches you. Your skin tingles.`, 'plain');
    return true;
  }
  if (atk.disenchant) { const w = NH.wielded(); if (w && w.key !== 'corpse' && w.ench > 0) { w.ench--; NH.msg(`Your ${NH.ITEMS[w.key].name} seems less effective.`, 'bad'); } }
  if (atk.brain) {
    if (p.worn.head && NH.chance(60)) { NH.msg(`${name}'s tentacles slip off your helmet.`, 'good'); return true; }
    NH.msg(`${name}'s tentacles suck at your brain!`, 'bad');
    NH.loseStat('pow');
    if (NH.chance(25)) { NH.lvl().seen.fill(0); NH.msg('You forget where you are!', 'bad'); }
    NH.hurtPlayer(NH.roll(atk.dmg), `having its brain eaten by ${NH.an(def.name)}`);
    return true;
  }
  return false;
};

// Hitting a mold or jelly in melee hurts you back
NH.passiveHit = (m, kick) => {
  const p = NH.G.player, def = NH.MONSTERS[m.key], dmg = Math.max(1, NH.roll(def.passiveDmg || '1d4'));
  const name = NH.monName(m);
  switch (def.passive) {
    case 'cold': if (NH.has('coldRes')) NH.msg(`You feel a mild chill from ${name}.`, 'plain'); else { NH.msg(`You are suddenly very cold! ${NH.cap(name)} freezes you.`, 'bad'); NH.hurtPlayer(dmg, `touching ${NH.an(def.name)}`); } break;
    case 'fire': if (NH.has('fireRes')) NH.msg(`You feel mildly warm.`, 'plain'); else { NH.msg(`You are suddenly very hot! ${NH.cap(name)} burns you.`, 'bad'); NH.hurtPlayer(dmg, `touching ${NH.an(def.name)}`); } break;
    case 'acid': {
      NH.msg(`You are splashed by ${name}'s acid!`, 'bad');
      const w = NH.wielded(); if (w && !kick && w.key !== 'corpse' && NH.chance(30) && w.ench > -3) { w.ench--; NH.msg(`Your ${NH.ITEMS[w.key].name} corrodes!`, 'bad'); }
      NH.hurtPlayer(dmg, `touching ${NH.an(def.name)}`); break;
    }
    case 'poison': if (NH.has('poisonRes')) NH.msg('You are stung, but it doesn\'t hurt much.', 'plain'); else { NH.msg(`You are stung by ${name}!`, 'bad'); NH.hurtPlayer(dmg, `touching ${NH.an(def.name)}`); } break;
    case 'paralyze': if (NH.paralyze(NH.rnd(4) + 1)) NH.msg(`You are frozen by ${name}!`, 'bad'); break;
  }
};

// What happens when a monster dies (on top of the corpse)
NH.onMonsterDeath = (m, how) => {
  const G = NH.G, p = G.player, L = NH.lvl(), def = NH.MONSTERS[m.key];
  if (def.explode) {
    if (def.explode === 'blind') {
      if (NH.dist(m, p) <= 1 && !p.status.blind) { p.status.blind = 10 + NH.rnd(20); NH.msg(`${NH.cap(NH.monName(m))} explodes in a blinding flash!`, 'bad'); }
    } else {
      NH.msg(`${NH.cap(NH.monName(m))} explodes!`, 'warn');
      NH.render && NH.render.fx('death', { x: m.x, y: m.y, color: 0xffa040 });
      if (NH.dist(m, p) <= 1) NH.hurtPlayer(NH.roll(def.explode), `an exploding ${def.name}`);
      for (const o of L.monsters) if (o !== m && o.hp > 0 && NH.dist(o, m) <= 1) { o.hp -= NH.roll(def.explode); if (o.hp <= 0) NH.killMonster(o, true); }
    }
  }
  NH.dropLoot(m);
  if (def.boss && m.id === L.boss) NH.bossDefeated(m);
};

// ---------- Loot: what a monster drops when it dies ----------
// def.loot is a list like [{ item: 'axe', chance: 40 }, { item: 'gold', chance: 50, qty: '2d20' }]
//   item   = an item id, 'gold', 'random' (any item) or 'random:potion' (any potion, ring, ...)
//   chance = percent chance (100 = always), qty = how many: 3, '1-4' or dice like '2d6'
// (older monsters used drops: 'pickaxe', which still works)
NH.lootOf = (def) => {
  const list = Array.isArray(def.loot) ? [...def.loot] : [];
  if (def.drops) list.push({ item: def.drops, chance: def.drops === 'random' ? 40 : 100 });
  if (def.goldHoard > 0) list.push({ item: 'gold', chance: 100, qty: `${Math.round(def.goldHoard * 0.75)}-${Math.round(def.goldHoard * 1.25)}` });
  return list;
};
NH.lootQty = (q) => {
  if (typeof q === 'number') return Math.max(1, Math.round(q));
  const s = String(q || '1').trim(), r = s.match(/^(\d+)\s*-\s*(\d+)$/);
  if (r) { const a = +r[1], b = Math.max(+r[1], +r[2]); return a + NH.rn2(b - a + 1); }
  if (/^\d+d\d+([+-]\d+)?$/.test(s)) return Math.max(1, NH.roll(s));
  return Math.max(1, parseInt(s, 10) || 1);
};
// Monsters with goldByDepth carry gold times the dungeon level: 750 base on floor 4 = 3000.
NH.goldDepthTimes = (def) => def && def.goldByDepth ? Math.max(1, NH.G.depth || 1) : 1;

NH.dropLoot = (m) => {
  const def = NH.MONSTERS[m.key];
  for (const d of NH.lootOf(def)) {
    if (!d || !d.item || !NH.chance(d.chance ?? 100)) continue;
    const n = NH.lootQty(d.qty);
    if (d.item === 'gold') {
      const g = n * NH.goldDepthTimes(def);   // goldByDepth: deeper floors, bigger hoard
      NH.placeItem(NH.makeItem('gold', { qty: g }), m.x, m.y);
      if (g >= 100 && NH.canSee(m.x, m.y)) NH.msg(`A shower of gold spills out of ${NH.monName(m)}!`, 'good');
      continue;
    }
    for (let i = 0; i < n; i++) {
      let key = d.item;
      if (key === 'random') key = NH.randomItemKey();
      else if (key.startsWith('random:')) {
        const cls = key.slice(7), pool = Object.keys(NH.ITEMS).filter(k => NH.ITEMS[k].cls === cls && NH.ITEMS[k].freq > 0);
        key = pool.length ? NH.weighted(pool.map(k => [k, NH.ITEMS[k].freq])) : null;
      }
      if (!key || !NH.ITEMS[key] || key === 'gold') continue;
      const it = NH.makeItem(key);
      if (NH.ITEMS[key].stack) { it.qty = n; NH.placeItem(it, m.x, m.y); break; }   // arrows and darts come in one pile
      NH.placeItem(it, m.x, m.y);
    }
  }
};

// Wears down a pick-axe by `cost` uses (1 for a wall or boulder, 5-10 for a hole).
// Returns false if it broke before the job was done. If the last use finishes the job, it still breaks afterwards.
NH.wearPick = (it, cost) => {
  if (it.uses == null) it.uses = NH.pickUses();   // picks from older saves
  if (it.uses < cost) { NH.takeFromInv(it, 1); NH.msg('Your pick-axe shatters halfway through the job!', 'bad'); return false; }
  it.uses -= cost;
  if (it.uses <= 0) { NH.takeFromInv(it, 1); NH.msg('With a final crack, your pick-axe breaks apart.', 'warn'); }
  else if (it.uses <= 3) NH.msg('Your pick-axe is badly worn. It won\'t last much longer.', 'warn');
  return true;
};

// Things that happen every turn: trolls getting back up, strangulation, lycanthropy...
NH.powersTurn = async () => {
  const G = NH.G, p = G.player, L = NH.lvl();
  // troll corpses rise again unless you eat them (or carry them off)
  for (const c of L.items.slice()) {
    if (c.key === 'corpse' && c.revive && G.turn >= c.revive) {
      L.items = L.items.filter(i => i !== c);
      const s = NH.monAt(c.x, c.y) || (c.x === p.x && c.y === p.y) ? NH.freeAdjacent(c.x, c.y) : c;
      if (!s) continue;
      const m = NH.makeMonster(c.corpseOf, s.x, s.y); m.aware = true; L.monsters.push(m);
      if (NH.canSee(s.x, s.y)) NH.msg(`The ${NH.MONSTERS[c.corpseOf].name} corpse gets back up!`, 'bad');
    }
  }
  for (const c of p.inv) if (c.key === 'corpse' && c.revive && G.turn >= c.revive) {
    NH.takeFromInv(c, 1); const s = NH.freeAdjacent(p.x, p.y);
    if (s) { const m = NH.makeMonster(c.corpseOf, s.x, s.y); m.aware = true; L.monsters.push(m); NH.msg(`The ${NH.MONSTERS[c.corpseOf].name} corpse in your pack wriggles out and attacks!`, 'bad'); }
    break;
  }
  if (p.status.strangled > 0) {
    p.status.strangled--;
    if (p.status.strangled === 0) return NH.die('strangled by an amulet');
    NH.msg(['', 'You gasp... the world goes dark.', 'You can barely breathe!', 'Your face is turning blue.', 'You find it hard to breathe.', 'It constricts your throat!'][p.status.strangled] || 'It constricts your throat!', 'bad');
  }
  if (p.status.floatTemp > 0 && --p.status.floatTemp === 0) NH.msg('You float gently back down to the floor.', 'info');
  if (p.status.mondet > 0) p.status.mondet--;
  if (p.intr.lycan && !p.form && NH.chance(1.2)) { NH.msg('You feel feverish... your body changes!', 'bad'); NH.becomeForm(p.intr.lycan); }
  // a loadstone makes every step a struggle
  if (p.inv.some(i => i.key === 'loadstone')) { /* handled when moving */ }
  if (L.needsRebuild) { L.needsRebuild = false; NH.render && NH.render.buildLevel(L); }
};

// ---------------------------------------------------------------
// Amulets
// ---------------------------------------------------------------
NH.putOnAmulet = (it) => {
  const p = NH.G.player;
  if (p.amulet) { NH.msg('You are already wearing an amulet.', 'warn'); return false; }
  p.amulet = it.id;
  NH.msg(`You put on ${NH.itemName(it)}.`, 'plain');
  if (it.key === 'a_strangle') { p.status.strangled = 6; NH.G.known.a_strangle = true; NH.msg('It constricts your throat! Take it off, quick! (R)', 'bad'); }
  if (it.key === 'a_esp' && p.status.blind) NH.G.known.a_esp = true;
  return true;
};
NH.removeAmulet = (it) => {
  const p = NH.G.player;
  if (it.buc < 0) { it.bucKnown = true; NH.msg("The amulet won't come off. It's cursed!", 'bad'); return true; }
  p.amulet = null; p.status.strangled = 0;
  NH.msg(`You take off ${NH.itemName(it)}.`, 'plain');
  return true;
};
NH.lifeSave = (cause) => {
  const p = NH.G.player, am = NH.invItem(p.amulet);
  if (!am || am.key !== 'a_life') return false;
  NH.msg(`You die... (${cause})`, 'bad');
  NH.msg('But wait... Your medallion begins to glow! You feel much better!', 'good');
  NH.msg('The amulet crumbles to dust.', 'warn');
  NH.takeFromInv(am, 1); NH.G.known.a_life = true;
  p.hp = p.maxHp; p.status.stoning = 0; p.status.strangled = 0; p.nutrition = Math.max(p.nutrition, 900);
  NH.render && NH.render.fx('pray', {});
  return true;
};

// ---------------------------------------------------------------
// Wands (the newer ones)
// ---------------------------------------------------------------
NH.zapSpecial = async (it, dir) => {
  const G = NH.G, p = G.player, [dx, dy] = dir, self = !dx && !dy;
  const known = () => (G.known[it.key] = true);
  const k = it.key;
  // zapping yourself
  if (self) {
    switch (k) {
      case 'w_tele': known(); await NH.teleportPlayer(); return true;
      case 'w_poly': known(); await NH.polymorph(); return true;
      case 'w_speed': known(); p.intr.fast = true; NH.msg('You are suddenly moving much faster.', 'good'); return true;
      case 'w_slow': known(); if (p.intr.fast) { p.intr.fast = false; NH.msg('You slow down.', 'warn'); } else NH.msg('You feel sluggish for a moment.', 'plain'); return true;
      case 'w_invis': known(); NH.gainIntrinsic('invis'); return true;
      case 'w_light': NH.readScroll({ key: 's_light', buc: 0 }); known(); return true;
      case 'w_undead': NH.msg('You shudder in dread.', 'plain'); return true;
      case 'w_missile': case 'w_cold': case 'w_lightning': {
        const res = { w_cold: 'coldRes', w_lightning: 'shockRes' }[k];
        if (res && NH.has(res)) NH.msg('The blast washes over you harmlessly.', 'good');
        else { NH.msg('You zap yourself. That was not smart.', 'bad'); NH.hurtPlayer(NH.roll(NH.ITEMS[k].dmg), 'zapping themselves with a wand'); }
        known(); if (k === 'w_lightning') p.status.blind = Math.max(p.status.blind, 10);
        return true;
      }
    }
    return false;
  }
  if (k === 'w_light') { NH.readScroll({ key: 's_light', buc: 0 }); known(); return true; }
  const bolts = {
    w_missile: { name: 'magic missile', color: 0xc0a0ff, power: 0.3 },
    w_cold: { name: 'bolt of cold', color: 0x9fe8ff, power: 0.6, element: 'cold' },
    w_lightning: { name: 'bolt of lightning', color: 0xe0f0ff, power: 0.6, element: 'shock' },
  };
  if (bolts[k]) { await NH.fireBolt(dir, { ...bolts[k], dmg: NH.ITEMS[k].dmg, onIdentify: known }); if (k === 'w_lightning') NH.msg('You are blinded by the flash!', 'warn'), (p.status.blind = Math.max(p.status.blind, 3)); return true; }
  const effects = { w_tele: 'tele', w_poly: 'poly', w_slow: 'slow', w_speed: 'speed', w_invis: 'invis', w_undead: 'undead' };
  if (effects[k]) { await NH.fireBolt(dir, { name: 'ray', color: 0xffe0ff, power: 0.25, effect: effects[k], onIdentify: known }); return true; }
  return false;
};
// What a ray with a special effect does to a monster
NH.rayEffect = (m, effect) => {
  const L = NH.lvl(), def = NH.MONSTERS[m.key], name = NH.cap(NH.monName(m));
  switch (effect) {
    case 'tele': { if (def.boss) { NH.msg(`${name} resists!`, 'warn'); break; } const s = NH.randomFloor(L, (x, y) => NH.monAt(x, y)); m.x = s.x; m.y = s.y; NH.msg(`${name} vanishes!`, 'good'); break; }
    case 'poly': {
      if (def.boss || m.key === 'shopkeeper') { NH.msg(`${name} resists!`, 'warn'); break; }
      const pool = Object.keys(NH.MONSTERS).filter(k => !NH.MONSTERS[k].boss && NH.MONSTERS[k].freq > 0);
      m.key = NH.pick(pool); const hp = Math.max(1, NH.roll(NH.MONSTERS[m.key].hp)); m.hp = m.maxHp = hp;
      NH.msg(`${name} turns into ${NH.an(NH.MONSTERS[m.key].name)}!`, 'warn'); break;
    }
    case 'slow': m.slow = true; NH.msg(`${name} seems to be moving slower.`, 'good'); break;
    case 'speed': m.energy += 24; NH.msg(`${name} seems to be moving faster.`, 'warn'); break;
    case 'invis': m.invis = true; NH.msg(`${name} suddenly disappears!`, 'warn'); break;
    case 'undead':
      if (def.undead) { m.flee = 30; m.hp -= NH.roll('2d8'); NH.msg(`${name} shudders and flees!`, 'good'); if (m.hp <= 0) NH.killMonster(m, true); }
      else NH.msg(`${name} doesn't seem to care.`, 'plain');
      break;
  }
};

// ---------------------------------------------------------------
// Potions (the newer ones)
// ---------------------------------------------------------------
NH.potionMore = (key, buc, it, known) => {
  const G = NH.G, p = G.player;
  switch (key) {
    case 'p_speed': p.intr.fast = true; NH.msg('You are suddenly moving much faster.', 'good'); known(); break;
    case 'p_seeinv': NH.msg('This tastes like fruit juice... and your eyes tingle.', 'plain'); if (buc >= 0) NH.gainIntrinsic('seeInvis'); break;
    case 'p_lev': p.status.floatTemp = (buc > 0 ? 50 : 15) + NH.rnd(40); NH.msg('You start to float in the air!', 'info'); known(); break;
    case 'p_enlight': NH.msg('You feel self-knowledgeable...', 'info'); known(); setTimeout(() => NH.ui.showSheet(), 50); break;
    case 'p_poly': known(); NH.polymorph(); break;
    case 'p_booze': p.nutrition += 10; p.status.confused += buc > 0 ? 0 : 3 + NH.rnd(5); NH.msg('Woo! This tastes like fiery berry punch. You feel a bit silly.', 'plain'); known(); break;
    case 'p_sick':
      known();
      if (NH.has('poisonRes')) { NH.msg('Yecch! This stuff tastes like old pond water. (But you resist it.)', 'plain'); break; }
      NH.msg('Yecch! This stuff tastes like poison.', 'bad'); NH.loseStat(NH.pick(['str', 'tgh', 'agi'])); NH.hurtPlayer(NH.rnd(10), 'a potion of sickness'); break;
    case 'p_blind': p.status.blind = Math.max(p.status.blind, buc < 0 ? 300 : 120 + NH.rnd(80)); NH.msg('A cloud of darkness falls upon you.', 'bad'); known(); break;
    case 'p_restore': {
      const max = p.statsMax || p.stats; let n = 0;
      for (const k in p.stats) if (p.stats[k] < max[k]) { p.stats[k] = max[k]; n++; }
      NH.msg(n ? 'Wow! This makes you feel great!' : 'Wow! This makes you feel... the same. You were already at your best.', 'good'); known(); break;
    }
    case 'p_energy': { const g = NH.rnd(buc > 0 ? 8 : 4) + 2; p.maxPw += g; p.pw = p.maxPw; NH.msg('Magical energies course through your body.', 'good'); known(); break; }
    case 'p_fullheal': p.maxHp += buc > 0 ? 8 : 4; p.hp = p.maxHp; p.status.blind = 0; p.status.hallu = 0; NH.msg('You feel completely healed.', 'good'); NH.render.fx('heal', {}); known(); break;
    case 'p_objdet': { const L = NH.lvl(); L.detected = (L.detected || []).concat(L.items.map(i => i.id)); NH.msg('You sense the presence of objects all over this floor.', 'good'); known(); break; }
    case 'p_mondet': p.status.mondet = buc > 0 ? 80 : 20; NH.msg('You sense the presence of monsters.', 'good'); known(); break;
    case 'p_acid':
      known();
      if (p.status.stoning) { p.status.stoning = 0; NH.msg('The acid burns away the stone in your body!', 'good'); }
      NH.msg('This burns!', 'bad'); NH.hurtPlayer(NH.rnd(buc < 0 ? 15 : 10), 'drinking acid'); break;
  }
};

// ---------------------------------------------------------------
// Tools
// ---------------------------------------------------------------
NH.applyMore = async (it) => {
  const G = NH.G, p = G.player, L = NH.lvl();
  switch (it.key) {
    case 'unihorn': {
      if (it.buc < 0) { p.status.confused += 5; NH.msg('You feel dizzy. That unicorn horn was cursed!', 'bad'); return true; }
      const fixed = [];
      for (const [k, word] of [['confused', 'less confused'], ['stunned', 'steadier'], ['blind', 'able to see'], ['hallu', 'clear-headed']]) {
        if (p.status[k] > 0 && !(k === 'blind' && p.status.blindfolded)) { p.status[k] = 0; fixed.push(word); }
      }
      const max = p.statsMax || p.stats;
      const low = Object.keys(p.stats).filter(k => p.stats[k] < max[k]);
      if (low.length && NH.chance(40)) { const k = NH.pick(low); p.stats[k]++; fixed.push('a little more like yourself'); }
      NH.msg(fixed.length ? `You feel ${fixed.join(', ')}.` : 'Nothing seems to happen.', fixed.length ? 'good' : 'plain');
      return true;
    }
    case 'blindfold':
      if (p.status.blindfolded) { p.status.blindfolded = false; p.status.blind = 0; NH.msg('You take off the blindfold. You can see again.', 'plain'); }
      else { p.status.blindfolded = true; p.status.blind = 99999; NH.msg('You put on the blindfold. Everything goes dark.', 'plain'); if (NH.has('telepathy')) NH.msg('But your mind senses every creature on this floor...', 'info'); }
      return true;
    case 'pickaxe': {
      const dir = await NH.ui.chooseDir('Dig in which direction? (> to dig down)', true);
      if (!dir) return false;
      if (dir[2] === 1 || (!dir[0] && !dir[1])) {
        if (G.depth >= NH.DUNGEON_DEPTH || NH.has('float')) return NH.zapDig([0, 0, 1]);   // can't dig here: no wear
        if (!NH.wearPick(it, NH.digDownCost())) return true;
        NH.msg('You dig a hole through the floor...', 'info'); return NH.zapDig([0, 0, 1]);
      }
      const x = p.x + dir[0], y = p.y + dir[1];
      const b = NH.boulderAt(x, y);
      if (b) { if (NH.wearPick(it, 1)) NH.smashBoulder(b); return true; }
      if (!NH.walkable(L, x, y) && x > 0 && y > 0 && x < NH.MAP_W - 1 && y < NH.MAP_H - 1) {
        if (!NH.wearPick(it, 1)) return true;
        L.tiles[NH.idx(x, y)] = NH.T.CORRIDOR; NH.msg('You dig through the rock.', 'plain'); NH.render.buildLevel(L); return true;
      }
      NH.msg('You swing the pick-axe through thin air.', 'plain');
      return true;
    }
    case 'oillamp': case 'magiclamp': {
      const what = await NH.ui.chooseFrom('The lamp', [{ label: 'Rub it', value: 'rub' }, { label: it.lit ? 'Snuff it out' : 'Light it', value: 'light' }]);
      if (!what) return false;
      if (what === 'light') { it.lit = !it.lit; NH.msg(it.lit ? 'The lamp is now lit. It casts a warm glow.' : 'You snuff out the lamp.', 'plain'); return true; }
      if (it.key === 'magiclamp' && NH.chance(it.buc > 0 ? 80 : it.buc < 0 ? 5 : 33)) {
        it.key = 'oillamp'; G.known.magiclamp = true;
        NH.msg('You rub the lamp... A cloud of smoke pours out and becomes a djinni!', 'good');
        if (NH.chance(it.buc > 0 ? 85 : 30)) { NH.msg('"I am in your debt. I will grant one wish!"', 'good'); await NH.doWish(); }
        else if (NH.chance(50)) NH.msg('"You disturbed me, fool!" The djinni vanishes in a huff.', 'warn');
        else { NH.msg('"Thank you for freeing me!" The djinni waves and vanishes.', 'plain'); }
        return true;
      }
      NH.msg('You rub the lamp. It gets a little shinier.', 'plain');
      return true;
    }
    case 'mirror': {
      const dir = await NH.ui.chooseDir('Point the mirror in which direction? (. at yourself)');
      if (!dir) return false;
      if (!dir[0] && !dir[1]) { NH.msg(p.status.hallu ? 'You look... is that a llama?' : p.form ? `You look like ${NH.an(NH.MONSTERS[p.form].name)}. Hmm.` : 'You look as good as ever.', 'plain'); return true; }
      const m = NH.monAt(p.x + dir[0], p.y + dir[1]);
      if (!m) { NH.msg('You reflect the empty dungeon.', 'plain'); return true; }
      const name = NH.cap(NH.monName(m));
      if (m.key === 'floateye') { m.sleep = 50; NH.msg(`${name} is frozen by its own reflection!`, 'good'); }
      else if (m.key === 'gorgon') { NH.msg(`${name} sees its reflection and turns to stone!`, 'good'); NH.killMonster(m, true, 'stone'); }
      else if (m.key === 'nymph') { NH.takeFromInv(it, 1); m.stolen = (m.stolen || []).concat(it); NH.msg(`${name} admires herself in your mirror, then steals it!`, 'bad'); }
      else if (NH.MONSTERS[m.key].undead && m.key.startsWith('vamp')) NH.msg(`${name} doesn't have a reflection!`, 'info');
      else { m.flee = NH.chance(30) ? 10 : 0; NH.msg(`${name} ${m.flee ? 'is frightened by its reflection!' : 'ignores its reflection.'}`, 'plain'); }
      return true;
    }
    case 'camera': {
      if (it.charges <= 0) { NH.msg('The camera is out of film.', 'plain'); it.chargesKnown = true; return true; }
      const dir = await NH.ui.chooseDir('Take a picture in which direction?');
      if (!dir) return false;
      it.charges--;
      if (!dir[0] && !dir[1]) { p.status.blind = Math.max(p.status.blind, 20); NH.msg('You take a picture of yourself. FLASH! You are blinded.', 'bad'); return true; }
      let x = p.x, y = p.y;
      for (let i = 0; i < 6; i++) { x += dir[0]; y += dir[1]; if (!NH.walkable(L, x, y)) break; const m = NH.monAt(x, y); if (m) { m.blind = 20 + NH.rn2(20); m.flee = 5; NH.msg(`FLASH! ${NH.cap(NH.monName(m))} is blinded by the flash!`, 'good'); return true; } }
      NH.msg('FLASH! You take a nice picture of the dungeon.', 'plain');
      return true;
    }
    case 'marker': {
      if (it.charges <= 0) { NH.msg('The marker is dried out.', 'plain'); return true; }
      const blank = p.inv.find(i => i.key === 's_blank');
      if (!blank) { NH.msg('You need a blank scroll to write on.', 'plain'); return false; }
      const t = ((await NH.ui.askText('What scroll do you want to write? (e.g. "enchant armor")', '')) || '').toLowerCase().replace(/^scroll of /, '').trim();
      const key = Object.keys(NH.ITEMS).find(k => NH.ITEMS[k].cls === 'scroll' && NH.ITEMS[k].name === t);
      if (!key) { NH.msg("That's not a scroll you've heard of.", 'plain'); return false; }
      const cost = 5 + NH.rnd(10);
      if (it.charges < cost) { NH.msg('The marker runs dry halfway through. The scroll is ruined.', 'warn'); it.charges = 0; NH.takeFromInv(blank, 1); return true; }
      it.charges -= cost; NH.takeFromInv(blank, 1);
      if (!G.known[key] && NH.chance(66)) { NH.msg("You don't really know how to write that one. You scribble nonsense.", 'warn'); return true; }
      const made = NH.addToInv(NH.makeItem(key, { buc: blank.buc })); G.known[key] = true;
      NH.msg(`You write a scroll of ${t}! ${made ? made.letter + ' - ' + NH.itemName(made) : ''}`, 'good');
      return true;
    }
  }
  return undefined;
};

// ---------------------------------------------------------------
// Gems and unicorns
// ---------------------------------------------------------------
NH.gemToUnicorn = (gem, uni) => {
  const def = NH.ITEMS[gem.key];
  if (def.real) {
    NH.G.player.luck = Math.min(10, NH.G.player.luck + 2); NH.G.known[gem.key] = true;
    NH.msg(`${NH.cap(NH.monName(uni))} graciously catches the ${def.name}. You feel lucky!`, 'good');
    uni.peaceful = true; uni.aware = false;
  } else if (def.stone) {
    NH.msg(`${NH.cap(NH.monName(uni))} is not interested in a gray stone.`, 'plain'); NH.placeItem(gem, uni.x, uni.y);
  } else {
    NH.G.known[gem.key] = true;
    NH.msg(`${NH.cap(NH.monName(uni))} sniffs the glass and looks insulted. It was worthless.`, 'plain'); NH.placeItem(gem, uni.x, uni.y);
  }
};

// ---------------------------------------------------------------
// Bows: fire arrows with f (Projectiles family, reticle minigame)
// ---------------------------------------------------------------
NH.doFire = async () => {
  const G = NH.G, p = G.player, L = NH.lvl();
  const bow = NH.wielded();
  const arrows = p.inv.find(i => NH.ITEMS[i.key].ammo);
  if (!bow || !NH.ITEMS[bow.key].launcher) { NH.msg('You need to wield a bow to fire arrows. (Or throw things with t.)', 'warn'); return false; }
  if (!arrows) { NH.msg('You have no arrows!', 'warn'); return false; }
  const dir = await NH.ui.chooseDir('Fire in which direction?');
  if (!dir || (!dir[0] && !dir[1])) return false;
  const n = Math.min(arrows.qty, 1 + NH.rn2(p.cls === 'rogue' ? 3 : 2));
  let x = p.x, y = p.y, target = null;
  for (let i = 0; i < 10; i++) { const nx = x + dir[0], ny = y + dir[1]; if (!NH.walkable(L, nx, ny) || NH.boulderAt(nx, ny)) break; x = nx; y = ny; const m = NH.monAt(x, y); if (m && !m.pet) { target = m; break; } }
  const shot = NH.takeFromInv(arrows, n);
  NH.render.fx('bolt', { from: p, to: target || { x, y }, color: 0xfff0d0 });
  if (!target) { shot.x = x; shot.y = y; L.items.push(shot); NH.msg(`You shoot ${n > 1 ? n + ' arrows' : 'an arrow'}. Nothing there.`, 'plain'); return true; }
  if (target.peaceful) NH.angerPeaceful(target);
  const D = NH.derived('projectiles'), def = NH.MONSTERS[target.key];
  const score = await NH.mini.attack({ game: 'reticle', difficulty: NH.attackDifficulty(NH.weaponPower(bow), 'projectiles'), power: NH.weaponPower(bow), skill: 'projectiles', reflex: D.reflex, title: `Projectiles: ${n > 1 ? n + ' arrows' : 'arrow'}`, target: def.name });
  const bonus = { perfect: 8, good: 4, ok: 0 }[score];
  let kept = 0;
  for (let i = 0; i < n && target.hp > 0; i++) {
    if (score === 'miss' || (score !== 'perfect' && D.hit + bow.ench + def.ac + (bonus || 0) <= NH.rnd(20))) { NH.msg(`The arrow misses ${NH.monName(target)}.`, 'plain'); kept++; continue; }
    let dmg = NH.roll(NH.ITEMS[shot.key].dmg) + shot.ench + bow.ench + NH.skillDmg('projectiles');
    NH.practice('projectiles'); NH.exercise('agi', 1);
    if (score === 'perfect') dmg = Math.ceil(dmg * 1.5);
    target.hp -= Math.max(1, dmg); target.aware = true;
    NH.render.fx('swing', { x: target.x, y: target.y, dmg: Math.max(1, dmg), perfect: score === 'perfect', noLunge: true });
    if (target.hp <= 0) NH.killMonster(target, true); else NH.msg(`The arrow hits ${NH.monName(target)}.`, 'plain');
    if (NH.chance(60)) kept++;   // some arrows break
  }
  if (kept) { shot.qty = kept; shot.x = target.x; shot.y = target.y; L.items.push(shot); }
  return true;
};

// ---------------------------------------------------------------
// Food (the newer ones)
// ---------------------------------------------------------------
const FORTUNES = [
  'You will find a hidden treasure. It might be a rock.',
  'Never eat a cockatrice. Seriously.',
  'A unicorn loves a gift of real gems.',
  'Elbows are just knees for your arms.',
  'Trolls get back up. Eat them, or leave quickly.',
  'Wishing for more wishes never works.',
  'A blindfold can save you from a gorgon.',
  'The best armor is not getting hit.',
  'Not all treasure chests are treasure chests.',
  'Nurses prefer patients without armor.',
];
NH.eatFood = (it) => {
  const p = NH.G.player;
  switch (it.key) {
    case 'cookie': NH.msg(`This cookie has a scrap of paper inside. It reads: "${NH.pick(FORTUNES)}"`, 'info'); return true;
    case 'carrot': NH.msg('Crunchy! Your eyes feel sharper.', 'plain'); if (p.status.blind && !p.status.blindfolded) { p.status.blind = 0; NH.msg('You can see again.', 'good'); } return true;
    case 'banana': NH.msg('Mmm, a perfectly ripe banana.', 'plain'); return true;
    case 'wolfsbane': NH.msg('This tastes bitter and herbal.', 'plain'); if (p.intr.lycan) { delete p.intr.lycan; NH.msg('You feel purified. The fever is gone.', 'good'); } return true;
    case 'royaljelly': NH.msg('This tastes sweet and rich. You feel stronger!', 'good'); if (p.stats.str < NH.statCap('str')) p.stats.str++; p.hp = Math.min(p.maxHp, p.hp + NH.rnd(20)); return true;
    case 'waybread': NH.msg('This waybread is light and filling. You feel ready for anything.', 'plain'); return true;
    case 'tripe': NH.msg('Yak! Dog food! You manage to choke it down.', 'plain'); return true;
  }
  return false;
};
