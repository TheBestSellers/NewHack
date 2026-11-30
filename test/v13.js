// 0.6.1: attack minigame difficulty = weapon power vs skill
module.exports = async (page, ROOT) => {
  const out = await page.evaluate(async () => {
    const log = [];
    NH.newGame('warrior', 'T'); const p = NH.G.player;
    const w = NH.wielded(), pw = NH.weaponPower(w);
    for (let lvl = 0; lvl <= 5; lvl++) { p.skills.swords.lvl = lvl; log.push(`${NH.SKILL_NAMES[lvl]}: power ${pw.toFixed(2)} -> difficulty ${NH.attackDifficulty(pw, 'swords').toFixed(2)}`); }
    p.skills.swords.lvl = 2;
    let seen = null; const orig = NH.mini.attack; NH.mini.attack = async (o) => { seen = o; return 'good'; };
    NH.lvl().monsters = []; NH.spawnNear('jackal', 1); await NH.playerAttack(NH.lvl().monsters[0]);
    log.push('attack args: ' + JSON.stringify({ difficulty: seen.difficulty, power: seen.power, skill: seen.skill }));
    NH.mini.attack = orig;
    log.push('inspect: ' + JSON.stringify(NH.describeItem ? NH.describeItem(w) : 'n/a').slice(0, 400));
    return log;
  });
  console.log(out.join('\n'));
  // real minigame subtitle screenshot
  await page.evaluate(() => { NH.G.player.skills.swords.lvl = 4; NH.lvl().monsters = []; NH.spawnNear('jackal', 1); NH.playerAttack(NH.lvl().monsters[0]); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${ROOT}/test/shots/v13-mini.png` });
  await page.keyboard.press('Space'); await page.waitForTimeout(1500);
};
