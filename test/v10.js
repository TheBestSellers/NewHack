module.exports = async (page, ROOT) => {
  // numpad dodging in the real minigame
  await page.evaluate(() => { NH.lvl().monsters = []; NH.spawnNear('jackal', 1); const m = NH.lvl().monsters[0]; window.__d = NH.mini.defend({ attacks: [{ mon: m, atk: NH.MONSTERS.jackal.atk[0] }, { mon: m, atk: NH.MONSTERS.jackal.atk[0] }, { mon: m, atk: NH.MONSTERS.jackal.atk[0] }] }); });
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => ({ ...NH.mini._spark }));
  await page.keyboard.down('Numpad7'); await page.waitForTimeout(350); await page.keyboard.up('Numpad7');
  const mid = await page.evaluate(() => ({ ...NH.mini._spark }));
  await page.keyboard.down('Numpad3'); await page.waitForTimeout(350); await page.keyboard.up('Numpad3');
  const after = await page.evaluate(() => ({ ...NH.mini._spark }));
  console.log('numpad 7 moved', Math.round(mid.x - before.x), Math.round(mid.y - before.y), ' numpad 3 moved', Math.round(after.x - mid.x), Math.round(after.y - mid.y));
  await page.evaluate(() => window.__d);
  const out = await page.evaluate(async () => {
    const log = [], errs = [];
    NH.mini.attack = async () => 'good';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => false), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true; NH.sleepMs = async () => {};
    const act = async (label, fn) => { const n = NH.G.messages.length; try { await NH.act(fn); } catch (e) { errs.push(label + ' ' + e.message + e.stack.split('\n')[1]); } log.push(label + ': ' + NH.G.messages.slice(n).map(m => m.text).join(' / ').slice(0, 200)); };
    // containers per level
    let chests = 0; NH.newGame('rogue', 'T'); for (let d = 1; d <= 10; d++) { NH.enterLevel(d, 'down'); chests += NH.lvl().items.filter(i => NH.ITEMS[i.key].cls === 'container').length; }
    log.push('containers on 10 floors: ' + chests);
    // locked chest + lock pick (rogue)
    NH.newGame('rogue', 'T'); NH.lvl().monsters = []; const p = NH.G.player;
    let c = NH.makeContainer('chest', 3); c.locked = true; c.trapped = false; NH.placeItem(c, p.x, p.y);
    NH.ui.chooseFrom = async (t, opts) => opts[0].value;
    NH.ui.showContainer = async (box) => { log.push('  contents: ' + box.contents.map(i => NH.itemName(i)).join(', ')); for (const it of box.contents.slice()) await NH.takeOut(box, it); };
    for (let i = 0; i < 6 && c.locked; i++) await act('lockpick', NH.doOpen);
    await act('open', NH.doOpen);
    log.push('name now: ' + NH.itemName(c));
    // force with weapon (warrior), kick, trap
    NH.newGame('warrior', 'T'); NH.lvl().monsters = [];
    c = NH.makeContainer('largebox', 3); c.locked = true; c.trapped = false; NH.placeItem(c, NH.G.player.x, NH.G.player.y);
    NH.ui.chooseFrom = async (t, opts) => opts.find(o => o.value === 'force')?.value ?? null;
    for (let i = 0; i < 8 && c.locked; i++) await act('force', NH.doOpen);
    const k = NH.makeContainer('chest', 3); k.locked = true; const s = NH.freeAdjacent(NH.G.player.x, NH.G.player.y); NH.placeItem(k, s.x, s.y);
    NH.ui.chooseDir = async () => [s.x - NH.G.player.x, s.y - NH.G.player.y, 0];
    for (let i = 0; i < 6 && k.locked; i++) await act('kick', NH.doKick);
    NH.newGame('warrior', 'T'); NH.lvl().monsters = []; NH.G.player.hp = NH.G.player.maxHp = 200;
    for (let t = 0; t < 3; t++) { const tc = NH.makeContainer('chest', 5); tc.locked = false; tc.trapped = true; NH.lvl().items = NH.lvl().items.filter(i => NH.ITEMS[i.key].cls !== 'container'); NH.placeItem(tc, NH.G.player.x, NH.G.player.y); await act('trap', NH.doOpen); }
    // encumbrance
    NH.newGame('wizard', 'T'); NH.lvl().monsters = [];
    log.push(`wizard weight ${NH.invWeight()}/${NH.capacity()} burden ${NH.BURDEN[NH.burden()]}`);
    for (let i = 0; i < 6; i++) { NH.placeItem(NH.makeItem('platemail'), NH.G.player.x, NH.G.player.y); }
    NH.ui.chooseFrom = async (t, opts) => opts[0].value;
    await act('pick up plate', NH.doPickup);
    log.push(`now ${NH.invWeight()}/${NH.capacity()} ${NH.BURDEN[NH.burden()]} dodge ${NH.derived().dodge.toFixed(2)} slow x${NH.burdenSlow()}`);
    const x0 = NH.G.player.x; await act('move', () => NH.doMove(1, 0)); 
    return { log, errs };
  });
  console.log(out.log.join('\n')); console.log('ERRS', JSON.stringify(out.errs));
};
