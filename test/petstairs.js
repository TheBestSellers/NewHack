// Pets follow you to the next floor from anywhere on the level.
// Run: python3 build.py && node test/run.js test/petstairs.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    const G = NH.G, p = G.player, L = NH.lvl();
    L.monsters = L.monsters.filter(m => !m.pet);
    const far = NH.randomFloor(L, (x, y) => NH.dist({ x, y }, p) < 10 || NH.monAt(x, y));
    const a = NH.makeMonster('littledog', far.x, far.y); a.pet = true; a.tame = 10; L.monsters.push(a);
    const near = NH.freeAdjacent(p.x, p.y); const b = NH.makeMonster('kitten' in NH.MONSTERS ? 'kitten' : 'littledog', near.x, near.y); b.pet = true; b.tame = 10; L.monsters.push(b);
    const dist = NH.dist(a, p);
    NH.enterLevel(G.depth + 1, 'down');
    const here = NH.lvl().monsters.filter(m => m.pet);
    const left = L.monsters.filter(m => m.pet).length;
    return { dist, arrived: here.length, left, nextTo: here.every(m => NH.dist(m, p) <= 1) };
  });
  console.log(JSON.stringify(r));
  console.log(r.arrived === 2 && r.left === 0 ? 'ok   both pets came downstairs (one was ' + r.dist + ' squares away)' : 'FAIL pets');
  console.log(r.nextTo ? 'ok   they arrive next to you' : 'FAIL placement');
};
