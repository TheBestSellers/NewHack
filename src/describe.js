// =============================================================
// describe.js — what you learn when you inspect an item.
// NH.DESC holds one short line for each kind of item. You only
// see the line for potions, scrolls, rings, wands and amulets
// once you know what they are.
// =============================================================
window.NH = window.NH || {};

NH.DESC = {
  // weapons
  dagger: 'Light and quick. Easy to aim, and great for throwing in bunches.', shortsword: 'A simple, reliable blade.',
  longsword: 'A classic knightly sword. Dip one in a fountain at level 5 or higher and something legendary might happen.',
  mace: 'A heavy club with a metal head.', hammer: 'Hits hard, swings slow.', staff: 'A long wooden staff favored by wizards.',
  spear: 'Long reach, simple to use.', club: 'A big stick. The oldest weapon there is.', axe: 'A woodcutter\'s axe. Chops monsters too.',
  battleaxe: 'A huge double-bladed axe. Hard to time, hits like a landslide.', broadsword: 'A wide, heavy blade.',
  curvedsword: 'A razor-sharp curved blade from a faraway land.', twohander: 'An enormous sword. Very hard to time, very rewarding.',
  saber: 'A silver blade. Burns the undead and demons for extra damage.', morningstar: 'A spiked ball on a handle.',
  flail: 'A spiked ball on a chain. Swings wild.', halberd: 'An axe on a long pole.', trident: 'Three points are better than one.',
  pickaxe: 'A digging tool. Apply it (a) to dig through rock or down through the floor. Also a decent weapon.',
  bow: 'Wield it, then fire arrows with f. Uses the Projectiles minigame.', arrow: 'Ammunition for a bow. Fire with f.',
  dart: 'Small throwing weapons. Throw a handful with t.', star: 'A sharp throwing star. Throw with t.',
  // armor
  leather: 'Light armor made of hardened leather.', ringmail: 'Leather covered in metal rings.', chainmail: 'Interlocking metal links.',
  splintmail: 'Metal strips over padding. Heavy and strong.', platemail: 'Full metal plates. The best protection money can buy.',
  moonsilver: 'Feather-light silver links that shine like the moon. Excellent protection.',
  helmet: 'Protects your head, and your brain from things that want to eat it.', gloves: 'Leather gloves. Very useful for handling cockatrice corpses.',
  shield: 'A small round shield. Lets you block in the dodge minigame with SPACE.', bigshield: 'A big tower shield. Lets you block with SPACE.',
  cloakprot: 'A thick cloak that turns aside blows.', cloakdisp: 'Makes you look like you are standing somewhere else. Monsters often miss.',
  cloakinvis: 'Wearing it makes you invisible.', boots: 'Sturdy leather boots.', speedboots: 'Magic boots that make you fast.',
  levboots: 'Magic boots that make you float. Hope they aren\'t cursed!', helmbrill: 'A jeweled helm. Its enchantment adds to your Power and Spirit.',
  helmtele: 'Lets you sense the minds of nearby monsters.', gauntlets: 'Magic gloves that give you a Strength of 25.',
  // potions
  p_heal: 'Heals some HP. Can raise your max HP a little.', p_xheal: 'Heals a lot of HP.', p_fullheal: 'Heals you completely and raises your max HP.',
  p_water: 'Plain water. Drop it on an altar to see if it is holy. Dip things in holy water to bless them.',
  p_confuse: 'Makes you dizzy. Confused scroll reading does odd things...', p_sleep: 'Puts you to sleep. Throw it at monsters instead!',
  p_halluc: 'Everything looks very strange for a long time.', p_gainlvl: 'Gain a whole experience level. Cursed ones lift you up through the ceiling!',
  p_juice: 'Tasty fruit juice.', p_gainab: 'Raises an ability. Blessed raises all of them!', p_speed: 'Makes you permanently fast.',
  p_seeinv: 'Lets you see invisible things.', p_lev: 'Makes you float for a while. You can\'t pick things up or take stairs while floating.',
  p_enlight: 'Shows you everything about yourself.', p_poly: 'Turns you into a random monster for a while.', p_booze: 'Makes you a bit silly and dizzy.',
  p_sick: 'Poisonous! Lowers an ability unless you resist poison.', p_blind: 'Blinds you for a long time. Good with telepathy!',
  p_restore: 'Brings back abilities you lost to poison or brain leeches.', p_energy: 'Raises your maximum magic power.',
  p_objdet: 'Shows you every item on this floor.', p_mondet: 'Shows you every monster on this floor for a while.',
  p_acid: 'Burns! But it also cures turning to stone.',
  // scrolls
  s_ident: 'Identifies an item. Blessed ones identify several.', s_light: 'Lights up the area around you.', s_enchw: 'Makes your wielded weapon +1 better.',
  s_encha: 'Makes a piece of your armor +1 better.', s_uncurse: 'Removes curses from what you\'re wearing. Blessed ones fix your whole pack.',
  s_tele: 'Teleports you. Confused or cursed: to another floor!', s_gold: 'Shows gold on this floor.', s_food: 'Shows food on this floor.',
  s_map: 'Shows you the whole map of this floor.', s_destroy: 'Destroys a piece of your armor. Not great.', s_fire: 'Explodes in flames around you.',
  s_confmon: 'Your hands glow and your next hits confuse monsters.', s_scare: 'Makes monsters flee. Standing on one keeps monsters away. Picking it up twice turns it to dust.',
  s_blank: 'Nothing written on it. A magic marker could fix that.', s_create: 'Creates a monster next to you.', s_earth: 'Drops boulders all around you.',
  s_taming: 'Makes nearby monsters into your friends.', s_banish: 'Removes every monster of one kind from the whole dungeon. Never read it while confused!',
  s_charge: 'Adds charges to a wand. Charging the same wand too often makes it explode.', s_punish: 'Chains a heavy iron ball to your leg.',
  s_cloud: 'Makes a cloud of poison gas where you aim it.', s_amnesia: 'Makes you forget the map and what some items are.', s_postcard: 'A postcard from home!',
  // rings
  r_str: 'Adds its number to your Strength.', r_tgh: 'Adds its number to your Toughness.', r_agi: 'Adds its number to your Agility.',
  r_pow: 'Adds its number to your Power.', r_spi: 'Adds its number to your Spirit.', r_prw: 'Adds its number to your Prowess.',
  r_acc: 'Adds its number to your to-hit bonus.', r_dmg: 'Adds its number to your damage.', r_prot: 'Lowers your AC by its number.',
  r_regen: 'Heals 1 HP every turn, but makes you hungry.', r_float: 'You float. You can\'t pick things up or go down stairs.',
  r_tele: 'You teleport around at random.', r_telecon: 'You choose where you go when you teleport.', r_hunger: 'Makes you hungry faster.',
  r_slowdig: 'You hardly ever get hungry.', r_aggr: 'Wakes up monsters and attracts more of them.', r_conflict: 'Makes every monster fight whatever is next to it.',
  r_warn: 'Shows you dangerous monsters nearby, even through walls.', r_stealth: 'Sleeping monsters stay asleep when you sneak past.',
  r_free: 'Stops you from being frozen or paralyzed.', r_sustain: 'Stops your abilities from going down.',
  r_poisres: 'Protects you from poison.', r_fireres: 'Protects you from fire.', r_coldres: 'Protects you from cold.', r_shockres: 'Protects you from lightning.',
  r_invis: 'Makes you invisible. Shopkeepers won\'t let you in!', r_seeinv: 'Lets you see invisible monsters.',
  r_poly: 'Turns you into random monsters now and then.', r_polycon: 'Lets you choose what you turn into.',
  r_shapeprot: 'Forces changelings to keep their true shape.',
  // wands
  w_strike: 'Shoots a force blast. Smashes boulders.', w_fire: 'Shoots a bolt of fire. Burn the ward word into the floor with it!',
  w_dig: 'Digs tunnels through rock, or a hole down to the next floor.', w_sleep: 'Puts a monster to sleep.', w_create: 'Creates monsters.',
  w_missile: 'Shoots a magic missile.', w_cold: 'Shoots a bolt of freezing cold.', w_lightning: 'Shoots a bolt of lightning. The flash can blind you.',
  w_tele: 'Teleports a monster away. Zap yourself to teleport.', w_poly: 'Changes a monster into another monster. Zap yourself to polymorph!',
  w_slow: 'Slows a monster down.', w_speed: 'Speeds a monster up. Zap yourself to become fast!', w_invis: 'Makes a monster invisible. Or you!',
  w_undead: 'Makes the undead flee in terror.', w_light: 'Lights up the area.', w_nothing: 'Does absolutely nothing.',
  w_wish: 'Grants a wish. The rarest treasure in the dungeon.',
  // amulets
  a_life: 'If you would die, it saves you once and crumbles.', a_esp: 'Lets you sense nearby minds.', a_strangle: 'Strangles you! Take it off within 6 turns!',
  a_reflect: 'Reflects breath attacks and deadly stares.', a_poison: 'Protects you from poison.', amulet: 'The Shimmering Amulet. The reason you came down here!',
  // gems
  g_ruby: 'A precious red gem.', g_sapphire: 'A precious blue gem.', g_emerald: 'A precious green gem.', g_diamond: 'A precious, brilliant gem.',
  g_glassr: 'Colored glass. Worthless.', g_glassb: 'Colored glass. Worthless.', g_glassg: 'Colored glass. Worthless.', g_glassw: 'Colored glass. Worthless.',
  luckstone: 'Carrying it makes you luckier.', loadstone: 'Incredibly heavy. Cursed ones can\'t be dropped!',
  // food
  ration: 'A big, filling meal.', apple: 'A crunchy apple.', creampie: 'Eat it, or throw it in a monster\'s face. Or apply it to your own face, if you must.',
  cookie: 'A fortune cookie. There\'s a message inside.', carrot: 'Good for your eyes. Cures blindness.', banana: 'A banana.',
  wolfsbane: 'A bitter herb that cures lycanthropy.', royaljelly: 'Sweet and rich. Raises Strength and heals you.', waybread: 'Light, filling travel bread.',
  tripe: 'Dog food. Edible, if you are desperate.',
  // tools
  bag: 'A bag that holds things. Never put a magic bag inside another magic bag!', stethoscope: 'Listen to a monster to learn its health. Free to use once per turn.',
  unihorn: 'Apply it to cure confusion, stunning, blindness and hallucination.', blindfold: 'Apply it to cover your eyes. Telepathy works best while blind.',
  oillamp: 'A lamp. You can light it, or rub it...', magiclamp: 'A magic lamp! Rub it. A djinni lives inside.',
  mirror: 'Show monsters their reflection. Some react very badly.', camera: 'Blinds monsters with its flash.', marker: 'Write any scroll you know onto blank paper.',
  tinopener: 'Opens tins instantly when you eat one.', tinningkit: 'Stand on a corpse and apply it to seal the meat in a tin. Tins never rot.',
  tinwhistle: 'Makes a loud whistle. Wakes up everything nearby.', magicwhistle: 'Calls all your pets on this floor to your side.',
  tin: 'A sealed tin. You will find out what is inside when you open it. Tinned meat gives the same powers as the corpse.',
  egg: 'An egg. Some eggs hatch if you wait long enough. Never eat a cockatrice egg!',
  b_force: 'Teaches force bolt: an attack spell that hits hard.', b_heal: 'Teaches healing.', b_tele: 'Teaches teleport away: jump somewhere else on this floor.',
  b_way: 'Teaches wayfinding: teleport control for 300 turns.', b_poly: 'Teaches polymorph self: turn into a random monster.', b_shape: 'Teaches shape mastery: polymorph control for 300 turns.',
  skeletonkey: 'Opens locked chests and boxes. The most reliable way.', lockpick: 'Opens locks, if your fingers are nimble. Rogues are experts.', creditcard: 'In a pinch, it can open a lock. Might break.',
  chest: 'A sturdy wooden chest. Stand on it and press o to open it. Some are locked, and a few are trapped!', largebox: 'A big wooden box. Stand on it and press o to open it.',
  boulder: 'A huge round rock. Walk into it to push it.', statue: 'A statue of a monster. Looks very lifelike.',
};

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
    const stars = Math.round(NH.weaponPower(it) * 5);
    lines.push(['Power', `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} (stronger weapons have smaller timing windows)`]);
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
  if (def.cls === 'book') { const sp = NH.SPELLS[def.spell]; lines.push(['Spell', `${sp.name}, costs ${sp.pw} power`]); lines.push(['Difficulty', `${'★'.repeat(def.lvl)}${'☆'.repeat(5 - def.lvl)}`]); lines.push(['You know it?', NH.G.player.spells.includes(def.spell) ? 'Yes' : 'Not yet']); }
  lines.push(['Weight', `${NH.weight(it)}${it.qty > 1 ? ` (${it.qty} of them)` : ''}. You can carry ${NH.capacity()} without slowing down.`]);
  if (def.cls === 'container') lines.push(['Lock', it.lockKnown ? (it.locked ? 'Locked. Unlock it with a key, lock pick or credit card, force it with a weapon, or kick it.' : 'Not locked.') : 'Unknown. Try to open it (o) while standing on it.']);
  const price = NH.price(it);
  lines.push(['Price', it.unpaid || it.forSale ? `${price * it.qty} gold here` : `About ${price} gold each in a shop`]);
  lines.push(['About', known && NH.DESC[it.key] ? NH.DESC[it.key] : `You don't know what this does yet. ${def.cls === 'ring' ? 'Put it on, or drop it in a sink.' : def.cls === 'wand' ? 'Zap it, or engrave with it.' : def.cls === 'gem' ? 'Throw it to a unicorn, or sell it.' : 'Try it, or read a scroll of identify.'}`]);
  return lines;
};
