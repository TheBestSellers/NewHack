module.exports = async (page, ROOT) => {
  await page.evaluate(() => NH.ui.showTitle()); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const out = [];
    const btn = () => document.querySelector('#startf .primary');
    out.push('start: ' + btn().textContent + ' disabled=' + btn().disabled + ' left=' + document.querySelector('.buy .left').textContent);
    document.getElementById('clr').click();
    out.push('clear: ' + btn().textContent + ' disabled=' + btn().disabled);
    // spend all on strength then others
    let guard = 0; while (!btn().disabled === false && guard++ < 100) { const b = [...document.querySelectorAll('.pm[data-d="1"]')].find(x => !x.disabled); if (!b) break; b.click(); }
    out.push('after spending: ' + btn().textContent + ' left=' + document.querySelector('.buy .left').textContent);
    document.querySelector('.cls[data-cls="wizard"]').click();
    document.querySelector('.chipbtn[data-k="gnome"]').click();
    out.push('wizard gnome: ' + document.querySelector('.buy .left').textContent + ' vals ' + [...document.querySelectorAll('.buyrow .val')].map(v => v.textContent).join(','));
    document.getElementById('hero-name').value = 'Pip';
    btn().click();
    const p = NH.G.player;
    out.push(`started ${p.race} ${p.cls} stats ${JSON.stringify(p.stats)}`);
    return out;
  });
  console.log(r.join('\n'));
  await page.evaluate(() => NH.ui.showTitle()); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.buy').scrollIntoView()); await page.waitForTimeout(200);
  await page.screenshot({ path: `${ROOT}/test/shots/v9-buy.png` });
};
