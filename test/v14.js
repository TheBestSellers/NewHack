// 0.6.2: pillars give cover from beam (sweep) attacks. 0.6.11: pillars stay put; ray corners glow first
module.exports = async (page, ROOT) => {
  const geo = await page.evaluate(async () => {
    NH.newGame('warrior', 'T');
    const pr = NH.mini.defend({ attacks: [{ pattern: 'sweep', lvl: 1, spd: 12, avg: 6, label: 'ray', color: 0xff60ff }] });
    await new Promise(r => setTimeout(r, 100));
    const d = NH.mini._dbg, b = d.box, now = performance.now(), pl = d.pillars[0];
    pl.x = b.x + b.w / 2; pl.y = b.y + b.h / 2; pl.r = 20;   // in the middle
    d.pillars.slice(1).forEach(o => (o.gone = true));   // take the others away
    const before = { x: d.pillars[1].x, y: d.pillars[1].y };
    const ox = b.x, oy = b.y, dx = pl.x - ox, dy = pl.y - oy, l = Math.hypot(dx, dy);
    const behind = [pl.x + dx / l * 30, pl.y + dy / l * 30], front = [pl.x - dx / l * 40, pl.y - dy / l * 40];
    const res = {
      behindBlocked: d.blockedLine(ox, oy, behind[0], behind[1], now),
      frontBlocked: d.blockedLine(ox, oy, front[0], front[1], now),
      beamStopsAt: Math.round(d.beamReach(ox, oy, dx / l, dy / l, now)), pillarDist: Math.round(l),
    };
    pl.gone = true;
    res.goneBlocks = d.blockedLine(ox, oy, behind[0], behind[1], now);
    await new Promise(r => setTimeout(r, 1500));
    res.pillarsStill = d.pillars[1].x === before.x && d.pillars[1].y === before.y;
    // the first ray waits in its corner (glowing) before it fires
    const bm = d.beams[0]; res.warnMs = bm ? Math.round(bm.born - bm.warnAt) : null;
    await pr; return res;
  });
  console.log('geometry:', JSON.stringify(geo));
  console.log(geo.behindBlocked && !geo.frontBlocked && !geo.goneBlocks ? 'ok   pillar blocks the beam only from behind' : 'FAIL geometry');
  console.log(geo.pillarsStill ? 'ok   pillars stay put' : 'FAIL pillars moved');
  console.log(geo.warnMs === 1000 ? 'ok   ray corner glows for 1 second before firing' : 'FAIL warn ' + geo.warnMs);
  const run = (hide) => page.evaluate(async (hide) => {
    NH.newGame('warrior', 'T');
    const pr = NH.mini.defend({ attacks: [{ pattern: 'sweep', lvl: 5, spd: 12, avg: 6, label: 'ray', color: 0xff60ff }] });
    let shot = false;
    const loop = () => {
      const d = NH.mini._dbg, sp = NH.mini._spark; if (!d || !NH.mini.active) return;
      const now = performance.now();
      const bm = d.beams.find(b => now - b.born < b.dur) || d.beams[d.beams.length - 1];
      if (hide && bm) {
        // stand right behind the pillar farthest from the beam's corner, on its far side
        const pl = [...d.pillars].sort((a, b) => Math.hypot(b.x - bm.ox, b.y - bm.oy) - Math.hypot(a.x - bm.ox, a.y - bm.oy))[0];
        const dx = pl.x - bm.ox, dy = pl.y - bm.oy, l = Math.hypot(dx, dy);
        sp.x = pl.x + dx / l * (pl.r + 6); sp.y = pl.y + dy / l * (pl.r + 6);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    setTimeout(() => { window.__pillarShot = true; }, 900);
    const r = await pr;
    return { pillars: NH.mini._dbg.pillars.length, hits: r.hitLog.map(h => h.length) };
  }, hide);
  const p1 = run(false);
  await page.waitForTimeout(900); await page.screenshot({ path: `${ROOT}/test/shots/v14-pillars.png` });
  console.log('standing still in the open:', JSON.stringify(await p1));
  console.log('hiding behind pillars:', JSON.stringify(await run(true)));
  let open = 0, hid = 0;
  for (let i = 0; i < 8; i++) { open += (await run(false)).hits.reduce((a, b) => a + b, 0); hid += (await run(true)).hits.reduce((a, b) => a + b, 0); }
  console.log(`8 more rounds each (1 beam per round): open ${open} hits, hiding ${hid} hits`);
};
