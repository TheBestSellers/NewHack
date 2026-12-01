// 0.6: traps, perfect hits always land, damage-per-projectile dodging scaled by speed, dodge toggle
module.exports = async (page, ROOT) => {
  // real minigame: count projectiles for fast vs slow monsters
  const counts = await page.evaluate(async () => {
    const res = {}; NH.newGame('warrior', 'T');
    for (const [name, spd, dmg] of [['fast tiny', 24, '1d2'], ['normal', 12, '1d6'], ['slow giant', 6, '4d8']]) {
      NH.mini._hitCount = 0; NH.mini._spawned = 0;
      const pr = NH.mini.defend({ attacks: [{ pattern: 'swarm', lvl: 3, spd, avg: NH.avgDice(dmg), label: name, color: 0xff8080 }] });
      const r = await pr; res[name] = `${NH.mini._spawned} orbs, ${r.hitLog[0].length} hits`;
    }
    return res;
  });
  console.log('hits taken standing still (swarm):', JSON.stringify(counts));
  const out = await page.evaluate(async () => {
    const log = [], errs = [];
    NH.ui.confirm = async () => true; NH.sleepMs = async () => {}; NH.ui.chooseFrom = async (t, o) => o[0].value; NH.ui.askText = async () => '';
    const act = async (label, fn) => { const n = NH.G.messages.length; try { await NH.act(fn); } catch (e) { errs.push(label + ' ' + e.message); } log.push(label + ': ' + NH.G.messages.slice(n).map(m => m.text).join(' / ').slice(0, 220)); };
    // traps on floors
    NH.newGame('warrior', 'T'); let tot = 0, kinds = new Set();
    for (let d = 1; d <= 20; d++) { NH.enterLevel(d, 'down'); tot += NH.lvl().traps.length; NH.lvl().traps.forEach(t => kinds.add(t.kind)); }
    log.push(`traps on 20 floors: ${tot}, kinds: ${kinds.size}`);
    // spring every kind
    for (const k of Object.keys(NH.TRAPS)) {
      NH.newGame('warrior', 'T'); NH.enterLevel(10, 'down'); NH.lvl().monsters = []; const p = NH.G.player; p.hp = p.maxHp = 200;
      const L = NH.lvl(); const s = NH.freeAdjacent(p.x, p.y); L.traps = [{ kind: k, x: s.x, y: s.y, seen: false }];
      await act(k, () => NH.doMove(s.x - p.x, s.y - p.y));
      if (p.trapped) { const tr = p.trapped.kind; await act('  struggle', () => NH.doMove(1, 0)); log.push(`  stuck in ${tr}, now depth ${NH.G.depth}`); }
    }
    // levitation floats over, can't pick up
    NH.newGame('warrior', 'T'); NH.lvl().monsters = []; { const p = NH.G.player; p.status.floatTemp = 50; const s = NH.freeAdjacent(p.x, p.y); NH.lvl().traps = [{ kind: 'bear', x: s.x, y: s.y, seen: false }]; NH.placeItem(NH.makeItem('arrow', { qty: 3 }), s.x, s.y);
      await act('float over bear trap', () => NH.doMove(s.x - p.x, s.y - p.y)); log.push('  trapped? ' + !!p.trapped);
      await act('float pickup', NH.doPickup); }
    // search
    NH.newGame('warrior', 'T'); NH.lvl().monsters = []; { const p = NH.G.player; const s = NH.freeAdjacent(p.x, p.y); NH.lvl().traps = [{ kind: 'pit', x: s.x, y: s.y, seen: false }]; for (let i = 0; i < 6 && !NH.lvl().traps[0].seen; i++) await act('search', NH.doSearch); log.push('  found: ' + NH.lvl().traps[0].seen); }
    // monster falls into a trap
    NH.newGame('warrior', 'T'); NH.lvl().monsters = []; NH.spawnNear('jackal', 1); { const m = NH.lvl().monsters[0]; NH.lvl().traps = []; let hits = 0; for (let i = 0; i < 40; i++) { const s = NH.freeAdjacent(m.x, m.y); if (!s) break; NH.lvl().traps = [{ kind: 'pit', x: s.x, y: s.y, seen: false }]; const before = m.trapped || 0; NH.stepMonster(m, s.x - m.x, s.y - m.y); if (m.trapped > before) hits++; m.trapped = 0; } log.push('jackal fell in pits: ' + hits + '/40'); }
    // perfect always hits: monster with impossible AC
    NH.newGame('warrior', 'T'); NH.lvl().monsters = []; NH.spawnNear('jackal', 1); { const m = NH.lvl().monsters[0]; m.hp = m.maxHp = 9999; NH.MONSTERS.jackal.ac -= 100; NH.mini.attack = async () => 'perfect'; let landed = 0; for (let i = 0; i < 20; i++) { const hp = m.hp; await NH.playerAttack(m); if (m.hp < hp) landed++; } NH.MONSTERS.jackal.ac += 100; log.push('perfect hits vs AC -100: ' + landed + '/20'); }
    // multi-hit from dodge log + auto resolve scaling
    NH.newGame('warrior', 'T'); NH.lvl().monsters = []; NH.spawnNear('jackal', 1); { const p = NH.G.player; p.hp = p.maxHp = 500; const m = NH.lvl().monsters[0]; const hp0 = p.hp; NH.applyHits(m, { verb: 'bites', dmg: '1d2' }, [false, false, false, false]); log.push('4 jackal hits did ' + (hp0 - p.hp) + ' damage'); }
    // toggle
    NH.newGame('warrior', 'T'); NH.lvl().monsters = []; { const p = NH.G.player; p.lvl = 10; NH.G.seenDefense.jackal = true; NH.spawnNear('jackal', 1); const m = NH.lvl().monsters[0]; NH.G.simpleCombat = true; let games = 0; NH.mini.defend = async ({ attacks }) => { games++; window.__att = attacks; return { hits: attacks.map(() => true), blocked: attacks.map(() => false), hitLog: attacks.map(() => [false, false]) }; };
      await NH.resolveMonsterAttacks([{ mon: m, atk: NH.MONSTERS.jackal.atk[0] }]); log.push('simple combat games: ' + games);
      NH.G.simpleCombat = false; await NH.resolveMonsterAttacks([{ mon: m, atk: NH.MONSTERS.jackal.atk[0] }]); log.push('default (dodge everything) games: ' + games + ' label: ' + window.__att[0].label + ' spd ' + window.__att[0].spd); }
    log.push('ERRS ' + JSON.stringify(errs));
    return log;
  });
  console.log(out.join('\n'));
  await page.evaluate(() => { NH.newGame('warrior', 'T'); const p = NH.G.player; for (const [dx, dy, k] of [[1, 0, 'bear'], [2, 0, 'pit'], [0, 1, 'teleport'], [1, 1, 'fire']]) if (NH.walkable(NH.lvl(), p.x + dx, p.y + dy)) NH.lvl().traps.push({ kind: k, x: p.x + dx, y: p.y + dy, seen: true }); NH.render.buildTraps(NH.lvl()); NH.refresh(); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ROOT}/test/shots/v12-traps.png` });
};
