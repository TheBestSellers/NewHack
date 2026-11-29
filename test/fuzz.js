module.exports = async (page, ROOT) => {
  const out = await page.evaluate(async () => {
    const log = [];
    NH.mini.attack = async () => NH.pick(['perfect', 'good', 'ok', 'miss']);
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => Math.random() < 0.3), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true;
    NH.ui.chooseDir = async () => NH.pick(NH.DIR8).concat([0]);
    NH.ui.askText = async () => 'blessed +2 long sword';
    NH.ui.chooseFrom = async (p, opts) => opts.length ? NH.pick(opts).value : null;
    NH.ui.chooseItem = async (p, filter, extras = []) => { const its = NH.G.player.inv.filter(filter); const all = [...its, ...extras.map(e => e.value)]; return all.length ? NH.pick(all) : null; };
    NH.sleepMs = async () => {};
    const acts = [NH.doPickup, NH.doDrop, NH.doWield, NH.doWear, NH.doTakeOff, NH.doPutOn, NH.doRemove, NH.doQuaff, NH.doRead, NH.doEat, NH.doZap, NH.doCast, NH.doDip, NH.doEngrave, NH.doKick, NH.doOffer, NH.doThrow, NH.doApply, NH.doPay, () => NH.doStairs(true)];
    let shopVisits = 0, games = 0, deaths = [], maxDepth = 1;
    for (let g = 0; g < 9; g++) {
      NH.newGame(['warrior','wizard','rogue'][g % 3], 'Fuzz'); games++;
      NH.G.player.hp = NH.G.player.maxHp = 200; // survive longer to explore more
      for (let i = 0; i < 600 && !NH.G.over; i++) {
        try {
          // give it some fun stuff sometimes
          if (i % 50 === 0) { NH.addToInv(NH.makeItem(NH.randomItemKey())); NH.addToInv(NH.makeItem('corpse', { corpseOf: NH.pick(Object.keys(NH.MONSTERS).filter(k => k !== 'cockatrice')) })); NH.addToInv(NH.makeItem(NH.pick(Object.keys(NH.ITEMS).filter(k => ['ring', 'scroll'].includes(NH.ITEMS[k].cls) && k !== 's_banish')))); }
          const r = Math.random();
          if (r < 0.15) await NH.act(NH.pick(acts));
          else if (r < 0.2) { const f = NH.lvl().features.find(f => f.type === 'downstairs' || f.type === 'fountain' || f.type === 'sink' || f.type === 'altar'); const sh = NH.lvl().rooms.find(r => r.shop); if (sh && Math.random() < 0.4) { NH.G.player.x = sh.x + 1; NH.G.player.y = sh.y + 1; shopVisits++; } else if (f) { NH.G.player.x = f.x; NH.G.player.y = f.y; } await NH.act(NH.pick(acts)); }
          else { const [dx, dy] = NH.pick(NH.DIR8); await NH.act(() => NH.doMove(dx, dy)); }
          maxDepth = Math.max(maxDepth, NH.G.depth);
          if (NH.G.player.status.paralyzed > 200) throw new Error('paralysis too long');
        } catch (e) { log.push('EXC ' + e.stack.split('\n').slice(0, 3).join(' | ')); break; }
      }
      if (NH.G.over) deaths.push(NH.G.over.cause || 'won');
    }
    const errs = NH.G.messages.filter(m => /went wrong/.test(m.text)).map(m => m.text);
    return { shopVisits, games, deaths, maxDepth, log, errs };
  });
  console.log(JSON.stringify(out, null, 1));
};
