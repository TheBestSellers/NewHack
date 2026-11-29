// Build 0.4 checks: every tier, every boss, every monster, sheet, inspect, save/load
module.exports = async (page, ROOT) => {
  const shot = (n) => page.screenshot({ path: `${ROOT}/test/shots/v4-${n}.png` });
  const setup = () => page.evaluate(() => {
    NH.mini.attack = async () => 'good';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => false), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true; NH.sleepMs = async () => {};
    window.ERRS = [];
  });
  await setup();
  // tiers and bosses
  for (const d of [1, 6, 11, 16, 21, 5, 10, 15, 20, 25]) {
    const r = await page.evaluate(async (d) => {
      const G = NH.G; G.player.hp = G.player.maxHp = 999;
      try { NH.enterLevel(d, 'down'); NH.refresh(); } catch (e) { return 'ERR ' + e.message + e.stack; }
      const L = NH.lvl(), b = L.boss && L.monsters.find(m => m.id === L.boss);
      if (b) { b.x = G.player.x + 1; b.y = G.player.y; if (NH.lvl().tiles[NH.idx(b.x, b.y)] === undefined) {} NH.bossIntro(b); NH.refresh(); }
      return { d, tier: NH.TIERS[NH.tierOf(d)].name, boss: b && NH.MONSTERS[b.key].name, sealed: L.sealed, mons: L.monsters.length };
    }, d);
    console.log('LEVEL', JSON.stringify(r));
    await page.waitForTimeout(700); await shot('d' + d);
    if (r.boss) {
      const k = await page.evaluate(async () => {
        const L = NH.lvl(), b = L.monsters.find(m => m.id === L.boss);
        const before = NH.itemsAt(b.x, b.y).length;
        try { NH.killMonster(b, true); } catch (e) { return 'ERR ' + e.message; }
        return { sealed: L.sealed, beaten: NH.G.bossesBeaten, loot: NH.G.messages.slice(-3).map(m => m.text).join(' / ') };
      });
      console.log('  KILL', JSON.stringify(k));
    }
  }
  // every monster: spawn, render, one turn
  const mons = await page.evaluate(async () => {
    const errs = [];
    NH.enterLevel(12, 'down'); NH.G.player.hp = NH.G.player.maxHp = 9999;
    const keys = Object.keys(NH.MONSTERS);
    for (let i = 0; i < keys.length; i += 6) {
      NH.lvl().monsters = NH.lvl().monsters.filter(m => m.peaceful);
      for (const k of keys.slice(i, i + 6)) { try { NH.spawnNear(k, 1); } catch (e) { errs.push(k + ' spawn ' + e.message); } }
      try { NH.refresh(); for (let t = 0; t < 3; t++) await NH.act(async () => true); NH.G.player.hp = 9999; if (NH.G.over) { errs.push('died ' + NH.G.over.cause); NH.G.over = null; } } catch (e) { errs.push(keys.slice(i, i + 6).join(',') + ' ' + e.message); }
    }
    return { n: keys.length, errs };
  });
  console.log('MONSTERS', JSON.stringify(mons));
  // gallery screenshot of new monsters
  await page.evaluate(() => { NH.G.over = null; NH.lvl().monsters = []; for (const k of ['spider', 'centaur', 'golem', 'vortex', 'jelly', 'troll', 'mammoth', 'medusa'].filter(k => NH.MONSTERS[k])) NH.spawnNear(k, 1); Object.keys(NH.MONSTERS).filter(k => /spider|centaur|golem|vortex|worm|jelly|naga|dragon|lich|mummy/.test(k)).slice(0, 8).forEach(k => NH.spawnNear(k, 1)); NH.lvl().monsters.forEach(m => { m.sleep = true; }); NH.refresh(); });
  await page.waitForTimeout(800); await shot('monsters');
  // character sheet and inspect
  const ui = await page.evaluate(async () => {
    const errs = [];
    try { NH.ui.showSheet(); } catch (e) { errs.push('sheet ' + e.message); }
    const sheetLen = document.getElementById('modal').innerText.length;
    return { errs, sheetLen };
  });
  console.log('SHEET', JSON.stringify(ui));
  await page.waitForTimeout(300); await shot('sheet');
  await page.keyboard.press('Escape');
  const insp = await page.evaluate(async () => {
    const errs = [];
    for (const k of Object.keys(NH.ITEMS)) {
      try { const it = NH.makeItem(k, k === 'corpse' ? { corpseOf: 'newt' } : {}); if (k === 'corpse') it.corpseOf = it.corpseOf || 'newt'; const rows = NH.describeItem(it); if (rows.some(r => r[1] === undefined || /undefined|NaN/.test(String(r[1])))) errs.push(k + ': ' + JSON.stringify(rows)); } catch (e) { errs.push(k + ' ' + e.message); }
    }
    const c = NH.makeItem('corpse'); c.corpseOf = 'floatingeye' in NH.MONSTERS ? 'floatingeye' : 'newt'; NH.addToInv(c);
    NH.ui.showItem(c);
    return errs;
  });
  console.log('INSPECT errs', JSON.stringify(insp.slice(0, 10)), insp.length);
  await page.waitForTimeout(300); await shot('inspect');
  await page.keyboard.press('Escape');
  // save and load
  const sv = await page.evaluate(async () => {
    const before = { depth: NH.G.depth, turn: NH.G.turn, name: NH.G.player.name };
    const ok = NH.saveSlot(2);
    const size = localStorage.getItem('newhack.slot.2').length;
    const code = NH.exportSave();
    NH.newGame('wizard', 'Other');
    const back = NH.importSave(code);
    NH.resumeGame(NH.readSlot(2).game);
    const after = { depth: NH.G.depth, turn: NH.G.turn, name: NH.G.player.name };
    return { ok, size, codeLen: code.length, importOk: !!back, before, after };
  });
  console.log('SAVE', JSON.stringify(sv));
  await page.evaluate(() => { NH.ui.showSaveMenu(); }); await page.waitForTimeout(300); await shot('savemenu'); await page.keyboard.press('Escape');
  await page.evaluate(() => NH.ui.showTitle()); await page.waitForTimeout(300); await page.evaluate(() => { document.getElementById('loadg').click(); }); await page.waitForTimeout(300); await shot('loadmenu');
};
