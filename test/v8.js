module.exports = async (page, ROOT) => {
  const shot = (n) => page.screenshot({ path: `${ROOT}/test/shots/v8-${n}.png` });
  await page.evaluate(() => NH.ui.showTitle()); await page.waitForTimeout(300); await shot('title');
  const out = await page.evaluate(async () => {
    const log = [], errs = [];
    NH.mini.attack = async () => 'perfect';
    NH.mini.defend = async ({ attacks }) => ({ hits: attacks.map(() => false), blocked: attacks.map(() => false) });
    NH.ui.confirm = async () => true; NH.ui.askText = async () => null; NH.sleepMs = async () => {};
    NH.ui.chooseDir = async () => [1, 0, 0];
    NH.ui.chooseFrom = async (p, opts) => opts.length ? opts[0].value : null;
    NH.ui.chooseItem = async (p, f) => NH.G.player.inv.filter(f)[0] || null;
    let combos = 0;
    for (const role of Object.keys(NH.CLASSES)) for (const race of Object.keys(NH.RACES)) for (const align of Object.keys(NH.ALIGNS)) {
      if (!NH.validCombo(role, race, align)) continue;
      combos++;
      try {
        NH.newGame(role, 'T', { race, align, gender: 'female' });
        const p = NH.G.player;
        if (race === 'human' || role === 'monk') log.push(`${race} ${role} ${align}: ${JSON.stringify(p.stats)} hp ${p.maxHp} pw ${p.maxPw} god ${NH.GOD} spells ${p.spells} inv ${p.inv.map(i => NH.itemName(i)).join('; ').slice(0, 160)} intr ${Object.keys(p.intr)}`);
        for (let t = 0; t < 15; t++) { await NH.act(async () => true); p.hp = p.maxHp; }
        NH.ui.showSheet(); document.getElementById('modal').hidden = true;
      } catch (e) { errs.push(`${role}/${race}/${align}: ${e.message} ${e.stack.split('\n')[1]}`); }
    }
    log.push('valid combos ' + combos);
    // training: a warrior fights many jackals, levels up, trains swords
    NH.newGame('warrior', 'T', { race: 'dwarf', align: 'lawful' }); NH.lvl().monsters = [];
    const p = NH.G.player; p.hp = p.maxHp = 999;
    const s0 = { ...p.stats };
    for (let i = 0; i < 60; i++) { NH.spawnNear('jackal', 1); const m = NH.lvl().monsters.find(m => m.hp > 0); if (!m) continue; m.hp = 30; NH.ui.chooseDir = async () => [m.x - p.x, m.y - p.y, 0]; try { await NH.act(() => NH.doMove(m.x - p.x, m.y - p.y)); } catch (e) { errs.push(e.message); } p.hp = 999; }
    log.push(`swords practice ${p.skills.swords.practice} lvl ${p.skills.swords.lvl} slots ${p.skillSlots} level ${p.lvl} rank ${NH.rankTitle(p)} align ${p.alignRec}`);
    NH.gainXp(500); log.push(`after xp: level ${p.lvl} slots ${p.skillSlots} canAdvance ${NH.canAdvance('swords')}`);
    if (NH.advanceSkill('swords')) log.push('advanced swords to ' + NH.SKILL_NAMES[p.skills.swords.lvl] + ' hit ' + NH.derived().hit);
    for (let t = 0; t < 1300; t++) { p.turnTmp = 1; NH.G.turn++; NH.exerciseTurn(); }
    log.push('stats before ' + JSON.stringify(s0) + ' after ' + JSON.stringify(p.stats));
    // monk bare hands
    NH.newGame('monk', 'T', {}); log.push('monk dice ' + NH.martialDice() + ' fast ' + NH.has('fast') + ' dmg ' + NH.derived().weaponDice);
    // cleric sees buc
    NH.newGame('cleric', 'T', {}); const it = NH.makeItem('dagger', { buc: -1 }); NH.addToInv(it); log.push('cleric sees ' + NH.itemName(it));
    // egg gender
    NH.newGame('wizard', 'T', { gender: 'male' }); NH.becomeForm('reddragon'); await NH.act(NH.doLayEgg); log.push(NH.G.messages.slice(-1)[0].text);
    // old save migration
    const old = JSON.parse(JSON.stringify(NH.G)); delete old.player.race; delete old.player.skills; old.player.cls = 'rogue';
    NH.resumeGame(old); log.push('migrated race ' + NH.G.player.race + ' skills ' + Object.keys(NH.G.player.skills).length);
    NH.ui.showSkills();
    return { log, errs };
  });
  await page.waitForTimeout(300); await shot('skills');
  console.log(out.log.join('\n')); console.log('ERRS', JSON.stringify(out.errs.slice(0, 10)), out.errs.length);
};
