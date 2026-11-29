module.exports = async (page, ROOT) => {
  const st = await page.evaluate(() => ({ title: document.getElementById('title').hidden, G: !!NH.G }));
  console.log('after click', JSON.stringify(st));
  if (!st.G) await page.evaluate(() => document.getElementById('startf').requestSubmit());
  await page.waitForTimeout(1500);
  await page.screenshot({ path: ROOT + '/test/game.png' });
  // walk around a bit
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) { await page.keyboard.press(k); await page.waitForTimeout(250); }
  // put a jackal next to the player and attack it
  await page.evaluate(() => { const p = NH.G.player; const s = NH.freeAdjacent(p.x, p.y); const m = NH.makeMonster('jackal', s.x, s.y); NH.lvl().monsters.push(m); window._dir = [s.x - p.x, s.y - p.y]; NH.refresh(); });
  const dir = await page.evaluate(() => window._dir);
  const keyFor = { '-1,0': 'h', '1,0': 'l', '0,-1': 'k', '0,1': 'j', '-1,-1': 'y', '1,-1': 'u', '-1,1': 'b', '1,1': 'n' }[dir.join(',')];
  await page.keyboard.press(keyFor);
  await page.waitForTimeout(500);
  await page.screenshot({ path: ROOT + '/test/attack.png' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: ROOT + '/test/defend.png' });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: ROOT + '/test/after.png' });
  console.log(await page.evaluate(() => NH.G.messages.slice(-8).map(m => m.text).join('\n')));
};
