// Yes/no prompts: y answers without moving you; arrows + Enter pick the highlighted button; Enter picks a list row.
// Run: python3 build.py && node test/run.js test/confirm.js
module.exports = async (page) => {
  const ask = () => page.evaluate(() => { NH.G.__pos = [NH.G.player.x, NH.G.player.y]; window.__ans = 'pending'; NH.ui.confirm('Drink from the fountain?').then(v => (window.__ans = v)); });
  const state = () => page.evaluate(() => ({ ans: window.__ans, moved: NH.G.player.x !== NH.G.__pos[0] || NH.G.player.y !== NH.G.__pos[1] }));
  await page.evaluate(() => { NH.newGame('warrior', 'T'); NH.lvl().monsters = []; });
  await page.waitForTimeout(300);
  await ask(); await page.waitForTimeout(100); await page.keyboard.press('y'); await page.waitForTimeout(300);
  const a = await state();
  await ask(); await page.waitForTimeout(100); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60); await page.keyboard.press('Enter'); await page.waitForTimeout(60); await page.waitForTimeout(300);
  const b = await state();
  await ask(); await page.waitForTimeout(100); await page.keyboard.press('Enter'); await page.waitForTimeout(60); await page.waitForTimeout(300);
  const c = await state();
  await page.evaluate(() => { window.__pick = 'pending'; NH.ui.chooseFrom('Pick', [{ label: 'one', value: 1 }, { label: 'two', value: 2 }, { label: 'three', value: 3 }]).then(v => (window.__pick = v)); });
  await page.waitForTimeout(100); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(60); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(60); await page.keyboard.press('Enter'); await page.waitForTimeout(60); await page.waitForTimeout(200);
  const d = await page.evaluate(() => window.__pick);
  console.log(JSON.stringify({ a, b, c, d }));
  console.log(a.ans === true && !a.moved ? 'ok   y answers Yes without moving you' : 'FAIL y');
  console.log(b.ans === false && !b.moved ? 'ok   right arrow + Enter picks No' : 'FAIL arrows');
  console.log(c.ans === true && !c.moved ? 'ok   Enter picks the highlighted Yes' : 'FAIL enter');
  console.log(d === 3 ? 'ok   arrows + Enter pick a list row' : 'FAIL list ' + d);
};
