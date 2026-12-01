// A thief that steals and vanishes doesn't finish its other attacks that turn,
// and drops what it stole when it dies.
// Run: python3 build.py && node test/run.js test/thief.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    NH.sleepMs = async () => {};
    let afterSteal = 0, ok = 0;
    for (let i = 0; i < 20; i++) {
      NH.newGame('warrior', 'T'); const p = NH.G.player, L = NH.lvl(); L.monsters = [];
      const s = NH.freeAdjacent(p.x, p.y); const m = NH.makeMonster('nymph', s.x, s.y); m.aware = true; L.monsters.push(m);
      const atk = [NH.atkOf('mugs 1d1 steal')[0], NH.atkOf('kicks 5d1')[0]];
      const hp = p.hp, inv = p.inv.length;
      NH.G.seenDefense.nymph = true; p.lvl = 10;
      await NH.resolveMonsterAttacks(atk.map(a => ({ mon: m, atk: a })));
      if (p.inv.length < inv && NH.dist(m, p) > 1) { ok++; if (hp - p.hp >= 5) afterSteal++; }
    }
    // killing it drops the loot
    const p = NH.G.player, L = NH.lvl(), m = L.monsters[0]; const n = (m.stolen || []).length;
    NH.killMonster(m, true); const dropped = NH.itemsAt(m.x, m.y).filter(i => i.key !== 'corpse').length;
    return { ok, afterSteal, n, dropped };
  });
  console.log(JSON.stringify(r));
  console.log(r.ok > 0 && r.afterSteal === 0 ? 'ok   after stealing and vanishing, its other attacks miss (' + r.ok + ' steals)' : 'FAIL hit after steal ' + r.afterSteal);
  console.log(r.n === 0 || r.dropped >= r.n ? 'ok   killing it drops what it stole' : 'FAIL drop');
};
