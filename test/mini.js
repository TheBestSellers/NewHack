module.exports = async (page, ROOT) => {
  await page.evaluate(() => { const p = NH.G.player; NH.lvl().monsters = NH.lvl().monsters.filter(m => m.pet); const st = NH.addToInv(NH.makeItem('mace')); p.wield = st.id; const s = NH.freeAdjacent(p.x, p.y); const m = NH.makeMonster('gnome', s.x, s.y); m.hp = 99; NH.lvl().monsters.push(m); window._d = [s.x - p.x, s.y - p.y]; NH.refresh(); });
  const d = await page.evaluate(() => window._d);
  const keyFor = { '-1,0': 'h', '1,0': 'l', '0,-1': 'k', '0,1': 'j', '-1,-1': 'y', '1,-1': 'u', '-1,1': 'b', '1,1': 'n' }[d.join(',')];
  await page.keyboard.press(keyFor); await page.waitForTimeout(300);
  await page.keyboard.down('Space'); await page.waitForTimeout(450); await page.screenshot({ path: ROOT + '/test/charge.png' });
  await page.waitForTimeout(150); await page.keyboard.up('Space'); await page.waitForTimeout(200);
  await page.screenshot({ path: ROOT + '/test/charge2.png' });
  await page.waitForTimeout(6000);
  console.log(await page.evaluate(() => NH.G.messages.slice(-4).map(m => m.text).join(' | ')));
};
