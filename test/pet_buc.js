// Pets charge and fight harder; blessed gear is always +, cursed always -, wands follow.
// Run: python3 build.py && node test/run.js test/pet_buc.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    // --- pets
    let kills = 0, charged = 0; const N = 20;
    for (let i = 0; i < N; i++) {
      NH.newGame('warrior', 'T'); const p = NH.G.player, L = NH.lvl(); L.monsters = [];
      const s = NH.freeAdjacent(p.x, p.y); const dog = NH.makeMonster('littledog', s.x, s.y); dog.pet = true; dog.tame = 10; L.monsters.push(dog);
      const spot = NH.randomFloor(L, (x, y) => NH.dist({ x, y }, p) < 3 || NH.dist({ x, y }, p) > 5 || NH.monAt(x, y) || !NH.canSee(x, y));
      if (!spot) continue;
      const j = NH.makeMonster('jackal', spot.x, spot.y); j.sleep = 999; L.monsters.push(j);   // asleep so it doesn't come to you
      const d0 = NH.dist(dog, j);
      for (let t = 0; t < 12 && j.hp > 0; t++) NH.petAct(dog);
      if (NH.dist(dog, j) < d0 || j.hp <= 0) charged++;
      if (j.hp <= 0) kills++;
    }
    // --- blessed / cursed
    const bad = [];
    for (let i = 0; i < 300; i++) for (const k of ['longsword', 'leather', 'helmet']) { const it = NH.makeItem(k); if ((it.buc > 0 && it.ench < 1) || (it.buc < 0 && it.ench > -1) || (it.buc === 0 && it.ench !== 0)) bad.push([k, it.buc, it.ench]); }
    let wb = 0, wc = 0, wu = 0, nb = 0, nc = 0, nu = 0;
    for (let i = 0; i < 600; i++) { const w = NH.makeItem('w_fire'); if (w.buc > 0) { wb += w.charges; nb++; } else if (w.buc < 0) { wc += w.charges; nc++; } else { wu += w.charges; nu++; } }
    return { charged, kills, N, bad: bad.slice(0, 5), nbad: bad.length, wand: { blessed: +(wb / nb).toFixed(1), uncursed: +(wu / nu).toFixed(1), cursed: +(wc / nc).toFixed(1) } };
  });
  console.log(JSON.stringify(r));
  console.log(r.charged >= r.N * 0.8 ? 'ok   pets run at nearby monsters (' + r.charged + '/' + r.N + ', killed ' + r.kills + ')' : 'FAIL charge ' + r.charged);
  console.log(r.nbad === 0 ? 'ok   blessed gear always +, cursed always -, uncursed +0' : 'FAIL buc ench ' + JSON.stringify(r.bad));
  console.log(r.wand.blessed > r.wand.uncursed && r.wand.uncursed > r.wand.cursed ? 'ok   wand charges: blessed ' + r.wand.blessed + ', uncursed ' + r.wand.uncursed + ', cursed ' + r.wand.cursed : 'FAIL wand');
};
