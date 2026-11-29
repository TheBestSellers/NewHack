module.exports = async (page) => {
  const r = await page.evaluate(() => { try { document.getElementById('startf').requestSubmit(); return 'ok ' + document.getElementById('title').hidden + ' ' + (NH.G && NH.G.depth); } catch (e) { return 'ERR ' + e.stack; } });
  console.log(r);
};
