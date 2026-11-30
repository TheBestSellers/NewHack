// Tests the gold hoard and vanishing powers with the Petank.
// Run: python3 build.py && node test/run.js test/petank.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    NH.mini.attack = async () => 'perfect';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => false), blocked: attacks.map(() => false) });
    NH.sleepMs = async () => {};
    const p = NH.G.player, L = NH.lvl(); p.hp = p.maxHp = 500;
    L.monsters = [];
    const spot = () => NH.DIR8.map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).find(s => NH.walkable(L, s.x, s.y));
    // 1. kill one quickly: gold spills out
    let s = spot(); let m = NH.makeMonster('petank', s.x, s.y); m.hp = 1; L.monsters.push(m);
    const goldBefore = L.items.filter(i => i.key === 'gold').reduce((a, i) => a + i.qty, 0);
    await NH.act(() => NH.doMove(s.x - p.x, s.y - p.y));
    const gold = L.items.filter(i => i.key === 'gold' && i.x === s.x && i.y === s.y).reduce((a, i) => a + i.qty, 0);
    // 2. ignore one: it vanishes after 15 turns
    s = spot(); m = NH.makeMonster('petank', s.x, s.y); m.hp = 999; m.maxHp = 999; L.monsters.push(m);
    let turns = 0;
    while (L.monsters.includes(m) && turns < 40) { await NH.act(async () => true); turns++; }
    return { killedGold: gold - 0, vanished: !NH.lvl().monsters.includes(m), turns, log: NH.G.messages.slice(-6).map(x => x.text) };
  });
  console.log(JSON.stringify(r, null, 1));
  console.log(r.killedGold >= 225 && r.killedGold <= 375 ? 'ok   gold hoard dropped' : 'FAIL gold hoard');
  console.log(r.vanished && r.turns >= 14 && r.turns <= 17 ? 'ok   vanished after about 15 turns' : 'FAIL vanish');
};
