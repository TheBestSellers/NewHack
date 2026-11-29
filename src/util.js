// =============================================================
// util.js — small helpers: dice, random numbers, directions.
// =============================================================
window.NH = window.NH || {};

NH.rnd = (n) => 1 + Math.floor(Math.random() * n);        // 1..n
NH.rn2 = (n) => Math.floor(Math.random() * n);            // 0..n-1
NH.chance = (pct) => Math.random() * 100 < pct;
NH.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
NH.shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = NH.rn2(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
NH.clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Roll a dice string like "2d6+1"
NH.roll = (str) => {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(str || '0d0');
  if (!m) return 0;
  let total = 0;
  for (let i = 0; i < +m[1]; i++) total += NH.rnd(+m[2]);
  return total + (m[3] ? +m[3] : 0);
};
// Average of a dice string (used to measure weapon power)
NH.avgRoll = (str) => {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(str || '0d0');
  if (!m) return 0;
  return (+m[1]) * (+m[2] + 1) / 2 + (m[3] ? +m[3] : 0);
};

// Pick a key from a table weighted by its .freq
NH.weighted = (entries) => {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) { r -= w; if (r < 0) return k; }
  return entries[entries.length - 1][0];
};

// The 8 directions. Keys: arrows, numpad, and the classic h j k l y u b n.
NH.DIRS = {
  h: [-1, 0], j: [0, 1], k: [0, -1], l: [1, 0], y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0],
  '4': [-1, 0], '2': [0, 1], '8': [0, -1], '6': [1, 0], '7': [-1, -1], '9': [1, -1], '1': [-1, 1], '3': [1, 1],
  Home: [-1, -1], PageUp: [1, -1], End: [-1, 1], PageDown: [1, 1],
};
NH.DIR8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

NH.an = (word) => (/^[aeiou]/i.test(word) ? 'an ' : 'a ') + word;
NH.cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
NH.dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
