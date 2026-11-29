module.exports = async (page) => {
  const out = await page.evaluate(async () => {
    const log = [], errs = [];
    NH.mini.attack = async () => 'good';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => true), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true; NH.sleepMs = async () => {};
    // shops on many floors
    const kinds = {};
    for (let g = 0; g < 6; g++) { NH.newGame('warrior', 'T'); for (let d = 2; d <= 9; d++) { NH.enterLevel(d, 'down'); for (const r of NH.lvl().rooms.filter(r => r.shop)) { kinds[r.shop.kind] = (kinds[r.shop.kind] || 0) + 1; const n = NH.lvl().items.filter(i => i.forSale && NH.roomAt(NH.lvl(), i.x, i.y) === r).length; if (!log.length) log.push(`first shop ${r.shop.kind} ${r.w}x${r.h} items ${n}`); } } }
    log.push('kinds ' + JSON.stringify(kinds));
    // shopkeeper strength: angry keeper vs level 10 player
    NH.newGame('warrior', 'T'); NH.enterLevel(4, 'down');
    const k = NH.lvl().monsters.find(m => m.key === 'shopkeeper');
    if (k) { log.push('keeper hp ' + k.hp + ' bonus ' + k.dmgBonus); const p = NH.G.player; p.lvl = 10; p.maxHp = p.hp = 90; NH.angerPeaceful(k, true); const s = NH.freeAdjacent(p.x, p.y); k.x = s.x; k.y = s.y; let t = 0; while (!NH.G.over && t < 30) { await NH.act(async () => true); t++; } log.push(`player survived ${t} turns, over=${!!NH.G.over} ${NH.G.over ? NH.G.over.cause : ''}`); }
    // pet fetching from shop
    NH.newGame('warrior', 'T'); NH.lvl().monsters = [];
    const p = NH.G.player, L = NH.lvl();
    const s = NH.freeAdjacent(p.x, p.y); const dog = NH.makeMonster('dog', s.x, s.y); dog.pet = true; L.monsters.push(dog);
    const it = NH.makeItem('w_wish'); it.forSale = true; NH.placeItem(it, dog.x, dog.y);
    let freed = false;
    for (let i = 0; i < 80 && !freed; i++) { NH.G.player.hp = 100; try { await NH.act(async () => true); } catch (e) { errs.push(e.message); } freed = NH.lvl().items.some(x => x.id === it.id && !x.forSale); }
    log.push('fetched free: ' + freed + ' fetches ' + dog.fetches);
    log.push(NH.G.messages.slice(-4).map(m => m.text).join(' / '));
    return { log, errs };
  });
  console.log(out.log.join('\n')); console.log('ERRS', JSON.stringify(out.errs));
};
