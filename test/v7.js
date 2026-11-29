module.exports = async (page, ROOT) => {
  const out = await page.evaluate(async () => {
    const log = [], errs = [];
    NH.mini.attack = async () => 'good';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => false), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true; NH.ui.askText = async () => 'Rex'; NH.sleepMs = async () => {};
    const act = async (fn) => { try { await NH.act(fn); } catch (e) { errs.push(e.message + ' ' + e.stack.split('\n')[1]); } };
    // training: drop + immediate treat
    NH.newGame('warrior', 'T'); NH.lvl().monsters = [];
    const p = NH.G.player, L = NH.lvl();
    const s = NH.freeAdjacent(p.x, p.y); const dog = NH.makeMonster('littledog', s.x, s.y); L.monsters.push(dog);
    await NH.tame(dog, 'tamed');
    log.push(`start tame=${dog.tame} apport=${dog.apport}`);
    for (let round = 0; round < 6; round++) {
      dog.stolen = [NH.makeItem('dagger')];
      let t = 0; while (dog.stolen.length && t < 40) { await act(async () => true); t++; p.hp = p.maxHp; }
      const treat = NH.addToInv(NH.makeItem('tripe'));
      NH.ui.chooseItem = async (pr, f) => (f(treat) ? treat : null);
      NH.ui.chooseDir = async () => [Math.sign(dog.x - p.x), Math.sign(dog.y - p.y), 0];
      if (Math.abs(dog.x - p.x) <= 1 && Math.abs(dog.y - p.y) <= 1) await act(NH.doThrow); else NH.petEats(dog, treat);
      log.push(`round ${round}: dropped after ${t} turns, apport=${dog.apport} tame=${dog.tame}`);
    }
    // abuse
    NH.ui.chooseDir = async () => [Math.sign(dog.x - p.x), Math.sign(dog.y - p.y), 0];
    dog.hp = dog.maxHp = 500;
    for (let i = 0; i < 12 && dog.pet; i++) { if (Math.abs(dog.x - p.x) > 1 || Math.abs(dog.y - p.y) > 1) { const a = NH.freeAdjacent(p.x, p.y); dog.x = a.x; dog.y = a.y; } await act(NH.doKick); }
    log.push(`after kicks pet=${dog.pet} tame=${dog.tame} peaceful=${!!dog.peaceful}`);
    // starvation
    NH.newGame('warrior', 'T'); NH.lvl().monsters = [];
    const d2 = NH.makeMonster('dog', NH.freeAdjacent(NH.G.player.x, NH.G.player.y).x, NH.freeAdjacent(NH.G.player.x, NH.G.player.y).y); d2.pet = true; NH.lvl().monsters.push(d2); NH.petInit(d2); d2.fedUntil = NH.G.turn - 490;
    for (let i = 0; i < 270 && d2.hp > 0; i++) { NH.G.player.hp = 99; NH.G.player.nutrition = 900; NH.lvl().items = NH.lvl().items.filter(x => x.key !== 'corpse'); await act(async () => true); }
    log.push('starve: hp=' + d2.hp + ' msgs ' + NH.G.messages.filter(m => /worried|starves/.test(m.text)).map(m => m.text).join(' | '));
    // mimics in shops
    let shopMimics = 0, outMimics = 0, shops = 0;
    for (let g = 0; g < 4; g++) { NH.newGame('warrior', 'T'); for (let d = 2; d <= 12; d++) { NH.enterLevel(d, 'down'); const Lv = NH.lvl(); shops += Lv.rooms.filter(r => r.shop).length; for (const m of Lv.monsters.filter(m => m.disguised)) { if (NH.roomAt(Lv, m.x, m.y)?.shop) shopMimics++; else outMimics++; } } }
    log.push(`shops ${shops}, mimics in shops ${shopMimics}, outside ${outMimics}`);
    // find a shop mimic and bump it
    let found = null;
    for (let d = 2; d <= 14 && !found; d++) { NH.newGame('warrior', 'T'); NH.G.player.hp = NH.G.player.maxHp = 500; NH.enterLevel(d, 'down'); found = NH.lvl().monsters.find(m => m.disguised && m.disguiseAs); }
    if (found) {
      log.push('mimic looks like: ' + NH.monName(found, false));
      const a = NH.freeAdjacent(found.x, found.y); NH.G.player.x = a.x; NH.G.player.y = a.y; NH.refresh();
      window.__shot = true;
      await act(() => NH.doMove(found.x - a.x, found.y - a.y));
      log.push(NH.G.messages.slice(-1)[0].text);
    }
    // cube carries an item out of shop
    NH.newGame('warrior', 'T'); let shop = null;
    for (let d = 2; d <= 14 && !shop; d++) { NH.enterLevel(d, 'down'); shop = NH.lvl().rooms.find(r => r.shop); }
    if (shop) {
      const Lv = NH.lvl(); const it = Lv.items.find(i => i.forSale); const cube = NH.makeMonster('jellycube', it.x, it.y); cube.sleep = 999; Lv.monsters = Lv.monsters.filter(m => !(m.x === it.x && m.y === it.y)); Lv.monsters.push(cube);
      await act(async () => true);
      const s2 = NH.randomFloor(Lv, (x, y) => NH.roomAt(Lv, x, y)?.shop || NH.monAt(x, y)); cube.x = s2.x; cube.y = s2.y;
      NH.killMonster(cube, true);
      const got = NH.itemsAt(s2.x, s2.y).find(i => i.id === it.id);
      log.push('cube carried out: ' + (got ? NH.itemName(got) : 'missing'));
    }
    return { log, errs };
  });
  console.log(out.log.join('\n')); console.log('ERRS', JSON.stringify(out.errs));
};
