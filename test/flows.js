module.exports = async (page, ROOT) => {
  const out = await page.evaluate(async () => {
    const R = []; const STEP = (s) => { R.push(s); console.log('STEP ' + s); };
    NH.mini.attack = async () => 'perfect';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => true), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true;
    NH.sleepMs = async () => {};
    const p = NH.G.player, L = () => NH.lvl();
    L().monsters = L().monsters.filter(m => m.pet);
    { const s0 = NH.randomFloor(L(), (x, y) => NH.featureAt(L(), x, y) || NH.monAt(x, y) || !NH.freeAdjacent(x, y)); p.x = s0.x; p.y = s0.y; }
    const last = (n = 3) => NH.G.messages.slice(-n).map(m => m.text).join(' / ');
    // 1. cockatrice corpse with gloves
    const gl = NH.addToInv(NH.makeItem('gloves', { buc: 0 })); p.worn.hands = gl.id;
    const cc = NH.addToInv(NH.makeItem('corpse', { corpseOf: 'cockatrice' }));
    NH.ui.preselect = cc; await NH.act(NH.doWield);
    const s = NH.freeAdjacent(p.x, p.y); const gob = NH.makeMonster('goblin', s.x, s.y); L().monsters.push(gob);
    await NH.act(() => NH.doMove(s.x - p.x, s.y - p.y));
    STEP('1 corpse: ' + last(2) + ' statue=' + !!L().items.find(i => i.key === 'statue'));
    // 2. altar drop
    const alt = { type: 'altar', x: p.x, y: p.y }; L().features.push(alt);
    const pot = NH.addToInv(NH.makeItem('p_heal', { buc: -1 }));
    NH.ui.preselect = pot; await NH.act(NH.doDrop);
    STEP('2 altar: ' + last(1));
    L().features = L().features.filter(f => f !== alt);
    // 3. Excalibur
    p.wield = null; p.lvl = 6; const ls = NH.addToInv(NH.makeItem('longsword'));
    const ft = { type: 'fountain', x: p.x, y: p.y }; L().features.push(ft);
    let tries = 0; const oldChance = NH.chance; NH.chance = (x) => x === 17 ? true : oldChance(x);
    NH.ui.preselect = ls; await NH.act(NH.doDip);
    NH.chance = oldChance;
    STEP('3 excalibur: ' + ls.artifact + ' / ' + last(2));
    // 4. wish
    NH.ui.askText = async () => '2 blessed scrolls of enchant armor';
    await NH.doWish(); STEP('4 wish: ' + last(1));
    // 5. sink kick
    const sk = { type: 'sink', x: p.x + 1, y: p.y, kicks: 0, ring: true, ooze: true }; L().features.push(sk);
    NH.ui.chooseDir = async () => [1, 0, 0];
    for (let i = 0; i < 6; i++) { if (NH.monAt(p.x + 1, p.y)) break; await NH.act(NH.doKick); }
    STEP('5 sink: ' + last(4));
    // 6. ward
    L().monsters = L().monsters.filter(m => m.pet);
    NH.ui.chooseItem = async (pr, f, extras) => extras && extras.length ? extras[0].value : null;
    NH.ui.askText = async () => 'VAEL';
    await NH.act(NH.doEngrave);
    const s2 = NH.freeAdjacent(p.x, p.y); const j = NH.makeMonster('jackal', s2.x, s2.y); j.aware = true; L().monsters.push(j);
    const hp0 = p.hp; await NH.act(async () => true); await NH.act(async () => true);
    STEP('6 ward: hp ' + hp0 + '->' + p.hp + ' / ' + last(2));
    // 7. pray when low
    p.hp = 2; p.prayerTimeout = 0; await NH.act(NH.doPray); STEP('7 pray: hp=' + p.hp + ' / ' + last(1));
    // 8. floating eye
    L().monsters = L().monsters.filter(m => m.pet); L().engravings = [];
    p.wield = ls.id;
    const s3 = NH.freeAdjacent(p.x, p.y); const fe = NH.makeMonster('floateye', s3.x, s3.y); fe.hp = 999; L().monsters.push(fe);
    const t0 = NH.G.turn; await NH.act(() => NH.doMove(s3.x - p.x, s3.y - p.y)); STEP('8 eye: turns passed ' + (NH.G.turn - t0) + ' over=' + !!NH.G.over);
    // 9. amulet
    if (!NH.G.over) { L().items.push(Object.assign(NH.makeItem('amulet'), { x: p.x, y: p.y })); NH.ui.chooseFrom = async (pr, o) => o[0].value; await NH.act(NH.doPickup); STEP('9 win: ' + JSON.stringify(NH.G.over)); }
    return R;
  });
  console.log(out.join('\n'));
  await page.waitForTimeout(800);
  await page.screenshot({ path: ROOT + '/test/end.png' });
};
