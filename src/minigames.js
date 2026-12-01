// =============================================================
// minigames.js — the combat minigames.
//   Attack:  ring (Swords), charge (Smashing), reticle (Projectiles & bolt spells)
//   Defense: the battle box where you dodge bullets
// `difficulty` goes from 0 (plain dagger) to 1 (legendary weapon).
// Stronger weapons = smaller targets and faster timing, but bigger hits.
// =============================================================
window.NH = window.NH || {};
NH.mini = { active: false };

(() => {
  const lerp = (a, b, t) => a + (b - a) * t;
  let canvas, ctx, W = 520, H = 380;

  function setup() {
    if (canvas) return;
    canvas = document.getElementById('mini');
    ctx = canvas.getContext('2d');
  }
  function show() {
    setup();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const maxW = Math.min(520, window.innerWidth - 24);
    W = maxW; H = Math.round(maxW * 0.73);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas.hidden = false; NH.mini.active = true;
    canvas.focus && canvas.focus();
  }
  function hide() { canvas.hidden = true; NH.mini.active = false; }

  // shared drawing helpers
  function panel(title, sub) {
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(14,22,44,0.94)'); g.addColorStop(1, 'rgba(30,14,40,0.94)');
    ctx.fillStyle = g; roundRect(0, 0, W, H, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(232,196,120,0.8)'; ctx.lineWidth = 1.5; roundRect(1, 1, W - 2, H - 2, 18); ctx.stroke();
    ctx.fillStyle = '#f3dca2'; ctx.font = '600 17px "Marcellus", Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(title, W / 2, 30);
    if (sub) { ctx.fillStyle = 'rgba(220,226,255,0.7)'; ctx.font = '13px "Nunito Sans", system-ui, sans-serif'; ctx.fillText(sub, W / 2, 50); }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function hint(text) { ctx.fillStyle = 'rgba(220,226,255,0.65)'; ctx.font = '12px "Nunito Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(text, W / 2, H - 16); }
  function stars(d) { const n = 1 + Math.round(d * 4); return '★'.repeat(n) + '☆'.repeat(5 - n); }
  const RESULT = { perfect: ['PERFECT!', '#ffe27a'], good: ['GOOD', '#8ff0c0'], ok: ['OK', '#b8c4ff'], miss: ['MISS', '#ff7a8a'] };
  function resultText(score) {
    const [t, c] = RESULT[score];
    ctx.save(); ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.font = '700 34px "Marcellus", Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(t, W / 2, H / 2 + 12); ctx.restore();
  }

  // Input: press = Space / Enter / click / tap. Hold for the charge game.
  function bindPress(onDown, onUp) {
    const kd = (e) => { if (e.repeat) { e.preventDefault(); return; } if ([' ', 'Enter', 'f', 'F'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); onDown(); } };
    const ku = (e) => { if ([' ', 'Enter', 'f', 'F'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); onUp && onUp(); } };
    const pd = (e) => { e.preventDefault(); onDown(); };
    const pu = (e) => { e.preventDefault(); onUp && onUp(); };
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    canvas.addEventListener('pointerdown', pd); window.addEventListener('pointerup', pu);
    return () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); canvas.removeEventListener('pointerdown', pd); window.removeEventListener('pointerup', pu); };
  }

  // ---------------- ATTACK ----------------
  NH.mini.attack = ({ game, difficulty = 0, title = 'Attack', target = '', reflex = 1, notes = 1, power = null, skill = null }) => new Promise((resolve) => {
    show();
    const d = NH.clamp(difficulty, 0, 1);
    const rx = reflex; // Prowess: bigger number = wider timing windows
    // the subtitle shows the matchup: weapon power vs your skill = how hard this is
    const sub = skill && power != null
      ? `vs ${target}   ·   power ${stars(power)} vs your ${NH.SKILL_NAMES[NH.skillLvl(skill)]} skill   ·   difficulty ${stars(d)}`
      : `vs ${target}   ·   difficulty ${stars(d)}`;
    let start = performance.now(), done = null, doneAt = 0;
    let pressed = false, pressAt = 0, charge = 0;
    const finish = (score) => { if (done) return; done = score; doneAt = performance.now(); };

    // ring game numbers
    const R0 = Math.min(150, H * 0.38), Rt = 44, T = lerp(1300, 620, d), tol = lerp(16, 5, d) * rx;
    // charge game numbers
    const fillT = lerp(950, 420, d), zoneC = 0.78, zoneW = lerp(0.24, 0.07, d) * rx;
    // reticle game numbers
    const A = 70, omega = lerp(2.0, 5.2, d) / rx, rb = lerp(28, 9, d) * rx, phase = Math.random() * 6;
    // thrust game (Polearms): a spear tip slides out and back; stop it in the target window
    const thrustT = lerp(1100, 520, d), tZoneW = lerp(0.16, 0.05, d) * rx, tZoneC = 0.86;
    // combo game (Martial arts): type the arrow sequence before time runs out
    const ARROWS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'], GLYPH = { ArrowUp: '↑', ArrowRight: '→', ArrowDown: '↓', ArrowLeft: '←' };
    const combo = Array.from({ length: 3 + Math.round(d * 3) }, () => NH.pick(ARROWS)); let comboAt = 0, comboErr = 0;
    const comboT = lerp(2600, 1700, d) * rx;
    // rhythm game (Throwables): one beat per thrown item
    const beatGap = 420, beatTravel = lerp(1000, 650, d), hitX = 0.25, beatTol = lerp(70, 35, d) * rx;
    const beats = Array.from({ length: Math.max(1, notes) }, (_, i) => ({ at: 500 + i * beatGap, score: null }));
    let ret = { x: 0, y: 0 };

    const unbind = bindPress(() => {
      if (done) return;
      const t = performance.now() - start;
      if (game === 'ring') {
        const r = R0 * (1 - t / T); const err = Math.abs(r - Rt);
        finish(err < tol * 0.4 ? 'perfect' : err < tol ? 'good' : err < tol * 2 ? 'ok' : 'miss');
      } else if (game === 'charge') { if (!pressed) { pressed = true; pressAt = performance.now(); } }
      else if (game === 'thrust') {
        const k = (t % (thrustT * 2)) / thrustT, pos = k <= 1 ? k : 2 - k; const off = Math.abs(pos - tZoneC);
        finish(off < tZoneW * 0.3 ? 'perfect' : off < tZoneW ? 'good' : off < tZoneW * 1.8 ? 'ok' : 'miss');
      } else if (game === 'rhythm') {
        const b = beats.find(b => b.score === null); if (!b) return;
        const err = Math.abs(t - (b.at + beatTravel));
        b.score = err < beatTol * 0.4 ? 'perfect' : err < beatTol ? 'good' : err < beatTol * 2 ? 'ok' : 'miss';
        if (beats.every(b => b.score)) finish(bestOf(beats));
      }
      else if (game === 'reticle') {
        const dist = Math.hypot(ret.x, ret.y);
        finish(dist < rb * 0.45 ? 'perfect' : dist < rb ? 'good' : dist < rb * 1.8 ? 'ok' : 'miss');
      }
    }, () => {
      if (done || game !== 'charge' || !pressed) return;
      const off = Math.abs(charge - zoneC);
      finish(off < zoneW * 0.2 ? 'perfect' : off < zoneW / 2 ? 'good' : off < zoneW ? 'ok' : 'miss');
    });

    // martial arts listens for arrow keys (and on-screen arrow taps)
    const comboKey = (e) => {
      if (game !== 'combo' || done) return;
      if (!ARROWS.includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      if (e.key === combo[comboAt]) comboAt++; else comboErr++;
      if (comboAt >= combo.length) { const t = performance.now() - start; finish(comboErr === 0 && t < comboT * 0.6 ? 'perfect' : comboErr === 0 ? 'good' : comboErr <= 1 ? 'ok' : 'miss'); }
    };
    const comboTap = (e) => {
      if (game !== 'combo' || done) return;
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const btn = comboButtons().find(b => Math.abs(x - b.x) < 26 && Math.abs(y - b.y) < 26);
      if (btn) comboKey({ key: btn.key, preventDefault() {}, stopPropagation() {} });
    };
    const comboButtons = () => ARROWS.map((k, i) => ({ key: k, x: W / 2 + (i - 1.5) * 64, y: H - 64 }));
    window.addEventListener('keydown', comboKey, true); canvas.addEventListener('pointerdown', comboTap);
    const unbindCombo = () => { window.removeEventListener('keydown', comboKey, true); canvas.removeEventListener('pointerdown', comboTap); };
    const bestOf = (bs) => bs.map(b => b.score);

    function frame(now) {
      const t = now - start;
      panel(title, sub);
      const cx = W / 2, cy = H / 2 + 14;
      if (game === 'ring') {
        const r = Math.max(0, R0 * (1 - t / T));
        if (!done && r <= 0.5) finish('miss');
        // target circle
        ctx.save();
        ctx.strokeStyle = 'rgba(255,226,140,0.95)'; ctx.lineWidth = 3; ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(cx, cy, Rt, 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,226,140,0.25)'; ctx.lineWidth = tol * 2; ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.arc(cx, cy, Rt, 0, 7); ctx.stroke();
        // shrinking ring
        ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2.5; ctx.shadowColor = '#7fd8ff'; ctx.shadowBlur = 16;
        if (!done) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }
        ctx.restore();
        drawBlade(cx, cy);
        hint('Press SPACE or tap when the blue ring meets the gold ring');
      } else if (game === 'charge') {
        if (pressed && !done) {
          charge = (now - pressAt) / fillT; charge = charge * charge * 0.35 + charge * 0.65;
          if (charge >= 1) { charge = 1; finish('miss'); }
        }
        if (!pressed && !done && t > 3000) finish('miss');
        const bx = W * 0.2, bw = W * 0.6, by = cy - 14, bh = 28;
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; roundRect(bx, by, bw, bh, 14); ctx.fill();
        // sweet zone
        ctx.fillStyle = 'rgba(255,210,110,0.35)'; ctx.fillRect(bx + bw * (zoneC - zoneW), by, bw * zoneW * 2, bh);
        ctx.fillStyle = 'rgba(255,226,122,0.9)'; ctx.fillRect(bx + bw * (zoneC - zoneW * 0.2), by, bw * zoneW * 0.4, bh);
        // fill
        const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0); grad.addColorStop(0, '#5a7dff'); grad.addColorStop(1, '#ff6a8a');
        ctx.fillStyle = grad; roundRect(bx, by + 6, Math.max(4, bw * charge), bh - 12, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(232,196,120,0.8)'; ctx.lineWidth = 1.5; roundRect(bx, by, bw, bh, 14); ctx.stroke();
        drawHammer(cx, cy - 70, charge);
        hint(pressed ? 'Release in the gold zone!' : 'HOLD SPACE (or press and hold), then release in the gold zone');
      } else if (game === 'reticle') {
        // 5.6 seconds to shoot (it used to be 2.8). The crosshair swings back and forth along a line
        // through the center, and that line slowly turns, so it crosses the gold center every
        // half swing: at least 3 times before time runs out, even with the strongest bow.
        if (!done && t > 5600) finish('miss');
        if (!done) { const s = t / 1000, r = A * Math.sin(omega * s + phase), th = phase + 0.35 * s; ret = { x: r * Math.cos(th), y: r * 0.7 * Math.sin(th) }; }
        // target
        ctx.save();
        for (let i = 3; i >= 1; i--) { ctx.fillStyle = i % 2 ? 'rgba(255,120,140,0.25)' : 'rgba(255,240,220,0.12)'; ctx.beginPath(); ctx.arc(cx, cy, rb * i * 0.9, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#ffe27a'; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(cx, cy, rb * 0.45, 0, 7); ctx.fill();
        ctx.restore();
        // reticle
        const rx = cx + ret.x, ry = cy + ret.y;
        ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 2; ctx.shadowColor = '#9fe8ff'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(rx, ry, 14, 0, 7); ctx.moveTo(rx - 22, ry); ctx.lineTo(rx + 22, ry); ctx.moveTo(rx, ry - 22); ctx.lineTo(rx, ry + 22); ctx.stroke(); ctx.shadowBlur = 0;
        hint('Press SPACE or tap when the crosshair is on the gold center');
      }
      else if (game === 'thrust') {
        if (!done && t > thrustT * 4) finish('miss');
        const k = (t % (thrustT * 2)) / thrustT, pos = k <= 1 ? k : 2 - k;
        const bx = W * 0.15, bw = W * 0.7, y = cy;
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(bx, y - 3, bw, 6);
        ctx.fillStyle = 'rgba(255,210,110,0.35)'; ctx.fillRect(bx + bw * (tZoneC - tZoneW), y - 22, bw * tZoneW * 2, 44);
        ctx.fillStyle = 'rgba(255,226,122,0.9)'; ctx.fillRect(bx + bw * (tZoneC - tZoneW * 0.3), y - 22, bw * tZoneW * 0.6, 44);
        const tip = bx + bw * pos;
        ctx.fillStyle = '#9a6a3a'; ctx.fillRect(bx - 40, y - 3, tip - bx + 30, 6);
        ctx.fillStyle = '#e0e8ff'; ctx.shadowColor = '#9fe8ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(tip + 18, y); ctx.lineTo(tip - 10, y - 9); ctx.lineTo(tip - 10, y + 9); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
        hint('Press SPACE or tap when the spear tip is in the gold zone');
      } else if (game === 'combo') {
        if (!done && t > comboT) finish(comboAt >= combo.length - 1 ? 'ok' : 'miss');
        const gap = 54, x0 = W / 2 - (combo.length - 1) * gap / 2;
        combo.forEach((k, i) => {
          const hit = i < comboAt;
          ctx.save(); ctx.font = '700 34px system-ui, sans-serif'; ctx.textAlign = 'center';
          ctx.fillStyle = hit ? '#8ff0c0' : i === comboAt ? '#ffe27a' : 'rgba(255,255,255,0.45)'; if (i === comboAt) { ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 14; }
          ctx.fillText(GLYPH[k], x0 + i * gap, cy - 10); ctx.restore();
        });
        const left = Math.max(0, 1 - t / comboT);
        ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(W * 0.2, cy + 26, W * 0.6, 6); ctx.fillStyle = '#9fe8ff'; ctx.fillRect(W * 0.2, cy + 26, W * 0.6 * left, 6);
        for (const b of comboButtons()) { ctx.strokeStyle = 'rgba(232,196,120,0.7)'; ctx.lineWidth = 1.5; roundRect(b.x - 24, b.y - 24, 48, 48, 10); ctx.stroke(); ctx.fillStyle = '#f3dca2'; ctx.font = '700 22px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(GLYPH[b.key], b.x, b.y + 8); }
        hint('Type the arrows in order (or tap them) before time runs out');
      } else if (game === 'rhythm') {
        const lx = W * 0.12, lw = W * 0.76, y = cy, hx = lx + lw * hitX;
        ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, y); ctx.lineTo(lx + lw, y); ctx.stroke();
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(hx, y, 20, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
        for (const b of beats) {
          const k = (t - b.at) / beatTravel; // 0 = right edge, 1 = at the gold ring
          if (b.score === null && t > b.at + beatTravel + beatTol * 2) b.score = 'miss';
          if (k < 0 || b.score) continue;
          const bx = lx + lw - (lx + lw - hx) * k;
          ctx.fillStyle = '#e0e8ff'; ctx.save(); ctx.translate(bx, y); ctx.rotate(-Math.PI / 4); ctx.fillRect(-3, -14, 6, 28); ctx.restore();
        }
        beats.forEach((b, i) => { if (b.score) { const [tx, c] = RESULT[b.score]; ctx.fillStyle = c; ctx.font = '600 13px "Nunito Sans", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(tx, W / 2 + (i - (beats.length - 1) / 2) * 70, y + 50); } });
        if (!done && beats.every(b => b.score)) finish(bestOf(beats));
        hint(`Tap SPACE as each ${beats.length > 1 ? 'dagger reaches' : 'throw reaches'} the gold ring`);
      }
      if (done) {
        const shown = Array.isArray(done) ? (done.includes('perfect') ? 'perfect' : done.includes('good') ? 'good' : done.includes('ok') ? 'ok' : 'miss') : done;
        resultText(shown);
        if (now - doneAt > 480) { unbind(); unbindCombo(); hide(); resolve(done); return; }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });

  function drawBlade(cx, cy) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.7);
    ctx.fillStyle = 'rgba(230,240,255,0.85)'; ctx.beginPath(); ctx.moveTo(-3, 18); ctx.lineTo(3, 18); ctx.lineTo(2, -26); ctx.lineTo(0, -32); ctx.lineTo(-2, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9a441'; ctx.fillRect(-10, 16, 20, 4); ctx.fillRect(-2, 20, 4, 10);
    ctx.restore();
  }
  function drawHammer(cx, cy, c) {
    ctx.save(); ctx.translate(cx, cy + 20); ctx.rotate(-1.2 + c * 1.6);
    ctx.fillStyle = '#b07b4a'; ctx.fillRect(-2.5, -36, 5, 40);
    ctx.fillStyle = '#c9cfe0'; roundRect(-14, -46, 28, 14, 3); ctx.fill();
    ctx.restore();
  }

  // ---------------- DEFENSE ----------------
  NH.mini.defend = ({ attacks, hitbox = 8, shield = false, speed = 1 }) => new Promise((resolve) => {
    show();
    const box = { w: Math.min(340, W - 60), h: Math.min(200, H - 130) };
    box.x = (W - box.w) / 2; box.y = 78;
    const spark = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    NH.mini._spark = spark;   // (lets tests check the spark moved)
    NH.mini._dbg = { get pillars() { return pillars; }, get beams() { return beams; }, box, blockedLine: (...a) => blockedLine(...a), beamReach: (...a) => beamReach(...a) };   // (for tests)
    const keys = {}; let pointer = null;
    const hits = attacks.map(() => false), blocked = attacks.map(() => false);
    const hitLog = attacks.map(() => []);   // one entry per projectile that hit you (true = your shield blocked it)
    let bullets = [], zones = [], beams = [], spawns = [];
    let blockUntil = 0, blockReady = 0, iframesUntil = 0;
    let duration = Math.min(5200, 3000 + attacks.length * 500);
    const start = performance.now();

    // COVER: when a ray (beam) attack is coming, stone pillars stand in the box that you can hide behind.
    // They stay put and stay solid the whole round. A pillar blocks beams (and stops orbs too).
    const pillars = [];
    const BEAM_WARN = 1000;   // how long a ray's corner glows before it fires
    const placePillar = (pl) => {
      pl.r = 27 + Math.random() * 7;   // big enough to hide behind
      // try lots of spots and keep the one with the most room around it, so pillars don't overlap
      let best = -1e9;
      for (let tries = 0; tries < 60; tries++) {
        const x = box.x + 50 + Math.random() * (box.w - 100), y = box.y + 60 + Math.random() * (box.h - 95);
        const room = Math.min(1e9, ...pillars.filter(o => o !== pl).map(o => Math.hypot(o.x - x, o.y - y) - o.r - pl.r));
        if (room > best) { best = room; pl.x = x; pl.y = y; }
        if (room > 25) break;
      }
    };
    if (attacks.some(a => a.pattern === 'sweep')) {
      for (let k = 0; k < 4; k++) { const pl = {}; placePillar(pl); pillars.push(pl); }
    }
    const solid = (pl) => !pl.gone;   // (tests can set gone to take one away)
    // Is the straight line from (ax,ay) to (bx,by) blocked by a solid pillar?
    const blockedLine = (ax, ay, bx, by, now) => pillars.some(pl => {
      if (!solid(pl, now)) return false;
      const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
      const c = NH.clamp(((pl.x - ax) * vx + (pl.y - ay) * vy) / L2, 0, 1);
      return Math.hypot(ax + c * vx - pl.x, ay + c * vy - pl.y) < pl.r - 2;
    });
    // How far a beam goes from its origin before a solid pillar stops it
    const beamReach = (ox, oy, dx, dy, now) => {
      let best = 600;
      for (const pl of pillars) {
        if (!solid(pl, now)) continue;
        const fx = ox - pl.x, fy = oy - pl.y, b = fx * dx + fy * dy, c = fx * fx + fy * fy - pl.r * pl.r, disc = b * b - c;
        if (disc < 0) continue;
        const tHit = -b - Math.sqrt(disc); if (tHit > 0 && tHit < best) best = tHit;
      }
      return best;
    };

    // build a spawn schedule from each attack's pattern
    attacks.forEach((a, i) => {
      // SPEED: a fast monster throws MORE things at you, and they fly FASTER.
      // A slow one throws a few slow things. (12 is normal speed, same as you.)
      // DAMAGE: each thing that hits you does one hit of the attack's damage,
      // so hard hitters get bigger orbs to make them easier to see.
      const spd = a.spd || 12;
      const cf = NH.clamp(spd / 12, 0.35, 2.5);                       // how many
      const s = NH.clamp(0.55 + 0.45 * spd / 12, 0.55, 1.6) * (1 + a.lvl * 0.03);   // how fast
      const rf = NH.clamp(0.8 + (a.avg || 3) / 15, 0.8, 1.6);          // how big
      const N = (base) => Math.max(1, Math.round(base * cf));          // more for fast monsters
      const gap = (g, base, n) => g * base / n;                        // ...packed into the same time
      const t0 = i * 450 + 300, col = '#' + (a.color || 0xff8080).toString(16).padStart(6, '0');
      const B = (at, fn) => spawns.push({ at: t0 + at, fn });
      const edge = () => { const e = NH.rn2(4); return e === 0 ? { x: box.x + Math.random() * box.w, y: box.y } : e === 1 ? { x: box.x + box.w, y: box.y + Math.random() * box.h } : e === 2 ? { x: box.x + Math.random() * box.w, y: box.y + box.h } : { x: box.x, y: box.y + Math.random() * box.h }; };
      const aimed = (p, sp, jitter = 0) => { const dx = spark.x - p.x, dy = spark.y - p.y, l = Math.hypot(dx, dy) || 1, j = (Math.random() - 0.5) * jitter; const c = Math.cos(j), sn = Math.sin(j); const vx = dx / l, vy = dy / l; return { vx: (vx * c - vy * sn) * sp, vy: (vx * sn + vy * c) * sp }; };
      const add = (p, v, r = 6, extra = {}) => (NH.mini._spawned = (NH.mini._spawned || 0) + 1, bullets.push({ x: p.x, y: p.y, ...v, r: r * rf, i, col, ...extra }));
      switch (a.pattern) {
        case 'drift': { const side = NH.rn2(2); for (let k = 0, n = N(6); k < n; k++) B(k * gap(260, 6, n), () => add({ x: side ? box.x : box.x + box.w, y: box.y + 15 + Math.random() * (box.h - 30) }, { vx: (side ? 1 : -1) * 70 * s, vy: (Math.random() - 0.5) * 30 }, 8)); break; }
        case 'dart': for (let k = 0, n = N(4); k < n; k++) B(k * gap(340, 4, n), () => { const p = edge(); add(p, aimed(p, 190 * s)); }); break;
        case 'grid': for (let k = 0, n = N(8); k < n; k++) B(k * gap(210, 8, n), () => { if (k % 2) add({ x: box.x, y: box.y + (0.15 + Math.random() * 0.7) * box.h }, { vx: 150 * s, vy: 0 }, 5); else add({ x: box.x + (0.1 + Math.random() * 0.8) * box.w, y: box.y }, { vx: 0, vy: 150 * s }, 5); }); break;
        case 'spray': for (let w = 0, n = N(2); w < n; w++) B(w * gap(700, 2, n), () => { const o = { x: box.x + box.w / 2 + (Math.random() - 0.5) * 80, y: box.y }; for (let k = -3; k <= 3; k++) { const ang = Math.PI / 2 + k * 0.28; add(o, { vx: Math.cos(ang) * 120 * s, vy: Math.sin(ang) * 120 * s }, 5); } }); break;
        case 'swarm': for (let k = 0, n = N(14); k < n; k++) B(k * gap(120, 14, n), () => { const p = edge(); add(p, aimed(p, 125 * s, 0.9), 4); }); break;
        case 'hands': for (let k = 0, n = N(3); k < n; k++) B(k * gap(500, 3, n), () => { const p = edge(); add(p, { vx: 0, vy: 0 }, 11, { home: 95 * s, life: 1800, hand: true }); }); break;
        case 'stonezone': for (let k = 0, n = N(3); k < n; k++) B(k * gap(450, 3, n), () => zones.push({ x: box.x + 30 + Math.random() * (box.w - 60), y: box.y + 30 + Math.random() * (box.h - 60), r: 24 + Math.random() * 14, born: performance.now(), i, stone: a.stone })); break;
        case 'rain': for (let k = 0, n = N(12); k < n; k++) B(k * gap(160, 12, n), () => add({ x: box.x + Math.random() * box.w, y: box.y }, { vx: 0, vy: 140 * s + Math.random() * 40 }, 5)); break;
        // heavy: walls of boulders roll in from the sides with ONE gap you have to slip through,
        // and in between, boulders are hurled straight at you. Faster monsters send more walls.
        case 'heavy': { const n = N(4), g = gap(750, 4, n); duration = Math.max(duration, t0 + (n - 1) * g + 2200); for (let k = 0; k < n; k++) {
          const left = NH.rn2(2) === 0, x0 = left ? box.x - 10 : box.x + box.w + 10, dir = left ? 1 : -1;
          const step = 36, rows = Math.floor((box.h - 10) / step), hole = 1 + NH.rn2(rows - 2);
          B(k * g, () => { for (let r = 0; r < rows; r++) if (r !== hole) add({ x: x0, y: box.y + 18 + r * step }, { vx: dir * 150 * s, vy: 0 }, 15); });
          // half a beat later, two boulders aimed right at you from the other side
          B(k * g + 450, () => { for (const yy of [box.y + 15, box.y + box.h - 15]) { const o = { x: left ? box.x + box.w : box.x, y: yy }; add(o, aimed(o, 170 * s, 0.15), 15); } });
        } break; }
        case 'sweep': {
          // rays sweep slowly (about 3 seconds) so you have time to get behind a pillar.
          // The corner a ray comes from glows for BEAM_WARN ms first, so you know where to hide.
          const dur = 3000 / Math.sqrt(s), n = Math.max(1, Math.round(cf));
          for (let k = 0; k < n; k++) B(k * 1100, () => beams.push({ ox: box.x + (NH.rn2(2) ? 0 : box.w), oy: box.y, warnAt: performance.now(), born: performance.now() + BEAM_WARN, dur, i, col }));
          duration = Math.max(duration, t0 + (n - 1) * 1100 + BEAM_WARN + dur + 250);   // the round lasts until the last ray finishes
          break;
        }
        default: for (let k = 0, n = N(4); k < n; k++) B(k * gap(300, 4, n), () => { const p = edge(); add(p, aimed(p, 150 * s)); });
      }
    });

    const kd = (e) => {
      const k = e.key; keys[k] = true; keys[e.code] = true;   // e.code catches the number keypad either way
      if ([' ', 'Enter'].includes(k) && shield && performance.now() > blockReady) { blockUntil = performance.now() + 260; blockReady = performance.now() + 800; }
      if (k.startsWith('Arrow') || 'wasdhjklyubnWASD '.includes(k) || k === 'Enter' || e.code.startsWith('Numpad') || ['Home', 'End', 'PageUp', 'PageDown', 'Clear'].includes(k)) { e.preventDefault(); e.stopPropagation(); }
    };
    const ku = (e) => { keys[e.key] = false; keys[e.code] = false; };
    const toLocal = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const pd = (e) => { e.preventDefault(); pointer = toLocal(e); };
    const pm = (e) => { if (pointer) pointer = toLocal(e); };
    const pu = () => { pointer = null; };
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    canvas.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);
    const unbind = () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); canvas.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); };

    let last = start;
    const registerHit = (i) => {
      const now = performance.now();
      if (now < iframesUntil) return;
      iframesUntil = now + 220;   // a short blink after each hit, so one orb can't hit twice
      if (now < blockUntil) { if (!hits[i]) blocked[i] = true; hits[i] = true; hitLog[i].push(true); }
      else { hits[i] = true; blocked[i] = false; hitLog[i].push(false); }
      NH.mini._hitCount = (NH.mini._hitCount || 0) + 1;
    };

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = now - start;
      // move the spark
      const sp = 175 * speed; // Agility makes you quicker
      let mx = 0, my = 0;
      // number keypad: 7 8 9 / 4 6 / 1 2 3 (diagonals too!), plus arrows, WASD and h j k l y u b n
      const any = (...ks) => ks.some(x => keys[x]);
      if (any('ArrowLeft', 'a', 'A', 'h', 'Numpad4', 'Numpad7', 'Numpad1', 'Home', 'End', 'y', 'b')) mx -= 1;
      if (any('ArrowRight', 'd', 'D', 'l', 'Numpad6', 'Numpad9', 'Numpad3', 'PageUp', 'PageDown', 'u', 'n')) mx += 1;
      if (any('ArrowUp', 'w', 'W', 'k', 'Numpad8', 'Numpad7', 'Numpad9', 'Home', 'PageUp', 'y', 'u')) my -= 1;
      if (any('ArrowDown', 's', 'S', 'j', 'Numpad2', 'Numpad1', 'Numpad3', 'End', 'PageDown', 'b', 'n')) my += 1;
      if (mx || my) { const l = Math.hypot(mx, my); spark.x += mx / l * sp * dt; spark.y += my / l * sp * dt; }
      else if (pointer) { const dx = pointer.x - spark.x, dy = pointer.y - spark.y, l = Math.hypot(dx, dy); if (l > 2) { const m = Math.min(l, sp * 1.2 * dt); spark.x += dx / l * m; spark.y += dy / l * m; } }
      spark.x = NH.clamp(spark.x, box.x + hitbox, box.x + box.w - hitbox); spark.y = NH.clamp(spark.y, box.y + hitbox, box.y + box.h - hitbox);
      for (const pl of pillars) {
        // you can't walk through a solid pillar: get pushed to its edge
        if (solid(pl, now)) { const dx = spark.x - pl.x, dy = spark.y - pl.y, l = Math.hypot(dx, dy) || 1, min = pl.r + hitbox * 0.8; if (l < min) { spark.x = pl.x + dx / l * min; spark.y = pl.y + dy / l * min; } }
      }
      // spawn
      spawns = spawns.filter(s => { if (t >= s.at) { s.fn(); return false; } return true; });
      // update bullets
      for (const b of bullets) {
        if (b.home) { const dx = spark.x - b.x, dy = spark.y - b.y, l = Math.hypot(dx, dy) || 1; b.vx = dx / l * b.home; b.vy = dy / l * b.home; b.life -= dt * 1000; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (pillars.some(pl => solid(pl, now) && Math.hypot(b.x - pl.x, b.y - pl.y) < pl.r + b.r)) { b.dead = true; continue; }   // orbs smash on pillars
        if (Math.hypot(b.x - spark.x, b.y - spark.y) < b.r + hitbox * 0.8) { registerHit(b.i); b.dead = true; }
      }
      bullets = bullets.filter(b => !b.dead && (b.life === undefined || b.life > 0) && b.x > box.x - 30 && b.x < box.x + box.w + 30 && b.y > box.y - 30 && b.y < box.y + box.h + 30);
      // draw
      panel('Defend!', attacks.map(a => a.label).join('  ·  '));
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = '#f3dca2'; ctx.lineWidth = 2; ctx.strokeRect(box.x, box.y, box.w, box.h);
      ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
      // stone zones: warn, then become solid
      for (const z of zones) {
        const age = now - z.born;
        if (age < 800) { ctx.strokeStyle = 'rgba(220,220,200,0.6)'; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        else if (age < 1900) {
          ctx.fillStyle = 'rgba(190,186,170,0.85)'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fill();
          if (Math.hypot(z.x - spark.x, z.y - spark.y) < z.r + hitbox * 0.6) registerHit(z.i);
        }
      }
      // beams
      for (const bm of beams) {
        if (now < bm.born) {   // warning: the corner glows brighter and brighter, then the ray fires
          const w = (now - bm.warnAt) / BEAM_WARN, pulse = 0.55 + 0.45 * Math.sin(now / 70);
          const rad = 14 + 30 * w, g = ctx.createRadialGradient(bm.ox, bm.oy, 0, bm.ox, bm.oy, rad);
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, bm.col); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = (0.35 + 0.65 * w) * pulse; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bm.ox, bm.oy, rad, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
          continue;
        }
        const age = (now - bm.born) / bm.dur; if (age > 1) continue;
        const ang = (bm.ox > box.x + 1 ? Math.PI : 0) + (bm.ox > box.x + 1 ? -1 : 1) * age * Math.PI / 2;
        const reach = beamReach(bm.ox, bm.oy, Math.cos(ang), Math.sin(ang), now);   // a pillar cuts the beam short
        const ex = bm.ox + Math.cos(ang) * reach, ey = bm.oy + Math.sin(ang) * reach;
        ctx.strokeStyle = bm.col; ctx.lineWidth = 10; ctx.shadowColor = bm.col; ctx.shadowBlur = 20; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.moveTo(bm.ox, bm.oy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        // distance from spark to the beam line
        const vx = ex - bm.ox, vy = ey - bm.oy, wx = spark.x - bm.ox, wy = spark.y - bm.oy;
        const c = NH.clamp((wx * vx + wy * vy) / (vx * vx + vy * vy), 0, 1);
        // did the beam touch you, or sweep past you since the last frame? (slow computers skip frames)
        const sa = Math.atan2(spark.y - bm.oy, spark.x - bm.ox), last = bm.lastAng ?? ang;
        const swept = (sa - Math.min(last, ang)) * (sa - Math.max(last, ang)) <= 0;
        bm.lastAng = ang;
        if ((swept || Math.hypot(wx - c * vx, wy - c * vy) < 6 + hitbox * 0.7) && !blockedLine(bm.ox, bm.oy, spark.x, spark.y, now)) registerHit(bm.i);
      }
      // pillars (drawn after beams so the beam looks like it stops at the stone)
      for (const pl of pillars) {
        if (pl.gone) continue;
        const g = ctx.createRadialGradient(pl.x - pl.r * 0.35, pl.y - pl.r * 0.35, 2, pl.x, pl.y, pl.r);
        g.addColorStop(0, '#e8e2d0'); g.addColorStop(1, '#7a7466');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, 7); ctx.fill();
        ctx.strokeStyle = '#f3dca2'; ctx.lineWidth = 2; ctx.stroke();
      }
      for (const b of bullets) {
        ctx.fillStyle = b.hand ? '#7fe0b0' : b.col; ctx.shadowColor = b.col; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      }
      ctx.shadowBlur = 0;
      // the spark (that's you!)
      const flashing = now < iframesUntil && Math.floor(now / 60) % 2 === 0;
      const blocking = now < blockUntil;
      ctx.save(); ctx.translate(spark.x, spark.y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = flashing ? 'rgba(255,255,255,0.3)' : '#ffd36a'; ctx.shadowColor = '#ffd36a'; ctx.shadowBlur = 16;
      ctx.fillRect(-hitbox * 0.8, -hitbox * 0.8, hitbox * 1.6, hitbox * 1.6);
      ctx.restore();
      if (blocking) { ctx.strokeStyle = '#9fe8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(spark.x, spark.y, hitbox + 10, 0, 7); ctx.stroke(); }
      ctx.restore();
      // timer bar
      const left = Math.max(0, 1 - t / duration);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(box.x, box.y + box.h + 12, box.w, 6);
      ctx.fillStyle = '#9fe8ff'; ctx.fillRect(box.x, box.y + box.h + 12, box.w * left, 6);
      hint(`${pillars.length ? 'Hide behind the pillars to block beams!   ·   ' : ''}Move: number pad, arrow keys or WASD, or drag${shield ? '   ·   Block with your shield: SPACE' : ''}`);
      if (t >= duration) { unbind(); hide(); resolve({ hits, blocked, hitLog }); return; }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
})();
