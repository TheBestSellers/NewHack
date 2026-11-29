// Build 0.2 visual checks: dock, sheet, new minigames
module.exports = async (page, ROOT) => {
  const S = n => page.screenshot({ path: ROOT + '/test/shots/' + n + '.png' });
  const box = id => page.evaluate(id => { const e = document.getElementById(id); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }, id);
  await S('dock-open');
  console.log('open log', await box('log'), 'actions', await box('actions'));
  await page.click('#actions-toggle'); await page.waitForTimeout(200);
  await S('dock-closed');
  console.log('closed log', await box('log'), 'actions', await box('actions'));
  await page.click('#actions-toggle'); await page.waitForTimeout(200);
  await page.keyboard.press('Shift+C'); await page.waitForTimeout(400); await S('sheet');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  for (const game of ['thrust', 'combo', 'rhythm']) {
    page.evaluate(g => { window._r = null; NH.mini.attack({ game: g, difficulty: 0.4, title: g, target: 'gnome' }).then(r => window._r = r); }, game);
    await page.waitForTimeout(900); await S('mini-' + game);
    for (let i = 0; i < 12; i++) { await page.keyboard.press(game === 'combo' ? 'ArrowUp' : 'Space'); await page.waitForTimeout(250); }
    await page.waitForTimeout(4000);
    console.log(game, JSON.stringify(await page.evaluate(() => window._r)));
  }
  // phone width
  await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(500); await S('phone');
  console.log('phone log', await box('log'), 'actions', await box('actions'));
};
