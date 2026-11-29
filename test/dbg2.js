module.exports = async (page) => {
  const ev = async (label, fn) => { const r = await Promise.race([page.evaluate(fn).then(x => 'ok ' + JSON.stringify(x)).catch(e => 'ERR ' + e.message), new Promise(r => setTimeout(() => r('TIMEOUT'), 8000))]); console.log(label, r); };
  await ev('setup', () => { NH.mini.attack = async () => 'perfect'; NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => true), blocked: attacks.map(() => false) }); NH.ui.confirm = async () => true; NH.sleepMs = async () => {}; return NH.busy; });
  await ev('gloves', () => { const p = NH.G.player; const gl = NH.addToInv(NH.makeItem('gloves', { buc: 0 })); p.worn.hands = gl.id; window.cc = NH.addToInv(NH.makeItem('corpse', { corpseOf: 'cockatrice' })); return p.inv.length; });
  await ev('wield', async () => { NH.ui.preselect = window.cc; await NH.act(NH.doWield); return NH.G.messages.slice(-2).map(m => m.text); });
  await ev('busy?', () => [NH.busy, document.getElementById('modal').hidden]);
};
const prev = module.exports;
module.exports = async (page) => {
  await prev(page);
  const ev = async (label, fn) => { const r = await Promise.race([page.evaluate(fn).then(x => 'ok ' + JSON.stringify(x)).catch(e => 'ERR ' + e.message), new Promise(r => setTimeout(() => r('TIMEOUT'), 8000))]); console.log(label, r); };
  await ev('attack', async () => { const p = NH.G.player; const s = NH.freeAdjacent(p.x, p.y); const gob = NH.makeMonster('goblin', s.x, s.y); NH.lvl().monsters.push(gob); await NH.act(() => NH.doMove(s.x - p.x, s.y - p.y)); return NH.G.messages.slice(-3).map(m => m.text); });
  await ev('altar', async () => { const p = NH.G.player; const alt = { type: 'altar', x: p.x, y: p.y }; NH.lvl().features.push(alt); const pot = NH.addToInv(NH.makeItem('p_heal', { buc: -1 })); NH.ui.preselect = pot; await NH.act(NH.doDrop); return NH.G.messages.slice(-1).map(m => m.text); });
  await ev('dip', async () => { const p = NH.G.player; NH.lvl().features = NH.lvl().features.filter(f => f.type !== 'altar'); p.wield = null; p.lvl = 6; const ls = NH.addToInv(NH.makeItem('longsword')); window.ls = ls; NH.lvl().features.push({ type: 'fountain', x: p.x, y: p.y }); const oc = NH.chance; NH.chance = (x) => x === 17 ? true : oc(x); NH.ui.preselect = ls; await NH.act(NH.doDip); NH.chance = oc; return [ls.artifact, NH.G.messages.slice(-2).map(m => m.text)]; });
};
