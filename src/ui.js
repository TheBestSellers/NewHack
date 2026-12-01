// =============================================================
// ui.js — the HUD, message log, menus, and keyboard/mouse controls.
// =============================================================
window.NH = window.NH || {};

(() => {
  const U = (NH.ui = {});
  const $ = (id) => document.getElementById(id);
  let modalOpen = false, traveling = false;
  U.preselect = null;

  // Every action you can take. key = keyboard shortcut.
  const ACTIONS = [
    { key: 'i', label: 'Bag', run: () => U.showInventory(), free: true },
    { key: 'C', label: 'Hero', run: () => U.showSheet(), free: true },
    { key: 'g', label: 'Pick up', run: () => NH.act(NH.doPickup) },
    { key: 'V', label: 'Simple combat', run: () => { const G = NH.G; G.simpleCombat = !G.simpleCombat; NH.msg(G.simpleCombat ? 'Simple combat ON: weaker monsters you have met before attack without the dodge game. New, strong or dangerous ones still make you dodge.' : 'Simple combat OFF: you dodge every attack yourself.', 'info'); NH.refresh(); }, free: true },
    { key: 's', label: 'Search', run: () => NH.act(NH.doSearch) },
    { key: '.', label: 'Rest', run: () => NH.act(async () => true) },
    { key: '>', label: 'Down', run: () => NH.act(() => NH.doStairs(true)) },
    { key: 'w', label: 'Wield', run: () => NH.act(NH.doWield) },
    { key: 'W', label: 'Wear', run: () => NH.act(NH.doWear) },
    { key: 'T', label: 'Take off', run: () => NH.act(NH.doTakeOff) },
    { key: 'P', label: 'Put on', run: () => NH.act(NH.doPutOn) },
    { key: 'R', label: 'Remove', run: () => NH.act(NH.doRemove) },
    { key: 'q', label: 'Drink', run: () => NH.act(NH.doQuaff) },
    { key: 'r', label: 'Read', run: () => NH.act(NH.doRead) },
    { key: 'e', label: 'Eat', run: () => NH.act(NH.doEat) },
    { key: 'z', label: 'Zap', run: () => NH.act(NH.doZap) },
    { key: 'Z', label: 'Cast', run: () => NH.act(NH.doCast) },
    { key: 't', label: 'Throw', run: () => NH.act(NH.doThrow) },
    { key: 'f', label: 'Fire', run: () => NH.act(NH.doFire) },
    { key: 'a', label: 'Apply', run: () => NH.act(NH.doApply) },
    { key: 'o', label: 'Open', run: () => NH.act(NH.doOpen) },
    { key: 'd', label: 'Drop', run: () => NH.act(NH.doDrop) },
    { key: 'D', label: 'Dip', run: () => NH.act(NH.doDip) },
    { key: 'E', label: 'Engrave', run: () => NH.act(NH.doEngrave) },
    { key: 'K', label: 'Kick', run: () => NH.act(NH.doKick) },
    { key: 'L', label: 'Lay egg', run: () => NH.act(NH.doLayEgg) },
    { key: 'p', label: 'Pray', run: () => NH.act(NH.doPray) },
    { key: 'O', label: 'Offer', run: () => NH.act(NH.doOffer) },
    { key: '$', label: 'Pay', run: () => NH.act(NH.doPay) },
    { key: '<', label: 'Up', run: () => NH.act(() => NH.doStairs(false)) },
    { key: 'S', label: 'Save', run: () => U.showSaveMenu(), free: true },
    { key: 'X', label: 'Skills', run: () => U.showSkills(), free: true },
    { key: '?', label: 'Help', run: () => U.showHelp(), free: true },
  ];
  const byKey = Object.fromEntries(ACTIONS.map(a => [a.key, a]));
  byKey[','] = byKey.g; byKey.s = byKey['.']; byKey['5'] = byKey['.'];

  U.init = () => {
    const bar = $('actions');
    bar.innerHTML = ACTIONS.map(a => `<button class="act" data-key="${a.key}" type="button"><span>${a.label}</span><kbd>${a.key === '.' ? '.' : a.key}</kbd></button>`).join('');
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.blur(); if (!NH.G || NH.G.over) return; byKey[b.dataset.key].run(); });
    window.addEventListener('keydown', onKey);
    // show/hide the action bar (remembered in this browser)
    const tog = $('actions-toggle');
    const setOpen = (open) => { bar.hidden = !open; tog.textContent = open ? 'Hide actions ▾' : 'Show actions ▴'; tog.setAttribute('aria-expanded', String(open)); try { localStorage.setItem('newhack.actions', open ? '1' : '0'); } catch (e) { } };
    let open = true; try { open = localStorage.getItem('newhack.actions') !== '0'; } catch (e) { }
    setOpen(open);
    // blur so a later Space press (minigames) can't click the button again
    tog.addEventListener('click', () => { tog.blur(); setOpen(bar.hidden); });
    const view = $('view');
    view.addEventListener('click', onClick);
    view.addEventListener('mousemove', onHover);
    view.addEventListener('mouseleave', () => ($('tooltip').hidden = true));
  };

  function onKey(e) {
    if (!NH.G || NH.G.over || modalOpen || NH.mini.active || $('title').hidden === false) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (traveling) { traveling = false; return; }
    const dir = NH.DIRS[e.key];
    if (dir) { e.preventDefault(); NH.act(() => NH.doMove(dir[0], dir[1])); return; }
    const a = byKey[e.key];
    if (a) { e.preventDefault(); a.run(); }
  }

  // Click a tile to walk there (or attack if a monster is next to you)
  async function onClick(e) {
    if (!NH.G || NH.G.over || modalOpen || NH.mini.active || NH.busy) return;
    const t = NH.render.pickTile(e.clientX, e.clientY); if (!t) return;
    const p = NH.G.player;
    if (t.x === p.x && t.y === p.y) { const here = NH.itemsAt(p.x, p.y).filter(i => i.key !== 'statue'); if (here.some(i => NH.ITEMS[i.key].cls === 'container')) return NH.act(NH.doOpen); if (here.length) return NH.act(NH.doPickup); return; }
    if (NH.dist(t, p) === 1) return NH.act(() => NH.doMove(t.x - p.x, t.y - p.y));
    if (!NH.lvl().seen[NH.idx(t.x, t.y)]) return;
    // walk around monsters and any traps you've found
    const path = NH.findPath(NH.lvl(), p, t, (x, y) => !!NH.monAt(x, y) || (!!NH.knownTrapAt(x, y) && !(x === t.x && y === t.y)));
    if (!path) return;
    traveling = true;
    const seenBefore = new Set(NH.lvl().monsters.filter(m => !m.pet && NH.monVisible(m)).map(m => m.id));
    for (const step of path.slice(0, 60)) {
      if (!traveling || NH.G.over) break;
      const cur = NH.G.player; if (NH.dist(step, cur) !== 1) break;
      if (NH.monAt(step.x, step.y) && !NH.monAt(step.x, step.y).pet) break;
      await NH.act(() => NH.doMove(step.x - cur.x, step.y - cur.y));
      const now = NH.lvl().monsters.filter(m => !m.pet && NH.monVisible(m));
      if (now.some(m => !seenBefore.has(m.id))) { NH.msg('You stop. Something is nearby.', 'warn'); break; }
      await NH.sleepMs(45);
    }
    traveling = false;
  }

  function onHover(e) {
    const tip = $('tooltip');
    if (!NH.G || !NH.vis) { tip.hidden = true; return; }
    const t = NH.render.pickTile(e.clientX, e.clientY);
    if (!t || !NH.inBounds(t.x, t.y) || !NH.lvl().seen[NH.idx(t.x, t.y)]) { tip.hidden = true; return; }
    const lines = [];
    const m = NH.monAt(t.x, t.y);
    if (m && NH.monVisible(m) && m.disguised) lines.push(esc(NH.cap(NH.monName(m, false))));   // mimics fool the mouse too!
    else if (m && NH.monVisible(m)) {
      const def = NH.MONSTERS[m.key];
      lines.push(`<b>${NH.cap(NH.monName(m, false).replace(/^a |^an /, ''))}</b> · level ${def.lvl}${m.pet ? ' · your pet' : ''}${!m.pet && !NH.G.seenDefense[m.key] ? ' · <i>new!</i>' : ''}${m.sleep ? ' · asleep' : ''}`);
    }
    const f = NH.featureAt(NH.lvl(), t.x, t.y);
    if (f) lines.push({ upstairs: 'Stairs up', downstairs: 'Stairs down', fountain: 'Fountain', sink: 'Kitchen sink', altar: `Altar of ${NH.GOD}` }[f.type]);
    const tr = NH.knownTrapAt && NH.knownTrapAt(t.x, t.y); if (tr) lines.push(`<span style="color:#ff9a7a">Trap: ${NH.trapName(tr)}</span>`);
    const its = NH.itemsAt(t.x, t.y); if (its.length) lines.push(its.slice(0, 3).map(i => NH.itemName(i)).join(', ') + (its.length > 3 ? '…' : ''));
    const en = NH.lvl().engravings.find(x => x.x === t.x && x.y === t.y); if (en) lines.push(`Writing: "${en.text}"`);
    if (t.x === NH.G.player.x && t.y === NH.G.player.y) lines.unshift('<b>You</b>');
    if (!lines.length) { tip.hidden = true; return; }
    tip.innerHTML = lines.join('<br>'); tip.hidden = false;
    tip.style.left = Math.min(window.innerWidth - 240, e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 14) + 'px';
  }

  // ---------- HUD ----------
  U.refresh = () => {
    const G = NH.G; if (!G) return;
    const p = G.player, cls = NH.CLASSES[p.cls];
    $('hud-name').textContent = `${p.name} the ${NH.rankTitle(p)}`;
    $('hud-lvl').textContent = `Level ${p.lvl}${Object.keys(p.skills || {}).some(NH.canAdvance) ? ' · train!' : ''}`;
    setBar('hp', Math.max(0, p.hp), p.maxHp); setBar('pw', p.pw, p.maxPw);
    const next = NH.XP_LEVELS[p.lvl] || p.xp, prev = NH.XP_LEVELS[p.lvl - 1] || 0;
    $('bar-xp').style.width = (next > prev ? NH.clamp((p.xp - prev) / (next - prev), 0, 1) * 100 : 100) + '%';
    $('txt-xp').textContent = NH.XP_LEVELS[p.lvl] ? `${p.xp} / ${next}` : `${p.xp} (max level)`;
    const tier = NH.TIERS[NH.tierOf(G.depth)];
    $('hud-floor').textContent = `Floor ${G.depth} of ${NH.DUNGEON_DEPTH} · ${tier.name}${NH.BOSSES[G.depth] ? ' · Boss floor' : ''}`;
    const boss = NH.currentBoss && NH.currentBoss();
    $('bossbar').hidden = !boss;
    if (boss) { $('boss-name').textContent = NH.cap(NH.MONSTERS[boss.key].name); $('bar-boss').style.width = NH.clamp(boss.hp / boss.maxHp, 0, 1) * 100 + '%'; }
    const D = NH.derived(), sg = (n) => (n >= 0 ? '+' : '') + n;
    $('hud-abil').innerHTML = NH.ABILITIES.map(([k]) => `<span><em>${k.toUpperCase()}</em>${NH.stat(k)}</span>`).join('');
    $('hud-stats').innerHTML = [
      ['AC', D.ac], ['Hit', sg(D.hit)], ['Dmg', `${D.weaponDice}${D.dmg ? sg(D.dmg) : ''}`], ['Gold', p.gold], ['Turn', G.turn],
    ].map(([k, v]) => `<span><em>${k}</em>${v}</span>`).join('');
    const chips = [];
    if (p.nutrition < 300) chips.push(p.nutrition < 0 ? ['bad', 'Fainting!'] : p.nutrition < 50 ? ['bad', 'Weak'] : p.nutrition < 150 ? ['bad', 'Hungry'] : ['warn', 'Getting hungry']);
    if (NH.burden() > 0) chips.push([NH.burden() >= 3 ? 'bad' : 'warn', NH.BURDEN[NH.burden()]]);
    if (p.nutrition > 1000) chips.push(['warn', p.nutrition > 1500 ? 'Stuffed' : 'Satiated']);
    if (p.status.stoning) chips.push(['bad', `Stoning ${p.status.stoning}`]);
    if (p.trapped) chips.push(['warn', { bear: 'Bear trap', pit: 'In a pit', web: 'In a web' }[p.trapped.kind] || 'Stuck']);
    if (NH.floating && NH.floating()) chips.push(['good', 'Floating']);
    chips.push(G.simpleCombat ? ['warn', 'Simple combat (V)'] : ['good', 'Dodging every attack (V)']);
    if (p.status.paralyzed) chips.push(['bad', 'Frozen']);
    if (p.status.confused) chips.push(['warn', 'Confused']);
    if (p.status.blind) chips.push(['warn', 'Blind']);
    if (NH.unpaidItems().length) chips.push(['warn', 'Unpaid items']);
    if (p.status.hallu) chips.push(['magic', 'Hallucinating']);
    if (p.status.stunned) chips.push(['warn', 'Stunned']);
    if (p.stuckTo) chips.push(['warn', 'Stuck']);
    if (p.punished) chips.push(['warn', 'Ball & chain']);
    if (p.status.mimicking) chips.push(['magic', 'Pretending to be gold']);
    if (p.intr && p.intr.lycan) chips.push(['bad', 'Feverish']);
    if (p.status.strangled) chips.push(['bad', 'Choking!']);
    if (p.form) chips.push(['magic', `Polymorphed: ${NH.MONSTERS[p.form].name}`]);
    if (p.status.glowHands) chips.push(['magic', 'Glowing hands']);
    if (NH.has('telepathy')) chips.push(['magic', 'Telepathic']);
    if (NH.has('float')) chips.push(['magic', 'Floating']);
    if (NH.has('invis')) chips.push(['magic', 'Invisible']);
    if (NH.has('fast')) chips.push(['magic', 'Fast']);
    if (NH.wardAt(p.x, p.y)) chips.push(['good', 'Warded']);
    const w = NH.wielded();
    chips.push(['plain', w ? `${NH.FAMILIES[NH.weaponFamily(w)].name}: ${NH.itemName(w, { article: false })}` : 'Martial arts: bare hands']);
    $('hud-chips').innerHTML = chips.map(([k, t]) => `<span class="chip ${k}">${t}</span>`).join('');
    U.onMessage();
  };
  function setBar(id, v, max) {
    $(`bar-${id}`).style.width = (max ? NH.clamp(v / max, 0, 1) * 100 : 0) + '%';
    $(`txt-${id}`).textContent = `${v} / ${max}`;
  }
  U.onMessage = () => {
    const G = NH.G; if (!G) return;
    const last = G.messages.slice(-7);
    $('log').innerHTML = last.map((m, i) => `<div class="msg ${m.kind}" style="opacity:${0.45 + 0.55 * (i + 1) / last.length}">${esc(m.text)}</div>`).join('');
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Big title across the screen when a boss shows up
  U.bossBanner = (title, sub) => {
    const b = $('banner');
    $('banner-title').textContent = title; $('banner-sub').textContent = sub || '';
    b.hidden = true; void b.offsetWidth; b.hidden = false;   // restart the animation
    clearTimeout(U._bannerT); U._bannerT = setTimeout(() => (b.hidden = true), 3300);
  };

  // ---------- Modals ----------
  function openModal(html, onKeyFn, wide) {
    const m = $('modal');
    m.innerHTML = `<div class="sheet${wide ? ' wide' : ''}">${html}</div>`; m.hidden = false; modalOpen = true;
    // Keys in a menu belong to the menu: they never reach the game (so "y" for Yes doesn't also walk you up-left).
    // Arrow keys move between the buttons and Enter picks the highlighted one (except on the direction pad and in text boxes).
    const k = (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(null); return; }
      const typing = document.activeElement && document.activeElement.tagName === 'INPUT';
      const buttons = [...m.querySelectorAll('button:not(:disabled)')];
      if (!typing && !m.querySelector('.pad') && buttons.length && /^Arrow/.test(e.key)) {
        e.preventDefault();
        const at = buttons.indexOf(document.activeElement), back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
        buttons[at < 0 ? 0 : (at + (back ? -1 : 1) + buttons.length) % buttons.length].focus();
        return;
      }
      if (!typing && e.key === 'Enter' && buttons.includes(document.activeElement)) { e.preventDefault(); document.activeElement.click(); return; }
      onKeyFn && onKeyFn(e);
    };
    let resolver;
    const close = (v) => {
      window.removeEventListener('keydown', k, true); m.hidden = true; m.innerHTML = '';
      setTimeout(() => { if (m.hidden) modalOpen = false; }, 0);   // let this key press finish before the game listens again (unless another menu opened)
      resolver && resolver(v);
    };
    { const first = m.querySelector('.yn button, .list .row, .sheet button'); if (first && !m.querySelector('input')) first.focus({ preventScroll: true }); }   // highlight the first choice
    window.addEventListener('keydown', k, true);
    m.onclick = (e) => { if (e.target === m) close(null); };
    return { el: m, close, wait: () => new Promise(r => (resolver = r)) };
  }

  // Item kinds, in the order menus list them (the bag, drop, throw, and every "which item?" menu)
  const ITEM_GROUPS = { weapon: 'Weapons', armor: 'Armor', potion: 'Potions', scroll: 'Scrolls', ring: 'Rings', amulet: 'Amulets', book: 'Spellbooks', wand: 'Wands', tool: 'Tools', gem: 'Gems & stones', food: 'Food', boulder: 'Other', statue: 'Other' };
  const groupOf = (it) => ITEM_GROUPS[NH.ITEMS[it.key].cls] || 'Other';
  const GROUP_ORDER = [...new Set([...Object.values(ITEM_GROUPS), 'Other'])];
  U.chooseItem = (prompt, filter, extras = []) => {
    if (U.preselect) { const it = U.preselect; U.preselect = null; if (filter(it)) return Promise.resolve(it); }
    const items = NH.G.player.inv.filter(filter);
    if (!items.length && !extras.length) { NH.msg("You don't have anything for that.", 'plain'); return Promise.resolve(null); }
    items.sort((a, b) => GROUP_ORDER.indexOf(groupOf(a)) - GROUP_ORDER.indexOf(groupOf(b)));   // keeps letter order inside each kind
    const grouped = new Set(items.map(groupOf)).size > 1;   // headings only help when there's more than one kind
    const opts = [...items.map(i => ({ label: NH.itemName(i), value: i, key: i.letter, worn: NH.isWornOrWielded(i), group: grouped ? groupOf(i) : null })), ...extras.map((x, n) => ({ ...x, key: n === 0 ? '-' : String(n) }))];
    return U.chooseFrom(prompt, opts);
  };
  U.chooseFrom = (prompt, opts) => {
    opts.forEach((o, n) => { if (!o.key) o.key = 'abcdefghijklmnopqrstuvwxyz'[n]; });
    const html = `<h2>${esc(prompt)}</h2><div class="list">${opts.map((o, n) => `${o.group && o.group !== (opts[n - 1] || {}).group ? `<h3>${esc(o.group)}</h3>` : ''}<button type="button" class="row" data-n="${n}"><kbd>${o.key}</kbd><span>${esc(o.label)}</span>${o.worn ? '<em>in use</em>' : ''}</button>`).join('')}</div><p class="hint">Press a letter, click, or Esc to cancel.</p>`;
    const md = openModal(html, (e) => { const n = opts.findIndex(o => o.key === e.key); if (n >= 0) { e.preventDefault(); e.stopPropagation(); md.close(opts[n].value); } });
    md.el.querySelectorAll('.row').forEach(b => b.addEventListener('click', () => md.close(opts[+b.dataset.n].value)));
    return md.wait();
  };
  U.chooseDir = (prompt, upDown) => {
    const cells = [[-1, -1, 'y'], [0, -1, 'k'], [1, -1, 'u'], [-1, 0, 'h'], [0, 0, '.'], [1, 0, 'l'], [-1, 1, 'b'], [0, 1, 'j'], [1, 1, 'n']];
    const arrows = { '-1,-1': '↖', '0,-1': '↑', '1,-1': '↗', '-1,0': '←', '0,0': '•', '1,0': '→', '-1,1': '↙', '0,1': '↓', '1,1': '↘' };
    const html = `<h2>${esc(prompt)}</h2><div class="pad">${cells.map(([x, y]) => `<button type="button" data-d="${x},${y},0">${arrows[x + ',' + y]}</button>`).join('')}</div>${upDown ? '<div class="updown"><button type="button" data-d="0,0,-1">Up &lt;</button><button type="button" data-d="0,0,1">Down &gt;</button></div>' : ''}<p class="hint">Arrow keys, numpad, or h j k l y u b n. Esc to cancel.</p>`;
    const md = openModal(html, (e) => {
      const d = NH.DIRS[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); md.close([d[0], d[1], 0]); }
      if (e.key === '.' || e.key === '5') md.close([0, 0, 0]);
      if (upDown && e.key === '>') md.close([0, 0, 1]); if (upDown && e.key === '<') md.close([0, 0, -1]);
    });
    md.el.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => md.close(b.dataset.d.split(',').map(Number))));
    return md.wait();
  };
  U.askText = (prompt, placeholder) => {
    const md = openModal(`<h2>${esc(prompt)}</h2><form id="askf"><input id="ask-input" autocomplete="off" placeholder="${esc(placeholder || '')}" maxlength="60"><button type="submit" class="primary">OK</button></form><p class="hint">Esc to cancel.</p>`, (e) => e.stopPropagation());
    const input = $('ask-input'); setTimeout(() => input.focus(), 30);
    $('askf').addEventListener('submit', (e) => { e.preventDefault(); md.close(input.value.trim() || null); });
    return md.wait();
  };
  U.confirm = (prompt) => {
    const md = openModal(`<h2>${esc(prompt)}</h2><div class="yn"><button type="button" class="primary" data-v="1">Yes <kbd>y</kbd></button><button type="button" data-v="0">No <kbd>n</kbd></button></div>`, (e) => { if (e.key === 'y') md.close(true); if (e.key === 'n') md.close(false); });
    md.el.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => md.close(b.dataset.v === '1')));
    return md.wait().then(v => !!v);
  };

  // Inventory: click an item to see what you can do with it
  U.showInventory = async () => {
    const p = NH.G.player;
    if (!p.inv.length) { NH.msg('Your bag is empty.', 'plain'); return; }
    const groups = ITEM_GROUPS;
    let html = `<h2>Your bag <small>${p.gold} gold · weight ${NH.invWeight()}/${NH.capacity()}${NH.burden() ? ' · ' + NH.BURDEN[NH.burden()] : ''}</small></h2><div class="list">`;
    const shown = new Set();
    for (const [cls, title] of Object.entries(groups)) {
      const its = p.inv.filter(i => (groups[NH.ITEMS[i.key].cls] ? NH.ITEMS[i.key].cls === cls : cls === 'boulder') && !shown.has(i.id)); if (!its.length) continue;
      its.forEach(i => shown.add(i.id));
      html += `<h3>${title}</h3>` + its.map(i => `<button type="button" class="row" data-id="${i.id}"><kbd>${i.letter}</kbd><span>${esc(NH.itemName(i))}</span>${NH.isWornOrWielded(i) ? '<em>in use</em>' : ''}</button>`).join('');
    }
    html += '</div><p class="hint">Click an item, or press its letter, to inspect or use it.</p>';
    const md = openModal(html, (e) => { const it = p.inv.find(i => i.letter === e.key); if (it) { e.preventDefault(); e.stopPropagation(); md.close(it); } });
    md.el.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => md.close(NH.invItem(+b.dataset.id))));
    const it = await md.wait();
    if (!it) return;
    const c = NH.ITEMS[it.key].cls, def = NH.ITEMS[it.key];
    const acts = [['Inspect', 'inspect']];
    if (c === 'weapon' || it.key === 'corpse') acts.push(['Wield', NH.doWield]);
    if (c === 'armor') acts.push(Object.values(p.worn).includes(it.id) ? ['Take off', NH.doTakeOff] : ['Wear', NH.doWear]);
    if (c === 'ring') acts.push(p.rings.includes(it.id) ? ['Remove', NH.doRemove] : ['Put on', NH.doPutOn]);
    if (c === 'amulet') acts.push(p.amulet === it.id ? ['Remove', NH.doRemove] : ['Put on', NH.doPutOn]);
    if (def.ammo || def.launcher) acts.push(['Fire', NH.doFire]);
    if (def.digs) acts.push(['Dig with it', NH.doApply]);
    if (c === 'potion') acts.push(['Drink', NH.doQuaff]);
    if (c === 'scroll' || c === 'book') acts.push(['Read', NH.doRead]);
    if (c === 'wand') acts.push(['Zap', NH.doZap], ['Engrave with it', NH.doEngrave]);
    if (c === 'food') acts.push(['Eat', NH.doEat]);
    if (c === 'tool' || it.key === 'creampie') acts.push(['Apply', NH.doApply]);
    if (c === 'container') acts.push(['Open', NH.doOpen]);
    if (['weapon', 'potion', 'gem'].includes(c) || it.key === 'creampie') acts.push(['Throw', NH.doThrow]);
    acts.push(['Dip', NH.doDip], ['Drop', NH.doDrop]);
    const choice = await U.chooseFrom(NH.cap(NH.itemName(it)), acts.map(([label, fn]) => ({ label, value: fn })));
    if (!choice) return;
    if (choice === 'inspect') return U.showItem(it);
    U.preselect = it;
    if (choice === NH.doQuaff || choice === NH.doEat) {
      // skip the "drink from the fountain?" / "eat the corpse here?" questions when you picked an item
      return NH.act(async () => { const f = choice === NH.doQuaff ? NH.potionFromBag : NH.eatFromBag; return f(it); });
    }
    NH.act(choice);
  };
  NH.potionFromBag = (it) => { U.preselect = null; NH.takeFromInv(it); NH.potionEffect(it.key, it.buc, it); return true; };
  NH.eatFromBag = (it) => { U.preselect = it; return NH.doEat(true); };

  // Looting a chest or box: take things out, put things in
  U.showContainer = async (c) => {
    const p = NH.G.player;
    for (;;) {
      const rows = c.contents.map((it, n) => `<button type="button" class="row" data-n="${n}"><kbd>${'abcdefghijklmnopqrstuvwxyz'[n] || '?'}</kbd><span>${esc(NH.itemName(it))}</span><em>weight ${NH.weight(it)}</em></button>`).join('');
      const md = openModal(`<h2>${esc(NH.cap(NH.ITEMS[c.key].name))} <small>${c.contents.length} item${c.contents.length === 1 ? '' : 's'}</small></h2>
        <div class="list">${rows || '<p class="hint">It is empty.</p>'}</div>
        <div class="btnrow">${c.contents.length ? '<button type="button" id="takeall">Take everything</button>' : ''}<button type="button" id="putin">Put something in</button><button type="button" id="done">Done</button></div>
        <p class="hint">Click an item (or press its letter) to take it. You are carrying ${NH.invWeight()} of ${NH.capacity()}.</p>`,
        (e) => { const n = 'abcdefghijklmnopqrstuvwxyz'.indexOf(e.key); if (n >= 0 && c.contents[n]) { e.preventDefault(); e.stopPropagation(); md.close(c.contents[n]); } });
      md.el.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => md.close(c.contents[+b.dataset.n])));
      if ($('takeall')) $('takeall').onclick = () => md.close('all');
      $('putin').onclick = () => md.close('put');
      $('done').onclick = () => md.close(null);
      const v = await md.wait();
      if (!v) break;
      if (v === 'all') { for (const it of c.contents.slice()) if (!(await NH.takeOut(c, it))) break; }
      else if (v === 'put') {
        const it = await U.chooseItem(`Put what into the ${NH.ITEMS[c.key].name}?`, i => i.id !== c.id && !NH.isWornOrWielded(i));
        if (it) NH.putIn(c, it);
      } else await NH.takeOut(c, v);
      NH.refresh();
    }
  };

  // Inspect: everything you know about one item
  U.showItem = (it) => {
    const rows = NH.describeItem(it).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
    return openModal(`<h2>${esc(NH.cap(NH.itemName(it)))}${NH.isWornOrWielded(it) ? ' <small>in use</small>' : ''}</h2><table>${rows}</table><p class="hint">Esc or click outside to close.</p>`).wait();
  };

  // Character sheet: every number about your hero in one place
  U.showSheet = () => {
    const G = NH.G, p = G.player, D = NH.derived(), sg = (n) => (n >= 0 ? '+' : '') + n;
    const tr = (a, b, c) => `<tr><td>${a}</td><td class="num">${b}</td>${c !== undefined ? `<td><small>${c}</small></td>` : ''}</tr>`;
    const next = NH.XP_LEVELS[p.lvl];
    const hero = [
      tr('Level', p.lvl, `Max level is ${NH.XP_LEVELS.length - 1}.`),
      tr('Experience', p.xp, next ? `${next - p.xp} more XP to reach level ${p.lvl + 1} (at ${next}).` : 'You are as experienced as a hero can be!'),
      tr('Hit points', `${Math.max(0, p.hp)} / ${p.maxHp}`, 'Hit 0 and you die.'),
      tr('Power', `${p.pw} / ${p.maxPw}`, 'Spent on spells.'),
      tr('Load', `${NH.invWeight()} / ${NH.capacity()}`, `${NH.BURDEN[NH.burden()]}. You can carry ${NH.capacity()} before slowing down (from Strength and Toughness).`),
      tr('Hunger', p.nutrition, p.nutrition < 50 ? 'Weak from hunger! Eat now.' : p.nutrition < 150 ? 'Hungry. Eat something soon.' : p.nutrition > 1500 ? 'Stuffed! Eating more could make you choke.' : p.nutrition > 1000 ? 'Satiated. Very full.' : 'Not hungry.'),
    ].join('');
    const abil = NH.ABILITIES.map(([k, name, what]) => tr(name, `${NH.stat(k)} <small>(${sg(NH.mod(NH.stat(k)))}) max ${NH.statCap(k)}</small>`, `${what}${NH.stat(k) !== p.stats[k] ? ` <b>(gear: ${sg(NH.stat(k) - p.stats[k])})</b>` : ''}`)).join('');
    const combat = [
      ['Armor class', D.ac, 'Lower is better. Armor, rings and Agility.'],
      ['To-hit bonus', sg(D.hit), 'Level + Agility + weapon enchantment + luck.'],
      ['Weapon damage', `${D.weaponDice} ${sg(D.dmg)}`, 'Weapon dice plus Strength.'],
      ['Spell bonus', sg(D.spell), 'Extra damage on attack spells and extra healing, from Power.'],
      ['Spell to-hit', sg(D.spellHit), 'Level + Power + luck. Spells aim with your mind, not your hands.'],
      ['Spell failure', D.spellFail + '%', 'Chance a spell fizzles. Lower with more Power and level. Heavy metal body armor makes it worse.'],
      ['Mental defense', D.mentalDef + '%', 'Chance to shrug off confusion, sleep, paralysis, hallucination, amnesia.'],
      ['Reflex window', '×' + D.reflex.toFixed(2), 'Size of attack minigame timing windows, from Prowess.'],
      ['Dodge speed', '×' + D.dodge.toFixed(2), 'How fast you move in the dodge box, from Agility.'],
      ['Poison resistance', D.poisonRes + '%', 'From Toughness.'],
      ['Healing', `1 HP / ${D.regen} turns`, 'Level and Toughness.'],
    ].map(([a, b, c]) => tr(a, b, c)).join('');
    // what you are wearing and holding
    const slot = (label, id) => { const it = id ? NH.invItem(id) : null; return tr(label, it ? esc(NH.itemName(it, { article: false })) : '<small>nothing</small>'); };
    const w = NH.wielded();
    const gear = [
      tr('Weapon', w ? esc(NH.itemName(w, { article: false })) : '<small>bare hands</small>', `${NH.FAMILIES[NH.weaponFamily(w)].name} minigame`),
      ...['body', 'cloak', 'head', 'hands', 'shield', 'feet'].map(k => slot({ body: 'Body armor', cloak: 'Cloak', head: 'Helmet', hands: 'Gloves', shield: 'Shield', feet: 'Boots' }[k], p.worn[k])),
      slot('Left ring', p.rings[0]), slot('Right ring', p.rings[1]), slot('Amulet', p.amulet),
    ].join('');
    const body = Object.keys(p.intr || {}).filter(k => p.intr[k] && NH.PROPS[k]).map(k => NH.PROPS[k]);
    const gearPow = Object.keys(NH.PROPS).filter(k => NH.has(k) && !(p.intr || {})[k]).map(k => NH.PROPS[k]);
    const extras = [];
    if (p.intr && p.intr.lycan) extras.push(`<b>Lycanthropy:</b> you were bitten by a ${NH.MONSTERS[p.intr.lycan] ? NH.MONSTERS[p.intr.lycan].name : 'were-creature'}. Pray or eat wolfsbane to cure it.`);
    if (p.form) extras.push(`<b>Polymorphed</b> into ${NH.an(NH.MONSTERS[p.form].name)} for about ${p.formTurns} more turns.`);
    if (p.punished) extras.push('<b>Ball and chain:</b> you drag a heavy iron ball.');
    const powers = `<p class="hint" style="margin-top:4px">${body.length ? `<b>From your body:</b> ${body.join(', ')}.` : 'No body powers yet. Eating certain corpses can give you some!'}${gearPow.length ? `<br><b>From gear and magic:</b> ${gearPow.join(', ')}.` : ''}${extras.length ? '<br>' + extras.join('<br>') : ''}</p>`;
    const luckWord = p.luck > 5 ? 'very lucky' : p.luck > 0 ? 'lucky' : p.luck < -5 ? 'cursed by fate' : p.luck < 0 ? 'unlucky' : 'normal';
    const prayWord = p.godAnger > 0 ? `${NH.GOD} is angry with you (${p.godAnger}).` : p.prayerTimeout < 100 ? 'Safe to pray if you are in trouble.' : p.prayerTimeout < 200 ? 'Only pray if you are in big trouble.' : 'Too soon to pray. Wait a while.';
    const tier = NH.TIERS[NH.tierOf(G.depth)];
    const world = [
      tr('Floor', `${G.depth} / ${NH.DUNGEON_DEPTH}`, NH.cap(tier.name)),
      tr('Turns', G.turn), tr('Monsters slain', p.kills), tr('Gold', p.gold),
      tr('Bosses beaten', `${G.bossesBeaten || 0} / 5`, 'A boss waits on every 5th floor.'),
      tr('God', NH.GOD, `${NH.alignWord(p.alignRec ?? 10)} ${(NH.ALIGNS[p.align] || '').toLowerCase()} (standing ${p.alignRec ?? 10}). Killing peaceful creatures angers your god.`),
      tr('Skill slots', p.skillSlots || 0, 'Press X to see and train your skills.'),
      tr('Luck', p.luck, luckWord), tr('Prayer', p.prayerTimeout, prayWord),
      ...NH.lvl().monsters.filter(m => m.pet && m.hp > 0).map(m => tr('Pet', `${m.named ? esc(m.named) + ', ' : ''}${NH.MONSTERS[m.key].name}`, `HP ${m.hp}/${m.maxHp}, ${m.kills || 0} kills. Tameness ${m.tame ?? 10}/20, fetching skill ${m.apport ?? 10}${G.turn > (m.fedUntil ?? 1e9) ? ', <b>hungry</b>' : ''}.${NH.MONSTERS[m.key].grows ? ` ${Math.max(0, NH.MONSTERS[m.key].growXp - (m.petXp || 0))} more training to grow up.` : ''}`)),
      tr('Spells known', p.spells.length ? p.spells.map(k => NH.SPELLS[k] ? NH.SPELLS[k].name : k).join(', ') : 'none'),
    ].join('');
    const who = `${NH.cap(p.gender || '')} ${NH.RACES[p.race || 'human'].adj} ${NH.CLASSES[p.cls].name}, ${NH.ALIGNS[p.align] || ''}. Rank: ${NH.rankTitle(p)}.`;
    openModal(`<h2>${esc(p.name)} the ${NH.rankTitle(p)} <small>Level ${p.lvl}</small></h2><p class="hint" style="margin:-6px 0 6px">${who}</p>
      <div class="cols"><div><h3>Hero</h3><table>${hero}</table><h3>Abilities</h3><table>${abil}</table></div>
      <div><h3>Equipment</h3><table>${gear}</table><h3>Journey</h3><table>${world}</table></div></div>
      <h3>Combat numbers</h3><table>${combat}</table><h3>Powers</h3>${powers}
      <p class="hint">Abilities grow when you use them: fight for Strength, dodge for Agility, eat well for Toughness, learn spells for Power, cast and pray for Spirit, land perfect hits for Prowess. Open your bag (i) and pick Inspect to learn about any item.</p>`, null, true).wait();
  };

  // ---------- Saving and loading ----------
  const when = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const slotRows = (mode) => Array.from({ length: NH.SLOTS }, (_, i) => {
    const n = i + 1, d = NH.readSlot(n);
    return `<div class="slotrow"><button type="button" class="row" data-slot="${n}" ${mode === 'load' && !d ? 'disabled' : ''}><kbd>${n}</kbd><span>${d ? `${esc(d.summary)}<br><small>Saved ${when(d.savedAt)}</small>` : '<small>Empty slot</small>'}</span></button>${d ? `<button type="button" class="del" data-del="${n}" title="Delete this save">✕</button>` : ''}</div>`;
  }).join('');
  U.showSaveMenu = () => {
    const html = `<h2>Save your game</h2><p class="hint" style="margin-top:0">The game also autosaves as you play. Save slots are kept even if your hero dies, so you can go back.</p><div class="list">${slotRows('save')}</div>
      <div class="btnrow"><button type="button" id="exp">Get a save code</button></div><div id="codebox"></div><p class="hint">Press 1, 2 or 3, or Esc to close.</p>`;
    const doSave = (n) => {
      const ok = NH.saveSlot(n);
      NH.msg(ok ? `Game saved to slot ${n}.` : 'Could not save. Your browser may be blocking storage. Try a save code instead.', ok ? 'good' : 'bad');
      md.close(null);
    };
    const md = openModal(html, (e) => { if (/^[1-9]$/.test(e.key) && +e.key <= NH.SLOTS) { e.preventDefault(); doSave(+e.key); } });
    md.el.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => doSave(+b.dataset.slot)));
    md.el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { NH.clearSlot(+b.dataset.del); md.close(null); U.showSaveMenu(); }));
    $('exp').onclick = () => {
      $('codebox').innerHTML = `<p class="hint">Copy this code and keep it somewhere safe. Paste it into "Load a save code" on the title screen to continue.</p><textarea readonly id="codetext"></textarea>`;
      const ta = $('codetext'); ta.value = NH.exportSave(); ta.focus(); ta.select();
    };
    return md.wait();
  };
  U.showLoadMenu = () => {
    const html = `<h2>Load a game</h2><div class="list">${slotRows('load')}</div>
      <h3>Load a save code</h3><textarea id="codein" placeholder="Paste a save code here"></textarea><div class="btnrow"><button type="button" id="imp">Load code</button></div><p class="hint" id="loadmsg">Esc to go back.</p>`;
    const md = openModal(html, (e) => e.stopPropagation());
    const start = (G) => { md.close(null); $('title').hidden = true; NH.resumeGame(G); };
    md.el.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => { const d = NH.readSlot(+b.dataset.slot); if (d) start(d.game); }));
    md.el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { NH.clearSlot(+b.dataset.del); md.close(null); U.showLoadMenu(); }));
    $('imp').onclick = () => { const G = NH.importSave($('codein').value); if (G) start(G); else $('loadmsg').textContent = "That code doesn't look right. Make sure you copied all of it."; };
    return md.wait();
  };

  U.showHelp = () => {
    const rows = [
      ['Move / attack', 'Arrow keys, numpad, or h j k l y u b n (diagonals: y u b n). Or click a tile to walk there.'],
      ['Attack minigames', 'Swords: tap when the rings meet. Smashing: hold, release in gold. Spells and wands: tap on the bullseye. Stronger weapons are harder to use!'],
      ['Dodging', 'New monsters and monsters at your level or higher make you dodge. Move with arrows/WASD or drag. A shield lets you block with SPACE.'],
      ['The ward', `Engrave (E) the word ${NH.WARD_WORD} in the dust and most monsters won't melee you. Fighting smudges it. Burn it with a wand of fire to make it permanent.`],
      ['Altars', 'Drop items on an altar to see if they are blessed or cursed. Offer (O) fresh corpses. Pray (p) when in big trouble, but not too often.'],
      ['Fountains & sinks', 'Drink (q), dip (D), kick (K). Drop rings into sinks to learn what they do. Fountains sometimes grant wishes...'],
      ['Your hero', 'Pick a role, race, alignment and gender, then spend points on your abilities. After that they only grow by using them. Each level gives a skill slot: practice weapons and spells, then press X to train them. Spells come from spellbooks.'],
      ['Abilities', 'Strength (damage), Toughness (HP, healing), Agility (to-hit, AC, dodge speed), Power (spells), Spirit (resist mind effects), Prowess (wider minigame timing). Press C for details.'],
      ['Throwing & tools', 'Throw (t) daggers for a rhythm minigame, or potions and cream pies at monsters. Apply (a) bags, stethoscopes and pies.'],
      ['Shops', 'Pick up an item to buy it, then Pay ($) before you leave. Drop your own items to sell them. Never anger a shopkeeper: they are far stronger than you. A clever pet might fetch things out of a shop for you, though...'],
      ['Rings & scrolls', 'There are 30 kinds of rings and 23 kinds of scrolls, and each game they look different. Drop a ring in a sink or read a scroll to find out what it does. Some are terrible!'],
      ['Corpses', 'Almost every monster does something when eaten: newts give magic, floating eyes give telepathy, fire ants can make you fireproof. Some are poisonous, and some are very, very bad ideas.'],
      ['Traps', 'Every floor hides traps: pits, bear traps, arrow traps, trap doors, teleporters and more. Press s to search the squares around you. Found traps show on the floor, and click-to-walk goes around them. Floating (levitation) carries you over traps, but you can\'t pick things up while floating.'],
      ['Chests', 'Stand on a chest or large box and press o to open it. Locked ones need a key, lock pick or credit card, or force them with your weapon, or kick them (K). Watch out for traps... and mimics!'],
      ['Weight', 'Everything has weight. Carry more than your Strength and Toughness allow and you become Burdened, then Stressed (no healing, can\'t climb stairs), Strained, Overtaxed, and finally Overloaded (can\'t move).'],
      ['Boulders', 'Walk into a boulder to push it. Force bolts and wands of digging or striking smash them.'],
      ['Experiment', 'Almost everything interacts with everything. Kick things, dip things, eat odd corpses, write on the floor. Some of it is a terrible idea.'],
      ['Saving', 'The game autosaves. Press S to save into one of 3 slots, which are kept even if you die. You can also get a save code to copy somewhere safe, then load it from the title screen.'],
      ['Bosses', 'Every 5th floor has a boss. The stairs down are sealed until it falls, and it drops great loot.'],
      ['Inspect', 'Open your bag (i), click an item and pick Inspect to see everything you know about it.'],
      ['Pets', 'A stray little dog lives somewhere on the first floors. Throw it food (t) to make it your friend. Pets grow up by fighting, and need to eat: they love meat (corpses, tripe). Throwing a treat makes them tamer; kicking them or leaving them alone on another floor makes them less tame. Pets fetch things and drop them near you. Throw a treat right after a drop and they get much better at fetching. Anything a pet carries out of a shop is free!'],
      ['Food', 'Eat when Hungry, but not too much: eating while Stuffed can make you choke. Tins never rot. A tin opener opens them fast, and a tinning kit turns a corpse into a tin.'],
      ['Spellbooks', 'Read (r) a spellbook to learn its spell, then cast it (Z). Hard books can go badly wrong if your Power and level are low.'],
      ['Goal', `Find the Shimmering Amulet on floor ${NH.DUNGEON_DEPTH}. Watch out for what guards it.`],
    ];
    const md = openModal(`<h2>How to play</h2><div class="help">${rows.map(([a, b]) => `<div><b>${a}</b><p>${b}</p></div>`).join('')}</div><div class="keys">${ACTIONS.map(a => `<span><kbd>${a.key}</kbd>${a.label}</span>`).join('')}</div><p class="hint">Esc or click outside to close.</p>`);
    md.wait();
  };

  U.showEnd = (o) => {
    const el = $('end');
    el.innerHTML = `<div class="sheet end ${o.won ? 'won' : 'lost'}">
      <h1>${o.won ? 'Victory!' : 'Rest in peace'}</h1>
      <p class="epitaph">${o.won ? `${esc(NH.G.player.name)} claimed the Shimmering Amulet.` : `${esc(NH.G.player.name)} the ${NH.RACES[NH.G.player.race || 'human'].adj} ${NH.CLASSES[NH.G.player.cls].name}<br>${esc(o.cause)}<br>on floor ${o.depth}`}</p>
      <div class="endstats"><span><em>Level</em>${o.lvl}</span><span><em>Turns</em>${o.turn}</span><span><em>Kills</em>${o.kills}</span><span><em>Gold</em>${o.gold}</span></div>
      <button type="button" class="primary" id="again">Play again</button></div>`;
    el.hidden = false;
    $('again').onclick = () => { el.hidden = true; U.showTitle(); };
  };

  // ---------- Title screen ----------
  // Character creation: role, race, alignment, gender, name. Abilities use point buy.
  U.showTitle = () => {
    const t = $('title'); t.hidden = false;
    const save = NH.loadSave();
    const pick = { role: 'warrior', race: 'human', align: 'lawful', gender: 'female' };
    let stats = null, statsFor = '';
    const fix = () => {   // keep the choices legal, like the classic game does
      if (!NH.validCombo(pick.role, pick.race, pick.align)) pick.align = NH.CLASSES[pick.role].aligns.find(a => NH.RACES[pick.race].aligns.includes(a));
    };
    const chip = (group, key, label, ok) => `<button type="button" class="chipbtn ${pick[group] === key ? 'on' : ''}" data-g="${group}" data-k="${key}" ${ok ? '' : 'disabled'}>${label}</button>`;
    const draw = () => {
      fix();
      const R = NH.CLASSES[pick.role], RA = NH.RACES[pick.race];
      // point buy: reset to the suggested spread whenever role or race changes
      if (statsFor !== pick.role + pick.race) { stats = NH.suggestStats(pick.role, pick.race); statsFor = pick.role + pick.race; }
      const base = NH.statBase(pick.role, pick.race), left = NH.pointsLeft(pick.role, pick.race, stats);
      t.querySelector('.classes').innerHTML = Object.keys(NH.CLASSES).map(k => `<button type="button" class="cls ${k === pick.role ? 'on' : ''}" data-cls="${k}"><b>${NH.CLASSES[k].name}</b><span>${NH.CLASSES[k].blurb}</span></button>`).join('');
      t.querySelector('.picks').innerHTML = `
        <div><em>Race</em>${Object.keys(NH.RACES).map(k => chip('race', k, NH.RACES[k].name, true)).join('')}</div>
        <div><em>Alignment</em>${Object.keys(NH.ALIGNS).map(k => chip('align', k, NH.ALIGNS[k], true)).join('')}</div>
        <div><em>Gender</em>${chip('gender', 'female', 'Female', true)}${chip('gender', 'male', 'Male', true)}</div>
        <p class="hint" style="margin:4px 0 0">${esc(RA.blurb)} You will serve ${NH.GODS[pick.align]}.</p>
        <div class="buy"><em>Abilities</em><span class="left ${left ? '' : 'done'}">${left} point${left === 1 ? '' : 's'} left</span><button type="button" class="chipbtn" id="sugg">Suggested</button><button type="button" class="chipbtn" id="clr">Clear</button></div>
        <div class="buygrid">${NH.ABILITIES.map(([k, name, what]) => `<div class="buyrow" title="${esc(what)}"><b>${name}</b><button type="button" class="pm" data-s="${k}" data-d="-1" ${stats[k] <= base[k] ? 'disabled' : ''}>−</button><span class="val">${stats[k]}</span><button type="button" class="pm" data-s="${k}" data-d="1" ${stats[k] >= NH.statBuyMax(pick.race, k) || left <= 0 ? 'disabled' : ''}>+</button><small>${esc(what)}</small></div>`).join('')}</div>
        <p class="hint" style="margin:2px 0 0">Spend your points, up to 18 (some races have lower limits). Any points you leave are spent for you when you start. After that, abilities grow only by using them.</p>`;
      t.querySelectorAll('.pm').forEach(b => b.onclick = () => { stats[b.dataset.s] += +b.dataset.d; draw(); });
      $('sugg').onclick = () => { stats = NH.suggestStats(pick.role, pick.race); draw(); };
      $('clr').onclick = () => { stats = NH.statBase(pick.role, pick.race); draw(); };
      // The button always works. Leftover points get spent for you when you start (see start below).
      const go = t.querySelector('#startf .primary'); if (go) { go.disabled = false; go.textContent = 'New game'; go.title = left > 0 ? `Your ${left} unspent point${left === 1 ? '' : 's'} will be spent for you` : ''; }
      t.querySelectorAll('.cls').forEach(b => b.onclick = () => { pick.role = b.dataset.cls; draw(); });
      t.querySelectorAll('.chipbtn[data-g]').forEach(b => b.onclick = () => { pick[b.dataset.g] = b.dataset.k; draw(); });
    };
    t.innerHTML = `<div class="title-inner">
      <p class="eyebrow">A love letter to a classic</p>
      <h1>New Hack</h1>
      <p class="tag">Descend 25 floors. Defeat five guardians. Find the Shimmering Amulet. Expect the unexpected.</p>
      <div class="classes"></div>
      <div class="picks"></div>
      <form id="startf"><input id="hero-name" placeholder="Hero name" maxlength="20" autocomplete="off" value="${esc((save && save.player.name) || '')}"><button type="submit" class="primary">New game</button><button type="button" id="randh">Random hero</button>${save && !save.over ? '<button type="button" id="cont">Continue</button>' : ''}<button type="button" id="loadg">Load</button></form>
      <p class="hint">Build 0.6.18 · Works best with a keyboard. Press ? in game for controls.${NH.FUN_EDITED ? ' · <b style="color:var(--gold)">Using your edited fun file</b>' : ''}${window.top === window ? ' · <a href="editor.html" target="_blank" style="color:var(--gold)">Fun File Editor</a>' : ''}</p></div>`;
    draw();
    const start = () => {
      if (NH.pointsLeft(pick.role, pick.race, stats) > 0) stats = NH.suggestStats(pick.role, pick.race, false, stats);   // finish spending leftovers
      t.hidden = true; NH.clearSave(); NH.newGame(pick.role, $('hero-name').value.trim() || 'Adventurer', { race: pick.race, align: pick.align, gender: pick.gender, stats }); NH.refresh(); NH.save(); };
    $('startf').onsubmit = (e) => { e.preventDefault(); start(); };
    // Also start on a plain click, in case the page is somewhere that blocks form submits.
    t.querySelector('#startf .primary').onclick = (e) => { e.preventDefault(); start(); };
    $('randh').onclick = () => {
      pick.role = NH.pick(Object.keys(NH.CLASSES));
      pick.race = NH.pick(Object.keys(NH.RACES));
      pick.align = NH.pick(Object.keys(NH.ALIGNS));
      pick.gender = NH.pick(['female', 'male']);
      stats = NH.suggestStats(pick.role, pick.race, true); statsFor = pick.role + pick.race;
      draw();
    };
    const c = $('cont'); if (c) c.onclick = () => { t.hidden = true; NH.resumeGame(save); };
    $('loadg').onclick = () => U.showLoadMenu();
  };

  // Skills: see how good you are with each weapon family and spell school, and train them
  U.showSkills = () => {
    const p = NH.G.player;
    const row = (k) => {
      const s = p.skills[k], name = (NH.FAMILIES[k] || { name: NH.SCHOOLS[k] }).name;
      const need = NH.practiceNeeded(s.lvl);
      const status = s.lvl === 0 ? 'Your role can never learn this.' : s.lvl >= s.max ? (s.max === 1 ? "Your role can't improve this." : 'As good as your role can ever get!') : `Practice ${Math.min(s.practice, need)}/${need}, costs ${NH.slotCost(s.lvl)} slot${NH.slotCost(s.lvl) > 1 ? 's' : ''}. Best: ${NH.SKILL_NAMES[s.max]}.`;
      return `<tr><td>${name}</td><td class="num">${NH.SKILL_NAMES[s.lvl]}</td><td><small>${status}</small></td><td>${NH.canAdvance(k) ? `<button type="button" class="primary small" data-adv="${k}">Train</button>` : ''}</td></tr>`;
    };
    const wk = Object.keys(NH.FAMILIES), sk = Object.keys(NH.SCHOOLS);
    const md = openModal(`<h2>Skills <small>${p.skillSlots || 0} slot${p.skillSlots === 1 ? '' : 's'} to spend</small></h2>
      <p class="hint" style="margin-top:0">Use a weapon or spell to practice it. Each level up gives you a slot. When you've practiced enough, spend slots to train. Skill adds to-hit, damage and fewer spell failures. In the attack minigames it's your skill versus the weapon's power: each skill level makes the minigame easier, and a stronger weapon makes it harder. Inspect a weapon to see how hard it is for you.</p>
      <h3>Weapons</h3><table>${wk.map(row).join('')}</table><h3>Spells</h3><table>${sk.map(row).join('')}</table>`, null, true);
    md.el.querySelectorAll('[data-adv]').forEach(b => b.addEventListener('click', () => { NH.advanceSkill(b.dataset.adv); md.close(null); NH.refresh(); U.showSkills(); }));
    return md.wait();
  };
})();
