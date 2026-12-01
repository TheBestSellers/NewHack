// Pick-axes wear out; digging down costs 5-10 uses; wands of digging hold 10-20 charges.
// Run: python3 build.py && node test/run.js test/digging.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    NH.sleepMs = async () => {};
    const G = NH.G, p = G.player;
    const pickUses = [...Array(200)].map(() => NH.makeItem('pickaxe').uses);
    const wandCh = [...Array(200)].map(() => NH.makeItem('w_dig').charges);
    // dig walls until the pick breaks
    const pick = NH.addToInv(NH.makeItem('pickaxe', { uses: 12 }));
    let walls = 0;
    while (p.inv.includes(pick) && walls < 50) { if (NH.wearPick(pick, 1)) walls++; }
    // dig down: cost comes off the pick
    const pick2 = NH.addToInv(NH.makeItem('pickaxe', { uses: 20 })); const d0 = G.depth;
    NH.ui.chooseDir = async () => [0, 0, 1];
    await NH.applyMore(pick2); const downCost = 20 - pick2.uses, fell = G.depth === d0 + 1;
    // a nearly worn pick can't finish a hole
    const pick3 = NH.addToInv(NH.makeItem('pickaxe', { uses: 4 })); const d1 = G.depth;
    await NH.applyMore(pick3); const brokeShort = !p.inv.includes(pick3) && G.depth === d1;
    // wand: down costs 5-10 charges total
    const w = NH.addToInv(NH.makeItem('w_dig', { charges: 40 })); const d2 = G.depth;
    NH.ui.chooseItem = async () => w;
    await NH.doZap(); const wandDown = 40 - w.charges, wandFell = G.depth === d2 + 1;
    NH.ui.chooseDir = async () => [1, 0, 0]; await NH.doZap(); const wandSide = 40 - wandDown - w.charges;
    return { pickMin: Math.min(...pickUses), pickMax: Math.max(...pickUses), wandMin: Math.min(...wandCh), wandMax: Math.max(...wandCh), walls, downCost, fell, brokeShort, wandDown, wandFell, wandSide, log: G.messages.slice(-4).map(m => m.text) };
  });
  console.log(JSON.stringify(r));
  console.log(r.pickMin === 10 && r.pickMax === 20 ? 'ok   new picks have 10-20 uses' : 'FAIL pick uses');
  console.log(r.wandMin === 10 && r.wandMax === 20 ? 'ok   wands of digging have ' + r.wandMin + '-' + r.wandMax + ' charges' : 'FAIL wand charges');
  console.log(r.walls === 12 ? 'ok   a 12-use pick dug 12 walls then broke' : 'FAIL walls ' + r.walls);
  console.log(r.fell && r.downCost >= 5 && r.downCost <= 10 ? 'ok   digging down cost the pick ' + r.downCost + ' uses' : 'FAIL down');
  console.log(r.brokeShort ? 'ok   a 4-use pick broke before finishing a hole' : 'FAIL short');
  console.log(r.wandFell && r.wandDown >= 5 && r.wandDown <= 10 && r.wandSide === 1 ? 'ok   wand: hole cost ' + r.wandDown + ', tunnel cost 1' : 'FAIL wand');
};
