// Hunger warnings show up at each stage, even when hunger drops 2 at a time (regeneration).
// Run: python3 build.py && node test/run.js test/hunger.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    NH.newGame('warrior', 'T'); const p = NH.G.player; NH.lvl().monsters = [];
    p.intr = p.intr || {}; p.intr.regen = true;   // burn 2 a turn
    p.nutrition = 305; const seen = [];
    for (let i = 0; i < 180 && !NH.G.over; i++) { const n = NH.G.messages.length; await NH.act(async () => true); for (const m of NH.G.messages.slice(n)) if (/stomach|HUNGRY|WEAK|FAINTING/.test(m.text)) seen.push(p.nutrition + ': ' + m.text.split('.')[0]); }
    return seen;
  });
  console.log(JSON.stringify(r));
  console.log(r.length === 4 ? 'ok   four hunger warnings: rumbling, hungry, weak, fainting' : 'FAIL got ' + r.length);
};
