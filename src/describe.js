// =============================================================
// describe.js — what you learn when you inspect an item.
// Each item's line now lives in src/fun.json as its "about" text. You only
// see the line for potions, scrolls, rings, wands and amulets
// once you know what they are.
// =============================================================
window.NH = window.NH || {};

// The statue isn't in the fun file (it's made by the game), so its line is here.
NH.DESC = { statue: 'A statue of a monster. Looks very lifelike.', ...NH.ITEM_ABOUT };

// Build the list of lines for the inspect window
NH.describeItem = (it) => {
  const G = NH.G, def = NH.ITEMS[it.key], lines = [], known = G.known[it.key] || !['potion', 'scroll', 'ring', 'wand', 'amulet', 'gem'].includes(def.cls) || (def.cls === 'tool' && !def.looks);
  const clsName = { weapon: 'Weapon', armor: 'Armor', potion: 'Potion', scroll: 'Scroll', ring: 'Ring', wand: 'Wand', amulet: 'Amulet', gem: 'Gem or stone', food: 'Food', tool: 'Tool', gold: 'Gold', boulder: 'Boulder', statue: 'Statue', book: 'Spellbook', container: 'Container' }[def.cls] || def.cls;
  lines.push(['Type', clsName]);
  lines.push(['Blessed?', it.bucKnown || NH.CLASSES[G.player.cls].seesBuc ? (it.buc > 0 ? 'Blessed' : it.buc < 0 ? 'Cursed' : 'Uncursed') : 'Unknown. Drop it on an altar to find out.']);
  if (def.cls === 'weapon') {
    const fam = NH.FAMILIES[def.family];
    lines.push(['Family', `${fam.name} (minigame: ${{ ring: 'timing rings', charge: 'hold and release', thrust: 'spear thrust', reticle: 'aim the reticle', combo: 'arrow combo', rhythm: 'rhythm beats' }[fam.game]})`]);
    lines.push(['Damage', `${def.dmg}${it.enchKnown && it.ench ? (it.ench > 0 ? ' +' : ' ') + it.ench : ''}`]);
    const stars = 1 + Math.round(NH.weaponPower(it) * 4);   // same 1-5 stars the minigame shows
    lines.push(['Power', `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} (stronger weapons have smaller timing windows)`]);
    // skill versus power: how hard the attack minigame will be for YOU with this weapon
    const skillKey = def.family, dstars = 1 + Math.round(NH.attackDifficulty(NH.weaponPower(it), skillKey) * 4);
    lines.push(['Your skill', `${NH.SKILL_NAMES[NH.skillLvl(skillKey)]} in ${fam.name} (more skill makes the minigame easier; train it with X)`]);
    lines.push(['Difficulty for you', `${'★'.repeat(dstars)}${'☆'.repeat(5 - dstars)}`]);
    if (!it.enchKnown) lines.push(['Enchantment', 'Unknown']);
  }
  if (def.cls === 'armor') {
    lines.push(['Worn on', { body: 'Body', head: 'Head', hands: 'Hands', shield: 'Arm (shield)', cloak: 'Over your body (cloak)', feet: 'Feet' }[def.slot]]);
    lines.push(['Armor', `-${def.ac} AC${it.enchKnown ? (it.ench ? `, and ${it.ench > 0 ? '-' : '+'}${Math.abs(it.ench)} more from enchantment` : '') : ' (enchantment unknown)'}`]);
  }
  if (def.cls === 'ring' && known && def.ench) lines.push(['Bonus', it.enchKnown ? (it.ench >= 0 ? '+' : '') + it.ench : 'Unknown number']);
  if ((def.cls === 'wand' || it.key === 'camera' || it.key === 'marker') && it.chargesKnown) lines.push(['Charges', it.charges]);
  if (def.nutrition) lines.push(['Nutrition', def.nutrition]);
  if (it.key === 'corpse') {
    const m = NH.MONSTERS[it.corpseOf];
    lines.push(['Monster', `${m.name}, level ${m.lvl}`]);
    lines.push(['Worth', `${m.xp + m.lvl * m.lvl} XP when you kill one`]);
    lines.push(['Freshness', NH.corpseRotten(it) ? 'Rotten! Eating it will make you sick.' : m.corpse?.neverRots ? 'Never rots.' : `Fresh for about ${Math.max(0, 50 - (G.turn - it.age))} more turns`]);
    if (G.ate && G.ate[it.corpseOf]) lines.push(['Last time', G.ate[it.corpseOf]]);
    if (m.corpse?.stone) lines.push(['Warning', 'Do NOT eat. Do not touch without gloves.']);
  }
  if (it.key === 'egg') {
    if (it.laidByYou) lines.push(['Laid by', `You, while you were ${NH.an(NH.MONSTERS[it.eggOf].name)}`]);
    if (it.hatchAt) lines.push(['Hatching', it.hatchAt - G.turn < 40 ? 'Any moment now! Something is moving inside.' : 'It feels warm.']);
  }
  if (it.key === 'tinningkit') lines.push(['Tins left', it.charges]);
  if (it.key === 'pickaxe') lines.push(['Wear', it.uses == null || it.uses > 10 ? 'Sturdy' : it.uses > 3 ? 'Worn' : 'Badly worn, about to break']);
  if (def.cls === 'book') { const sp = NH.SPELLS[def.spell]; lines.push(['Spell', `${sp.name}, costs ${sp.pw} power`]); lines.push(['Difficulty', `${'★'.repeat(def.lvl)}${'☆'.repeat(5 - def.lvl)}`]); lines.push(['You know it?', NH.G.player.spells.includes(def.spell) ? 'Yes' : 'Not yet']); }
  lines.push(['Weight', `${NH.weight(it)}${it.qty > 1 ? ` (${it.qty} of them)` : ''}. You can carry ${NH.capacity()} without slowing down.`]);
  if (def.cls === 'container') lines.push(['Lock', it.lockKnown ? (it.locked ? 'Locked. Unlock it with a key, lock pick or credit card, force it with a weapon, or kick it.' : 'Not locked.') : 'Unknown. Try to open it (o) while standing on it.']);
  const price = NH.price(it);
  lines.push(['Price', it.unpaid || it.forSale ? `${price * it.qty} gold here` : `About ${price} gold each in a shop`]);
  lines.push(['About', known && NH.DESC[it.key] ? NH.DESC[it.key] : `You don't know what this does yet. ${def.cls === 'ring' ? 'Put it on, or drop it in a sink.' : def.cls === 'wand' ? 'Zap it, or engrave with it.' : def.cls === 'gem' ? 'Throw it to a unicorn, or sell it.' : 'Try it, or read a scroll of identify.'}`]);
  return lines;
};
