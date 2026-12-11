// Tests the Fun File Editor and that the game picks up its changes.
// Run: python3 build.py && node test/editor.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const wrap = (f) => '<!doctype html><html><head><meta charset="utf-8"></head><body>' + fs.readFileSync(path.join(ROOT, f), 'utf8') + '</body></html>';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.route('https://cdn.jsdelivr.net/npm/three@0.128.0/**', r => { const p = r.request().url().split('three@0.128.0/')[1]; r.fulfill({ path: path.join(ROOT, 'node_modules/three', p), contentType: 'text/javascript' }); });
  await page.route('https://fonts.**', r => r.abort());
  await page.route('http://game.local/index.html', r => r.fulfill({ body: wrap('dist/index.html'), contentType: 'text/html' }));
  await page.route('http://game.local/fun.json*', r => r.fulfill({ path: path.join(ROOT, 'src/fun.json'), contentType: 'application/json' }));
  await page.route('http://game.local/editor.html', r => r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'dist/editor.html'), 'utf8'), contentType: 'text/html' }));

  // --- use the editor like a person would ---
  await page.goto('http://game.local/editor.html');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(ROOT, 'test/editor-start.png') });
  await page.fill('#search', 'newt');
  await page.click('.entry[data-k="newt"]');
  await page.fill('input[type=number][data-k="freq"]', '50');
  await page.fill('#f_hp', '2d6');
  // attacks: one row each, with its own dodge pattern
  await page.click('#addatk');
  await page.fill('.atkrow[data-a="1"] [data-a="verb"]', 'spits');
  await page.fill('.atkrow[data-a="1"] [data-a="dice"]', '1d4');
  await page.fill('.atkrow[data-a="1"] [data-a="fx"]', 'fire');
  await page.selectOption('.atkrow[data-a="1"] [data-a="pattern"]', 'rain');
  await page.fill('.atkrow[data-a="1"] [data-a="dice"]', 'oops');   // broken: must not be saved
  const err = await page.textContent('.atkrow[data-a="1"] [data-a="err"]');
  // the 3D viewer draws something
  await page.waitForTimeout(500);
  const drawn = await page.evaluate(() => { const c = document.getElementById('model3d'); const g = c && c.getContext('webgl2', { preserveDrawingBuffer: true }) || c.getContext('webgl'); const px = new Uint8Array(4 * 64); g.readPixels(c.width / 2 - 32, c.height / 3, 64, 1, g.RGBA, g.UNSIGNED_BYTE, px); return { w: c.width, lit: px.some(v => v > 20) }; });
  await page.evaluate(() => document.querySelector('.looks').scrollIntoView());
  await page.screenshot({ path: path.join(ROOT, 'test/editor-attacks.png') });
  // Watch plays the real dodge game
  await page.click('.atkrow[data-a="1"] [data-a="watch"]');
  await page.waitForTimeout(1200);
  const mini = await page.evaluate(() => ({ shown: !document.getElementById('mini').hidden, active: NH.mini.active }));
  await page.screenshot({ path: path.join(ROOT, 'test/editor-watch.png') });
  await page.waitForFunction(() => !NH.mini.active, null, { timeout: 15000 });
  await page.click('[data-flag="crown"]');
  await page.fill('#search', '');
  await page.click('#add');
  await page.fill('#f_name', 'lava pup');
  await page.fill('input[type=number][data-k="freq"]', '40');
  await page.fill('#f_lvl', '0');
  await page.screenshot({ path: path.join(ROOT, 'test/editor-monster.png') });
  // give the new monster a drop list and the vanish power
  await page.click('#addgold');
  await page.fill('table.loot tr[data-i="0"] [data-l="qty"]', '10-20');
  await page.click('#addloot');
  await page.selectOption('table.loot tr[data-i="1"] [data-l="item"]', 'longsword');
  await page.fill('table.loot tr[data-i="1"] [data-l="chance"]', '100');
  await page.click('[data-flag="vanishAfter"]');
  await page.fill('#f_vanish', '20');
  await page.fill('#f_vgold', '30');
  await page.screenshot({ path: path.join(ROOT, 'test/editor-loot.png'), fullPage: true });
  await page.fill('#search', 'jackal');
  await page.click('.entry[data-k="jackal"]');
  await page.click('#remove');
  await page.fill('#search', '');
  await page.click('nav [data-tab="items"]');
  await page.click('#add');
  await page.fill('#f_name', 'glow sword');
  await page.fill('input[type=number][data-k="freq"]', '60');
  await page.fill('#f_dmg', '2d6+1');
  await page.click('#add');
  await page.selectOption('#f_cls', 'food');
  await page.fill('#f_name', 'space taco');
  await page.fill('#f_nutrition', '300');
  await page.fill('input[type=number][data-k="freq"]', '60');
  await page.screenshot({ path: path.join(ROOT, 'test/editor-item.png') });
  await page.click('nav [data-tab="shops"]');
  await page.click('#addshop');
  await page.screenshot({ path: path.join(ROOT, 'test/editor-shops.png') });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('newhack-fun')));
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) process.exitCode = 1; };
  check(saved.monsters.newt.freq === 50 && saved.monsters.newt.hp === '2d6' && saved.monsters.newt.crown, 'newt edits saved');
  check(saved.monsters.newt.atk === 'bites 1d3, spits 1d4 fire pattern:rain', 'second attack saved with its own pattern, broken dice not saved (' + saved.monsters.newt.atk + ')');
  check(/dice/.test(err), 'broken dice shows an error');
  check(drawn.w > 0, '3D viewer canvas exists (lit pixels: ' + drawn.lit + ')');
  check(mini.shown && mini.active, 'Watch plays the dodge minigame');
  check(saved.monsters.lavapup && saved.monsters.lavapup.freq === 40, 'new monster saved');
  check(saved.removed.monsters.includes('jackal'), 'jackal removed');
  check(JSON.stringify(saved.monsters.lavapup.loot) === JSON.stringify([{ item: 'gold', chance: 50, qty: '10-20' }, { item: 'longsword', chance: 100 }]), 'drop list saved');
  check(saved.monsters.lavapup.vanishAfter === 20 && saved.monsters.lavapup.vanishGold === 30, 'vanish power saved with its turn count and gold share');
  check(saved.items.glowsword && saved.items.spacetaco && saved.items.spacetaco.cls === 'food', 'new items saved');
  check(saved.shops && saved.shops.length === 10, 'new shop saved');
  check(Object.keys(saved.monsters).length === 2, 'only changed monsters are stored');

  // --- the game should use the changes ---
  await page.goto('http://game.local/index.html');
  await page.waitForTimeout(800);
  const g = await page.evaluate(() => ({ edited: NH.FUN_EDITED, newt: NH.MONSTERS.newt, pup: NH.MONSTERS.lavapup, jackal: NH.MONSTERS.jackal.freq, sword: NH.ITEMS.glowsword, price: NH.PRICES.glowsword, shops: NH.SHOP_KINDS.length, title: document.querySelector('#title .title-inner > p.hint:last-child').textContent }));
  check(g.edited && /edited fun file/.test(g.title), 'game says it uses the edited fun file');
  check(g.newt.freq === 50 && g.newt.atk.length === 2 && g.newt.atk[1].fire === true && g.newt.atk[1].pattern === 'rain' && typeof g.newt.color === 'number', 'game newt has the edits');
  check(g.pup && g.pup.xp === 1, 'game has the new monster');
  check(g.jackal === 0, 'removed jackal never appears');
  check(g.sword && g.sword.dmg === '2d6+1' && g.price === 10, 'game has the new weapon');
  await page.screenshot({ path: path.join(ROOT, 'test/editor-game-title.png') });
  await page.fill('#hero-name', 'Tester');
  await page.click('#startf button[type=submit]');
  await page.waitForTimeout(1200);
  // try the new things on purpose: fight the new monster, wield the new sword, eat the new food
  const r = await page.evaluate(async () => {
    NH.mini.attack = async () => 'good';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => true), blocked: attacks.map(() => false) });
    NH.ui.chooseItem = async (p, filter) => NH.G.player.inv.filter(filter).pop() || null;
    NH.ui.confirm = async () => true;
    NH.sleepMs = async () => {};
    const p = NH.G.player; p.hp = p.maxHp = 500;
    NH.addToInv(NH.makeItem('glowsword')); await NH.act(NH.doWield);
    NH.addToInv(NH.makeItem('spacetaco')); p.nutrition = 100; await NH.act(() => NH.doEat(true));
    const spots = NH.DIR8.map(([dx, dy]) => [p.x + dx, p.y + dy]).filter(([x, y]) => NH.walkable(NH.lvl(), x, y) && !NH.lvl().monsters.some(m => m.x === x && m.y === y));
    const [x, y] = spots[0];
    const m = NH.makeMonster('lavapup', x, y); if (!NH.lvl().monsters.includes(m)) NH.lvl().monsters.push(m);
    for (let i = 0; i < 30 && NH.lvl().monsters.includes(m); i++) await NH.act(() => NH.doMove(x - p.x, y - p.y));
    return { wielding: NH.wielded()?.key, killed: !NH.lvl().monsters.includes(m), log: NH.G.messages.slice(-8).map(m => m.text) };
  });
  console.log(JSON.stringify(r));
  check(r.wielding === 'glowsword', 'can wield the new sword');
  check(r.killed, 'can fight and beat the new monster');
  // then play a while with the new stuff around
  await require('./fuzz.js')(page, ROOT);
  console.log('ERRORS:\n' + errors.slice(0, 20).join('\n'));
  await browser.close();
})();
