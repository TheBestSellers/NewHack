// Kills 200 dwarves and 200 wood elves and counts what they drop.
// Run: python3 build.py && node test/run.js test/loot.js
module.exports = async (page) => {
  const r = await page.evaluate(() => {
    const out = {};
    for (const key of ['dwarf', 'woodelf', 'unicorn']) {
      const tally = {};
      for (let i = 0; i < 200; i++) {
        const L = NH.lvl(); L.items = [];
        const m = NH.makeMonster(key, NH.G.player.x, NH.G.player.y); L.monsters.push(m);
        NH.dropLoot(m);
        for (const it of L.items) tally[it.key === 'gold' ? 'gold' : NH.ITEMS[it.key].cls === 'potion' ? 'a potion' : it.key] = (tally[it.key === 'gold' ? 'gold' : NH.ITEMS[it.key].cls === 'potion' ? 'a potion' : it.key] || 0) + 1;
        L.monsters = L.monsters.filter(x => x !== m);
      }
      out[key] = tally;
    }
    return out;
  });
  console.log(JSON.stringify(r));
  const ok = r.dwarf.axe > 50 && r.dwarf['a potion'] > 25 && r.dwarf.gold > 70 && r.woodelf.dagger > 50 && r.woodelf.arrow > 30 && r.unicorn.unihorn === 200;
  console.log(ok ? 'ok   dwarves, elves and unicorns drop their loot' : 'FAIL loot');
};
