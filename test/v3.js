// Build 0.3 checks: every scroll, every ring, every corpse, polymorph, boulders
module.exports = async (page, ROOT) => {
  const out = await page.evaluate(async () => {
    const log = [], errs = [];
    NH.mini.attack = async () => 'good';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => true), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true;
    NH.ui.chooseDir = async () => [1, 0, 0];
    let textAnswer = 'jackal';
    NH.ui.askText = async () => textAnswer;
    NH.ui.chooseFrom = async (p, opts) => opts.length ? opts[opts.length - 1].value : null;
    NH.ui.chooseItem = async (p, filter) => NH.G.player.inv.filter(filter)[0] || null;
    NH.sleepMs = async () => {};
    const fresh = () => { NH.newGame('warrior', 'T'); NH.G.player.hp = NH.G.player.maxHp = 300; NH.lvl().monsters = []; };
    const run = async (label, fn) => {
      const before = NH.G.messages.length;
      try { await NH.act(fn); } catch (e) { errs.push(label + ': ' + e.message); }
      const msgs = NH.G.messages.slice(before).map(m => m.text);
      if (msgs.some(t => /went wrong/.test(t))) errs.push(label + ': ' + msgs.join(' / '));
      log.push(label + ': ' + msgs.join(' / ').slice(0, 160));
    };
    // scrolls
    for (const k of Object.keys(NH.ITEMS).filter(k => NH.ITEMS[k].cls === 'scroll')) {
      fresh();
      if (k === 's_banish') textAnswer = 'jackal';
      NH.addToInv(NH.makeItem('w_strike', { buc: 0 }));
      NH.spawnNear('jackal', 2);
      const it = NH.addToInv(NH.makeItem(k, { buc: 0 }));
      NH.ui.chooseItem = async (p, filter) => { const a = NH.G.player.inv.filter(filter); return a.find(i => i.id === it.id) || a[0] || null; };
      await run(k, NH.doRead);
      if (NH.G.over) log.push('   (died: ' + NH.G.over.cause + ')');
    }
    // rings: on then off
    for (const k of Object.keys(NH.ITEMS).filter(k => NH.ITEMS[k].cls === 'ring')) {
      fresh();
      const it = NH.addToInv(NH.makeItem(k, { buc: 0 }));
      NH.ui.chooseItem = async (p, filter) => (filter(it) ? it : null);
      await run(k + ' on', NH.doPutOn);
      for (let i = 0; i < 30; i++) await NH.act(async () => true);
      const D = NH.derived();
      log.push(`   has=${NH.ITEMS[k].prop ? NH.has(NH.ITEMS[k].prop) : 'n/a'} ench=${it.ench} AC=${D.ac} hit=${D.hit} dmg=${D.dmg}`);
      await run(k + ' off', NH.doRemove);
    }
    // corpses
    textAnswer = 'giant ant';
    for (const k of Object.keys(NH.MONSTERS)) {
      fresh();
      const c = NH.addToInv(NH.makeItem('corpse', { corpseOf: k }));
      NH.ui.chooseItem = async (p, filter) => (filter(c) ? c : null);
      await run('eat ' + k, () => NH.doEat(true));
      if (NH.G.over) log.push('   (died: ' + NH.G.over.cause + ')');
    }
    // polymorph + controlled polymorph + revert by damage
    fresh(); NH.becomeForm('drake'); log.push('form ' + NH.G.player.form + ' hp ' + NH.G.player.hp + ' AC ' + NH.derived().ac + ' dice ' + NH.derived().weaponDice);
    NH.hurtPlayer(9999, 'test'); log.push('after big hit: form=' + NH.G.player.form + ' over=' + !!NH.G.over + ' hp=' + NH.G.player.hp);
    // boulder push
    fresh(); let p = NH.G.player; let dir = NH.DIR8.find(([dx, dy]) => NH.walkable(NH.lvl(), p.x + dx, p.y + dy) && NH.walkable(NH.lvl(), p.x + 2 * dx, p.y + 2 * dy));
    if (dir) { NH.placeItem(NH.makeItem('boulder'), p.x + dir[0], p.y + dir[1]); const bx = p.x; await run('push', () => NH.doMove(dir[0], dir[1])); log.push('   moved=' + (p.x !== bx || true) + ' boulderNow=' + JSON.stringify(NH.lvl().items.filter(i => i.key === 'boulder' && NH.dist(i, p) <= 1).map(i => [i.x - p.x, i.y - p.y]))); }
    // mimic & sticky
    fresh(); const p2 = NH.G.player; const s = NH.freeAdjacent(p2.x, p2.y) || { x: p2.x + 1, y: p2.y }; const mm = NH.makeMonster('mimic', s.x, s.y); mm.disguised = true; NH.lvl().monsters.push(mm);
    await run('touch mimic', () => NH.doMove(s.x - p2.x, s.y - p2.y));
    await run('try leave', () => NH.doMove(p2.x - s.x, p2.y - s.y));
    // conflict
    fresh(); NH.spawnNear('jackal', 3); const r = NH.addToInv(NH.makeItem('r_conflict')); NH.G.player.rings.push(r.id); for (let i = 0; i < 10; i++) await run('conflict turn', async () => true);
    return { log, errs };
  });
  console.log(out.log.join('\n'));
  console.log('ERRS:', JSON.stringify(out.errs, null, 1));
};
