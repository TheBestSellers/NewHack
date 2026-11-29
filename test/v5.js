// Build 0.4b: dogs, eggs, tins, overeating, jelly cube, spellbooks
module.exports = async (page, ROOT) => {
  const out = await page.evaluate(async () => {
    const log = [], errs = [];
    NH.mini.attack = async () => 'good';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => false), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true; NH.ui.askText = async () => 'Rex';
    NH.ui.chooseDir = async () => [1, 0, 0];
    NH.ui.chooseFrom = async (p, opts) => opts.length ? opts[opts.length - 1].value : null;
    NH.sleepMs = async () => {};
    const fresh = () => { NH.newGame('wizard', 'T'); NH.G.player.hp = NH.G.player.maxHp = 300; NH.lvl().monsters = []; };
    const run = async (label, fn) => {
      const before = NH.G.messages.length;
      try { await NH.act(fn); } catch (e) { errs.push(label + ': ' + e.message + ' ' + e.stack.split('\n')[1]); }
      log.push(label + ': ' + NH.G.messages.slice(before).map(m => m.text).join(' / ').slice(0, 220));
    };
    const pickItem = (it) => { NH.ui.chooseItem = async (p, f) => (f(it) ? it : null); };
    // stray dog: tame with thrown food, then grow
    fresh();
    const p = NH.G.player;
    const s = NH.freeAdjacent(p.x, p.y); const dog = NH.makeMonster('littledog', s.x, s.y); dog.peaceful = dog.stray = true; NH.lvl().monsters.push(dog);
    NH.ui.chooseDir = async () => [s.x - p.x, s.y - p.y, 0];
    const ap = NH.addToInv(NH.makeItem('apple')); pickItem(ap);
    await run('throw apple', NH.doThrow);
    log.push('dog pet=' + dog.pet + ' named=' + dog.named);
    for (let i = 0; i < 6; i++) NH.petGrow(dog, { key: 'goblin' });
    log.push('dog now ' + dog.key + ' ' + NH.monName(dog));
    for (let i = 0; i < 20; i++) await NH.act(async () => true);
    // stray placement over levels
    fresh(); NH.G.strayPlaced = false; for (let d = 1; d <= 3; d++) { NH.enterLevel(d, 'down'); await NH.act(async () => true); }
    log.push('stray placed=' + NH.G.strayPlaced);
    // lay egg as red dragon, hatch
    fresh(); NH.becomeForm('reddragon'); NH.G.player.nutrition = 900;
    await run('lay egg', NH.doLayEgg);
    for (let i = 0; i < 130; i++) { await NH.act(async () => true); NH.G.player.hp = 300; }
    log.push('pets: ' + NH.lvl().monsters.filter(m => m.pet).map(m => m.key).join(','));
    // tins
    for (const tinOf of ['spinach', 'floatingeye' in NH.MONSTERS ? 'floatingeye' : 'newt', 'newt']) {
      fresh(); const t = NH.addToInv(NH.makeItem('tin', { tinOf })); pickItem(t);
      if (tinOf === 'newt') NH.addToInv(NH.makeItem('tinopener'));
      await run('eat tin ' + tinOf, () => NH.doEat(true));
    }
    // tinning kit
    fresh(); const kit = NH.addToInv(NH.makeItem('tinningkit')); NH.placeItem(NH.makeItem('corpse', { corpseOf: 'jackal' }), p.x, p.y);
    NH.placeItem(NH.makeItem('corpse', { corpseOf: 'jackal' }), NH.G.player.x, NH.G.player.y); pickItem(kit);
    await run('tinning kit', NH.doApply);
    log.push('inv: ' + NH.G.player.inv.map(i => NH.itemName(i)).join(', '));
    // eggs
    fresh(); const e = NH.addToInv(NH.makeItem('egg', { eggOf: 'cockatrice' })); pickItem(e); await run('eat cockatrice egg', () => NH.doEat(true)); log.push('stoning=' + NH.G.player.status.stoning);
    // overeating
    fresh(); NH.G.player.nutrition = 1900; const r = NH.addToInv(NH.makeItem('ration')); pickItem(r);
    let died = 0, lived = 0; for (let i = 0; i < 10; i++) { fresh(); NH.G.player.nutrition = 1900; const r2 = NH.addToInv(NH.makeItem('ration')); pickItem(r2); await NH.act(() => NH.doEat(true)); if (NH.G.over) died++; else lived++; }
    log.push(`overeat: died ${died} lived ${lived}`);
    // jelly cube
    fresh(); const c = NH.freeAdjacent(p.x, p.y); NH.G.player.x = NH.G.player.x; const cube = NH.makeMonster('jellycube', NH.G.player.x + 0, NH.G.player.y); 
    const cs = NH.freeAdjacent(NH.G.player.x, NH.G.player.y); cube.x = cs.x; cube.y = cs.y; cube.sleep = 999; NH.lvl().monsters.push(cube);
    NH.placeItem(NH.makeItem('dagger'), cs.x, cs.y);
    await run('cube turn', async () => true);
    log.push('cube holds ' + (cube.stolen || []).length);
    NH.killMonster(cube, true); log.push('after kill items at cube: ' + NH.itemsAt(cs.x, cs.y).map(i => i.key).join(','));
    // spellbooks
    for (const b of ['b_heal', 'b_shape', 'b_poly', 'b_tele', 'b_way']) {
      fresh(); NH.G.player.lvl = 12; NH.G.player.pw = NH.G.player.maxPw = 100; const bk = NH.addToInv(NH.makeItem(b, { buc: 1 })); pickItem(bk);
      await run('read ' + b, NH.doRead);
      NH.ui.chooseFrom = async (pr, opts) => opts[opts.length - 1].value;
      NH.ui.askText = async () => 'giant ant';
      await run('cast ' + b, NH.doCast);
      log.push('  has polyControl=' + NH.has('polyControl') + ' teleControl=' + NH.has('teleControl') + ' form=' + NH.G.player.form);
    }
    return { log, errs };
  });
  console.log(out.log.join('\n')); console.log('ERRS', JSON.stringify(out.errs));
};
