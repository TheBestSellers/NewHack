// 0.5.5: shy monsters never start fights; bow reticle crosses the gold center often
module.exports = async (page, ROOT) => {
  const out = await page.evaluate(async () => {
    const log = [];
    NH.mini.defend = async ({ attacks }) => { log.push('ATTACKED by ' + attacks.length); return { hits: attacks.map(() => true), blocked: attacks.map(() => false) }; };
    NH.sleepMs = async () => {};
    let attacks = 0, fled = 0;
    for (let trial = 0; trial < 20; trial++) {
      NH.newGame('warrior', 'T'); NH.lvl().monsters = [];
      NH.spawnNear('petank', 1); const m = NH.lvl().monsters[0]; m.sleep = 0; m.aware = true; m.vanishAt = null;
      const p = NH.G.player, hp0 = p.hp, d0 = NH.dist(m, p);
      for (let i = 0; i < 15; i++) { NH.MONSTERS.petank.vanishAfter = 0; await NH.endTurn(); }
      if (p.hp < hp0) attacks++;
      if (NH.dist(m, p) > d0) fled++;
    }
    log.push(`petank 20 trials: player hurt ${attacks} times, petank moved away ${fled} times`);
    return log.filter((l, i, a) => a.indexOf(l) === i);
  });
  console.log(out.join('\n'));
  // reticle: sample the path for weapon power 0 and 1 and count passes through the perfect zone
  const cross = await page.evaluate(() => {
    const res = [];
    for (const [d, rx] of [[0, 1], [1, 1], [1, 0.8]]) {
      const lerp = (a, b, t) => a + (b - a) * t, A = 70, omega = lerp(2.0, 5.2, d) / rx, rb = lerp(28, 9, d) * rx;
      let worst = 99;
      for (let k = 0; k < 200; k++) { const phase = Math.random() * 6; let n = 0, inz = false;
        for (let t = 0; t < 5600; t += 2) { const s = t / 1000, r = A * Math.sin(omega * s + phase), th = phase + 0.35 * s; const x = r * Math.cos(th), y = r * 0.7 * Math.sin(th); const z = Math.hypot(x, y) < rb * 0.45; if (z && !inz) n++; inz = z; }
        worst = Math.min(worst, n); }
      res.push(`power ${d} prowess ${rx}: fewest center passes ${worst}`);
    }
    return res;
  });
  console.log(cross.join('\n'));
};
