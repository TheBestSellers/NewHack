// A weaker, already-seen monster that could take half your HP gets the dodge game.
// Skipped dodges are one swing per attack (fast monsters already act more often).
// Run: python3 build.py && node test/run.js test/danger.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    NH.sleepMs = async () => {};
    const p = NH.G.player; NH.lvl().monsters = []; p.lvl = 10; NH.G.seenDefense.mtncentaur = true; NH.G.alwaysDodge = false;
    NH.spawnNear('mtncentaur', 1); const m = NH.lvl().monsters[0];
    const atks = NH.MONSTERS.mtncentaur.atk.map(atk => ({ mon: m, atk }));
    let games = 0; NH.mini.defend = async ({ attacks }) => { games++; return { hits: attacks.map(() => false), blocked: attacks.map(() => false) }; };
    p.hp = p.maxHp = 100; await NH.resolveMonsterAttacks(atks); const healthyGames = games;
    p.hp = 20; await NH.resolveMonsterAttacks(atks); const lowGames = games - healthyGames;
    // skipped dodges: count the damage from 200 rounds at full health
    p.hp = p.maxHp = 100000; let worst = 0;
    for (let i = 0; i < 200; i++) { const before = p.hp; await NH.resolveMonsterAttacks(atks); worst = Math.max(worst, before - p.hp); }
    return { healthyGames, lowGames, worst };
  });
  console.log(JSON.stringify(r));
  console.log(r.healthyGames === 0 ? 'ok   healthy: weaker seen centaur is auto-resolved' : 'FAIL healthy games ' + r.healthyGames);
  console.log(r.lowGames === 1 ? 'ok   at 20 HP the centaur (up to 12 damage) gets a dodge game' : 'FAIL low games ' + r.lowGames);
  console.log(r.worst <= 12 ? 'ok   skipped dodge did at most ' + r.worst + ' damage (1d6 + 1d6)' : 'FAIL worst ' + r.worst);
};
