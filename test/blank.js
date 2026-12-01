// Blank paper is always recognized, and a magic marker writes on it.
// Run: python3 build.py && node test/run.js test/blank.js
module.exports = async (page) => {
  const r = await page.evaluate(async () => {
    const p = NH.G.player;
    const b = NH.addToInv(NH.makeItem('s_blank'));
    const name = NH.itemName(b);
    const old = JSON.parse(JSON.stringify(NH.G)); delete old.known.s_blank; NH.migrate(old);
    const m = NH.addToInv(NH.makeItem('marker', { charges: 50 })); NH.G.known.s_ident = true;
    NH.ui.askText = async () => 'identify';
    await NH.applyMore(m);
    return { name, migrated: !!old.known.s_blank, wrote: p.inv.some(i => i.key === 's_ident'), log: NH.G.messages.slice(-3).map(x => x.text) };
  });
  console.log(JSON.stringify(r));
  console.log(/blank paper/.test(r.name) ? 'ok   unread blank paper shows as "' + r.name + '"' : 'FAIL name ' + r.name);
  console.log(r.migrated ? 'ok   old saves learn blank paper too' : 'FAIL migrate');
  console.log(r.wrote ? 'ok   marker wrote a scroll on blank paper' : 'FAIL marker (check how tools are applied)');
};
