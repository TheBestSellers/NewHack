// ===============================================================
// traps.js: hidden floor traps, in the spirit of the classic game
//
// Every floor hides a few traps. You don't see them until:
//   * you step on one (ouch),
//   * you search for them with s (looks at the 8 squares around you),
//   * or you watch a monster set one off.
// Once found, a trap shows on the floor and click-to-walk goes around it.
//
// Floating (levitation) carries you right over every trap,
// but while you float you can't reach the floor to pick things up.
// Flying monsters (bats, birds, ghosts, vortices...) float over traps too.
// ===============================================================
(() => {
  // min = shallowest floor it can appear on, freq = how common it is
  NH.TRAPS = {
    arrow:     { name: 'arrow trap',          min: 1,  freq: 10, color: 0xd8c8a0, glyph: '➶' },
    dart:      { name: 'dart trap',           min: 1,  freq: 9,  color: 0x9fd86a, glyph: '➵' },
    rock:      { name: 'falling rock trap',   min: 1,  freq: 8,  color: 0xb0a898, glyph: '◆' },
    squeaky:   { name: 'squeaky board',       min: 1,  freq: 8,  color: 0xc89060, glyph: '♪' },
    bear:      { name: 'bear trap',           min: 1,  freq: 8,  color: 0xc0c8d8, glyph: '✶' },
    pit:       { name: 'pit',                 min: 1,  freq: 9,  color: 0x6a5a48, glyph: '◯' },
    web:       { name: 'web',                 min: 2,  freq: 5,  color: 0xeeeeee, glyph: '#' },
    sleepgas:  { name: 'sleeping gas trap',   min: 2,  freq: 6,  color: 0xc79bff, glyph: '☁' },
    rust:      { name: 'rust trap',           min: 2,  freq: 5,  color: 0x4fa8ff, glyph: '≈' },
    boulder:   { name: 'rolling boulder trap', min: 2, freq: 5,  color: 0x9a9ab0, glyph: '●' },
    teleport:  { name: 'teleport trap',       min: 3,  freq: 6,  color: 0xff7fe0, glyph: '✧' },
    trapdoor:  { name: 'trap door',           min: 3,  freq: 5,  color: 0x2a2a3a, glyph: '▼' },
    spikedpit: { name: 'spiked pit',          min: 4,  freq: 6,  color: 0x8a4a38, glyph: '✸' },
    fire:      { name: 'fire trap',           min: 5,  freq: 5,  color: 0xff7a3a, glyph: '♨' },
    magic:     { name: 'magic trap',          min: 5,  freq: 5,  color: 0xffe27a, glyph: '✺' },
    antimagic: { name: 'anti-magic field',    min: 6,  freq: 4,  color: 0x6a7aff, glyph: '∅' },
    landmine:  { name: 'land mine',           min: 7,  freq: 4,  color: 0xff4040, glyph: '✹' },
    levelport: { name: 'level teleporter',    min: 8,  freq: 3,  color: 0x9f7fff, glyph: '✦' },
    poly:      { name: 'polymorph trap',      min: 9,  freq: 3,  color: 0x7fffd0, glyph: '?' },
  };
  const FLYING_SHAPES = ['eye', 'bird', 'spirit', 'dragon', 'bat', 'ghost', 'vortex'];

  NH.trapAt = (x, y, L = NH.lvl()) => (L.traps || []).find(t => t.x === x && t.y === y);
  NH.knownTrapAt = (x, y) => { const t = NH.trapAt(x, y); return t && t.seen ? t : null; };
  NH.trapName = (t) => NH.TRAPS[t.kind].name;
  const theTrap = (t) => 'the ' + NH.trapName(t);

  // ---------- Building a floor ----------
  NH.placeTraps = (L, depth) => {
    L.traps = [];
    // no trap doors on the very bottom floor (there's nowhere to fall to)
    const kinds = Object.keys(NH.TRAPS).filter(k => NH.TRAPS[k].min <= depth && !(['trapdoor', 'levelport'].includes(k) && depth >= NH.DUNGEON_DEPTH));
    const n = 2 + Math.floor(depth / 3) + NH.rn2(3);
    const up = L.features.find(f => f.type === 'upstairs');
    for (let i = 0; i < n; i++) {
      const s = NH.randomFloor(L, (x, y) => NH.featureAt(L, x, y) || NH.trapAt(x, y, L) || NH.roomAt(L, x, y)?.shop || (up && NH.dist({ x, y }, up) < 3));
      if (!s) continue;
      L.traps.push({ kind: NH.weighted(kinds.map(k => [k, NH.TRAPS[k].freq])), x: s.x, y: s.y, seen: false });
    }
  };

  // Show a trap from now on
  NH.revealTrap = (t) => {
    if (t.seen) return;
    t.seen = true;
    NH.render && NH.render.buildTraps && NH.render.buildTraps(NH.lvl());
  };
  const removeTrap = (t) => { const L = NH.lvl(); L.traps = L.traps.filter(o => o !== t); NH.render && NH.render.buildTraps && NH.render.buildTraps(L); };

  // Are you floating over the floor right now? (levitation, or a flying body)
  NH.floating = () => {
    const p = NH.G.player;
    return NH.has('float') || (p.form && FLYING_SHAPES.includes(NH.MONSTERS[p.form].shape));
  };

  // ---------- Searching (s) ----------
  NH.doSearch = async () => {
    const p = NH.G.player; let found = 0;
    for (const [dx, dy] of NH.DIR8) {
      const t = NH.trapAt(p.x + dx, p.y + dy);
      // Spirit and Luck-free: about 1 in 3 per search, better with a high Spirit (wis)
      if (t && !t.seen && NH.chance(30 + (p.stats.wis || 10))) { NH.revealTrap(t); found++; NH.msg(`You find ${NH.an(NH.trapName(t))}!`, 'warn'); }
    }
    if (!found) NH.msg('You search around you, but find nothing.', 'plain');
    return true;
  };

  // ---------- Being stuck (bear traps, pits, webs) ----------
  // Returns true if you spent this turn struggling instead of moving.
  NH.trapStuck = () => {
    const p = NH.G.player;
    if (!p.trapped) return false;
    if (NH.floating() && p.trapped.kind !== 'bear') { NH.msg('You float up and out.', 'info'); p.trapped = null; return false; }
    p.trapped.turns--;
    const T = p.trapped;
    if (T.turns <= 0) {
      p.trapped = null;
      NH.msg(T.kind === 'bear' ? 'You pull your foot free of the bear trap!' : T.kind === 'web' ? 'You tear through the web!' : 'You crawl to the edge of the pit.', 'info');
      return true;
    }
    NH.msg(T.kind === 'bear' ? 'You are caught in a bear trap.' : T.kind === 'web' ? 'You are stuck in the web.' : 'You are still in a pit.', 'warn');
    if (T.kind === 'bear') NH.exercise('str', 1);
    return true;
  };

  // ---------- Stepping onto a trap ----------
  NH.stepOnTrap = async () => {
    const G = NH.G, p = G.player;
    const t = NH.trapAt(p.x, p.y); if (!t) return;
    const name = NH.trapName(t);
    if (NH.floating()) { NH.revealTrap(t); NH.msg(`You float over ${NH.an(name)}.`, 'info'); return; }
    // known traps: you usually step carefully around the trigger
    if (t.seen && !['teleport', 'levelport', 'magic'].includes(t.kind) && NH.chance(70)) { NH.msg(`You escape ${NH.an(name)}.`, 'good'); return; }
    NH.revealTrap(t);
    await NH.springTrap(t);
  };

  // A quick "did it hit you?" check: better armor and Agility help
  const trapHits = () => 10 + NH.playerAC() + Math.floor(NH.G.depth / 2) > NH.rnd(20);

  NH.springTrap = async (t) => {
    const G = NH.G, p = G.player, L = NH.lvl();
    switch (t.kind) {
      case 'arrow':
        if (trapHits()) { NH.msg('An arrow shoots out at you! It hits!', 'bad'); NH.hurtPlayer(NH.rnd(6), 'an arrow trap'); }
        else NH.msg('An arrow shoots out at you! You dodge it.', 'good');
        if (NH.chance(80)) NH.placeItem(NH.makeItem('arrow', { qty: 1 }), p.x, p.y);
        break;
      case 'dart':
        if (trapHits()) {
          NH.msg('A little dart shoots out at you! It hits!', 'bad');
          if (NH.chance(33)) { if (NH.has('poisonRes')) NH.msg('The dart was poisoned, but you seem fine.', 'good'); else { NH.msg('The dart was poisoned!', 'bad'); NH.loseStat && NH.loseStat('str'); } }
          NH.hurtPlayer(NH.rnd(3), 'a dart trap');
        } else NH.msg('A little dart shoots out at you! You dodge it.', 'good');
        break;
      case 'rock':
        if (p.worn.head) { NH.msg('A trap door in the ceiling opens and a rock falls on your head! Your helmet saves you.', 'warn'); NH.hurtPlayer(2, 'a falling rock'); }
        else { NH.msg('A trap door in the ceiling opens and a rock falls on your head!', 'bad'); NH.hurtPlayer(NH.roll('2d6'), 'a falling rock'); }
        break;
      case 'squeaky':
        NH.msg(NH.pick(['A board beneath you squeaks loudly.', 'A board beneath you squeaks a loud C sharp.', 'SQUEAK! Everyone heard that.']), 'warn');
        for (const m of L.monsters) if (!m.pet && NH.dist(m, p) <= 12) { m.sleep = 0; m.deep = false; m.aware = true; }
        break;
      case 'bear':
        NH.msg('A bear trap closes on your foot! SNAP!', 'bad');
        NH.hurtPlayer(NH.roll('2d4'), 'a bear trap');
        p.trapped = { kind: 'bear', turns: 4 + NH.rn2(4) };
        break;
      case 'pit': case 'spikedpit': {
        const spiked = t.kind === 'spikedpit';
        NH.msg(spiked ? 'You fall into a pit! You land on a set of sharp iron spikes!' : 'You fall into a pit!', 'bad');
        if (spiked && NH.chance(16)) { if (NH.has('poisonRes')) NH.msg('The spikes were poisoned, but you seem fine.', 'good'); else { NH.msg('The spikes were poisoned!', 'bad'); NH.loseStat && NH.loseStat('str'); } }
        NH.hurtPlayer(spiked ? NH.rnd(10) : NH.rnd(6), spiked ? 'a spiked pit' : 'falling into a pit');
        p.trapped = { kind: 'pit', turns: 2 + NH.rn2(4) };
        break;
      }
      case 'web':
        NH.msg('You stumble into a spider web!', 'warn');
        p.trapped = { kind: 'web', turns: Math.max(1, 6 - Math.floor((p.stats.str - 10) / 2) + NH.rn2(3)) };
        if (p.stats.str >= 18 && NH.chance(50)) { NH.msg('You tear right through it!', 'good'); p.trapped = null; removeTrap(t); }
        break;
      case 'sleepgas':
        NH.msg('A cloud of gas puffs up around you!', 'warn');
        if (NH.paralyze(NH.rnd(12) + 4, 'sleep')) NH.msg('You fall asleep.', 'bad');
        break;
      case 'rust': {
        const a = NH.invItem(p.worn.head) || NH.invItem(p.worn.body) || NH.wielded();
        if (a && a.key !== 'corpse' && a.ench > -3) { a.ench--; NH.msg(`A gush of water hits you! Your ${NH.ITEMS[a.key].name} rusts.`, 'bad'); }
        else NH.msg('A gush of water hits you! You are soaked, but fine.', 'plain');
        break;
      }
      case 'boulder':
        NH.msg('Click! You hear a rumble... a boulder comes rolling at you!', 'warn');
        if (NH.chance(Math.min(80, 25 + p.stats.agi * 2))) NH.msg('You jump out of the way just in time!', 'good');
        else { NH.msg('The boulder slams into you!', 'bad'); NH.hurtPlayer(NH.roll('2d8'), 'a rolling boulder'); }
        { const s = NH.freeAdjacent(p.x, p.y); if (s && NH.ITEMS.boulder) NH.placeItem(NH.makeItem('boulder'), s.x, s.y); }
        break;
      case 'teleport':
        NH.msg('You step on a shimmering square...', 'info');
        p.trapped = null;
        await NH.teleportPlayer();
        break;
      case 'trapdoor': {
        if (G.depth >= NH.DUNGEON_DEPTH) { NH.msg('A trap door opens... but there is nothing below. It shuts again.', 'plain'); break; }
        NH.msg('A trap door opens up under you! You fall through...', 'bad');
        p.trapped = null; p.stuckTo = null;
        const to = Math.min(NH.DUNGEON_DEPTH, G.depth + 1 + (NH.chance(30) ? 1 : 0));
        NH.enterLevel(to, 'fall');
        NH.msg(`You land on floor ${to}.`, 'info');
        break;
      }
      case 'fire':
        NH.msg('A tower of flame erupts from the floor!', 'bad');
        NH.render && NH.render.fx && NH.render.fx('fire', { x: p.x, y: p.y });
        if (NH.has('fireRes')) NH.msg("The fire doesn't feel hot!", 'good');
        else {
          NH.hurtPlayer(NH.roll('2d4'), 'a fire trap');
          const sc = p.inv.find(i => NH.ITEMS[i.key].cls === 'scroll');
          if (sc && NH.chance(33)) { NH.takeFromInv(sc, 1); NH.msg('One of your scrolls catches fire and burns away!', 'bad'); }
        }
        break;
      case 'magic': {
        const r = NH.rn2(5);
        if (r === 0) { NH.msg('You are caught in a magical explosion!', 'bad'); NH.hurtPlayer(NH.rnd(10), 'a magic trap'); p.maxPw += 2; p.pw = Math.min(p.maxPw, p.pw + 2); NH.msg('Your body absorbs some of the magical energy!', 'good'); removeTrap(t); }
        else if (r === 1) { NH.msg('A blinding flash! Monsters appear around you!', 'bad'); p.status.blind = Math.max(p.status.blind, 5); for (let i = 0; i < 1 + NH.rn2(3); i++) NH.spawnNear && NH.spawnNear(NH.pick(Object.keys(NH.MONSTERS).filter(k => !NH.MONSTERS[k].boss && !NH.MONSTERS[k].unique && NH.MONSTERS[k].lvl <= G.depth + 1 && k !== 'shopkeeper')), 2); }
        else if (r === 2) { NH.msg('A deafening roar shakes the floor! Every monster wakes up.', 'warn'); for (const m of L.monsters) { m.sleep = 0; m.deep = false; m.aware = true; } }
        else if (r === 3) { NH.msg('You feel a strange tingle, and feel a little better.', 'good'); p.hp = Math.min(p.maxHp, p.hp + NH.rnd(8)); }
        else { NH.msg('You smell hamburgers. Weird.', 'plain'); }
        break;
      }
      case 'antimagic':
        if (p.pw > 0) { const lose = Math.min(p.pw, NH.rnd(10) + 2); p.pw -= lose; NH.msg('You feel your magical energy drain away!', 'bad'); }
        else NH.msg('You feel a strange emptiness, but you had no Power to lose.', 'plain');
        break;
      case 'landmine':
        NH.msg('KAABLAMM!!! You triggered a land mine!', 'bad');
        NH.render && NH.render.fx && NH.render.fx('fire', { x: p.x, y: p.y });
        t.kind = 'pit'; NH.render && NH.render.buildTraps && NH.render.buildTraps(L);   // it leaves a crater
        p.status.stunned = Math.max(p.status.stunned || 0, 3);
        NH.hurtPlayer(NH.rnd(16), 'a land mine');
        if (!G.over) p.trapped = { kind: 'pit', turns: 2 + NH.rn2(3) };
        break;
      case 'levelport':
        NH.msg('You step onto a glowing circle of runes...', 'info');
        p.trapped = null;
        await NH.levelTeleport();
        break;
      case 'poly':
        NH.msg('You feel a change coming over you.', 'warn');
        removeTrap(t);
        if (!NH.has('polyControl') && NH.mentalSave()) { NH.msg('You feel momentarily different, but it passes.', 'plain'); break; }
        if (NH.polymorph) await NH.polymorph();
        break;
    }
  };

  // ---------- Monsters and traps ----------
  // Monsters fall into traps too (and you learn where the trap is if you see it happen).
  const monsterSpring = (m, t) => {
    const L = NH.lvl(), def = NH.MONSTERS[m.key], see = NH.canSee(m.x, m.y), name = NH.cap(NH.monName(m));
    const tell = (s) => { if (see) { NH.revealTrap(t); NH.msg(s, 'info'); } };
    const hurt = (d) => { m.hp -= d; m.aware = true; if (m.hp <= 0) { if (see) NH.msg(`${name} is killed by ${theTrap(t)}!`, 'good'); NH.killMonster(m, false); } };
    switch (t.kind) {
      case 'arrow': tell(`An arrow shoots out at ${NH.monName(m)}!`); hurt(NH.rnd(6)); break;
      case 'dart': tell(`A dart shoots out at ${NH.monName(m)}!`); hurt(NH.rnd(3)); break;
      case 'rock': tell(`A rock falls on ${NH.monName(m)}'s head!`); hurt(NH.roll('2d6')); break;
      case 'squeaky': if (see) tell(`A board squeaks loudly under ${NH.monName(m)}.`); else NH.msg('You hear a distant squeak.', 'plain'); break;
      case 'bear': tell(`${name} is caught in a bear trap!`); m.trapped = 4 + NH.rn2(4); hurt(NH.roll('2d4')); break;
      case 'pit': case 'spikedpit': tell(`${name} falls into a pit!`); m.trapped = 2 + NH.rn2(3); hurt(t.kind === 'spikedpit' ? NH.rnd(10) : NH.rnd(6)); break;
      case 'web': if (def.shape === 'spider') break; tell(`${name} is caught in a web!`); m.trapped = 3 + NH.rn2(4); break;
      case 'sleepgas': tell(`A puff of gas makes ${NH.monName(m)} fall asleep.`); m.sleep = 10 + NH.rn2(10); break;
      case 'fire': tell(`${name} is caught in a tower of flame!`); hurt(NH.roll('2d4')); break;
      case 'landmine': tell(`KAABLAMM!!! ${name} triggers a land mine!`); if (!see) NH.msg('You hear a distant explosion!', 'warn'); t.kind = 'pit'; hurt(NH.rnd(16)); break;
      case 'teleport': { tell(`${name} vanishes!`); const s = NH.randomFloor(L, (x, y) => NH.monAt(x, y)); if (s) { m.x = s.x; m.y = s.y; } break; }
      case 'trapdoor': case 'levelport': tell(`${name} ${t.kind === 'trapdoor' ? 'falls through a trap door' : 'vanishes in a flash of runes'}!`); m.hp = 0; m.vanished = true; break;
      default: break;
    }
  };

  const origStep = NH.stepMonster;
  NH.stepMonster = (m, dx, dy, flee) => {
    if (m.trapped > 0) { m.trapped--; return true; }   // stuck in a pit, web or bear trap
    const moved = origStep(m, dx, dy, flee);
    if (moved && !m.pet) {
      const t = NH.trapAt(m.x, m.y), def = NH.MONSTERS[m.key];
      // flying monsters float over; monsters often know where old traps are
      if (t && !FLYING_SHAPES.includes(def.shape) && !def.phase && NH.chance(t.seen ? 40 : 75)) monsterSpring(m, t);
    }
    return moved;
  };

  // Teleporting or changing floors frees you from a trap
  const origTele = NH.teleportPlayer;
  NH.teleportPlayer = async (...a) => { NH.G.player.trapped = null; return origTele(...a); };
  const origEnter = NH.enterLevel;
  NH.enterLevel = (...a) => {
    if (NH.G && NH.G.player) NH.G.player.trapped = null;
    origEnter(...a);
    const L = NH.lvl(); if (!L.traps) NH.placeTraps(L, NH.G.depth);   // new floors (and older saves) get traps
    NH.render && NH.render.buildTraps && NH.render.buildTraps(L);
  };
})();
