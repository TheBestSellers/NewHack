// The heavy dodge pattern throws twice as many boulders as before (6 at normal speed, was 3).
// (Headless browsers run too few frames to measure hits, so this counts boulders.)
// Run: python3 build.py && node test/run.js test/heavy.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    let total = 0, spawned = 0; const rounds = 8;
    for (let i = 0; i < rounds; i++) {
      NH.newGame('warrior', 'T'); NH.mini._spawned = 0;
      const res = await NH.mini.defend({ attacks: [{ pattern: 'heavy', lvl: 5, spd: 12, avg: 6, label: 'ogre smash', color: 0xc08040 }], hitbox: 8, speed: 1 });
      total += res.hitLog.reduce((a, h) => a + h.length, 0); spawned += NH.mini._spawned;
    }
    return { perRound: +(total / rounds).toFixed(2), boulders: +(spawned / rounds).toFixed(1) };
  });
  console.log(JSON.stringify(r));
  console.log(r.boulders >= 6 ? 'ok   heavy pattern throws ' + r.boulders + ' boulders a round at normal speed (was 3)' : 'FAIL only ' + r.boulders + ' boulders');
};
