// Per-floor rarity: "floors": [a, b, c, d, e] decides where a monster shows up.
// Run: python3 build.py && node test/run.js test/floors.js
module.exports = async (page) => {
  const r = await page.evaluate(() => {
    const count = (key, depth, n = 3000) => { let c = 0; for (let i = 0; i < n; i++) if (NH.randomMonsterKey(depth) === key) c++; return c; };
    const bat = NH.MONSTERS.giantbat || NH.MONSTERS.bat; const key = NH.MONSTERS.giantbat ? 'giantbat' : 'bat';
    const before = { f1: count(key, 2), f22: count(key, 22) };
    bat.floors = [6, 3, 1, 1, 1];
    const after = { f1: count(key, 2), f8: count(key, 8), f22: count(key, 22) };
    bat.floors = [0, 0, 0, 0, 0]; const never = count(key, 2) + count(key, 22);
    delete bat.floors;
    return { key, before, after, never };
  });
  console.log(JSON.stringify(r));
  console.log(r.before.f22 === 0 && r.after.f22 > 0 ? 'ok   with floors set, the ' + r.key + ' appears on floor 22 (it never did before)' : 'FAIL deep');
  console.log(r.after.f1 > r.after.f8 && r.after.f8 > r.after.f22 ? 'ok   and it is most common near the top' : 'FAIL order');
  console.log(r.never === 0 ? 'ok   all zeros means it never appears' : 'FAIL zeros');
};
