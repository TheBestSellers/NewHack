// =============================================================
// map.js — builds dungeon floors and works out what you can see.
// =============================================================
window.NH = window.NH || {};

NH.MAP_W = 56;
NH.MAP_H = 26;
NH.T = { ROCK: 0, FLOOR: 1, CORRIDOR: 2 };

// Make one dungeon floor. Returns a plain object so it can be saved.
NH.makeLevel = (depth) => {
  const W = NH.MAP_W, H = NH.MAP_H;
  const tiles = new Array(W * H).fill(NH.T.ROCK);
  const rooms = [];

  // 1. Scatter rooms that don't overlap
  for (let tries = 0; tries < 300 && rooms.length < 9; tries++) {
    const w = 4 + NH.rn2(7), h = 3 + NH.rn2(4);
    const x = 2 + NH.rn2(W - w - 4), y = 2 + NH.rn2(H - h - 4);
    const clash = rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y);
    if (clash) continue;
    rooms.push({ x, y, w, h, lit: NH.chance(85) });
  }
  rooms.sort((a, b) => a.x - b.x);
  for (const r of rooms) for (let yy = r.y; yy < r.y + r.h; yy++) for (let xx = r.x; xx < r.x + r.w; xx++) tiles[yy * W + xx] = NH.T.FLOOR;

  // 2. Join each room to the next one with an L-shaped corridor
  const carve = (x, y) => { if (tiles[y * W + x] === NH.T.ROCK) tiles[y * W + x] = NH.T.CORRIDOR; };
  const center = (r) => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });
  for (let i = 1; i < rooms.length; i++) {
    const a = center(rooms[i - 1]), b = center(rooms[i]);
    if (NH.chance(50)) {
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) carve(x, a.y);
      for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) carve(b.x, y);
    } else {
      for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) carve(a.x, y);
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) carve(x, b.y);
    }
  }
  // a couple of extra loops so it isn't one long line
  for (let i = 0; i < 2 && rooms.length > 3; i++) {
    const a = center(NH.pick(rooms)), b = center(NH.pick(rooms));
    for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) carve(x, a.y);
    for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) carve(b.x, y);
  }

  const level = { depth, tiles, rooms, seen: new Array(W * H).fill(0), features: [], monsters: [], items: [], engravings: [] };

  // 3. Stairs and special features
  const spotIn = (r) => {
    for (let t = 0; t < 40; t++) {
      const x = r.x + NH.rn2(r.w), y = r.y + NH.rn2(r.h);
      if (!NH.featureAt(level, x, y)) return { x, y };
    }
    return { x: r.x, y: r.y };
  };
  const up = spotIn(rooms[0]);
  level.features.push({ type: 'upstairs', ...up });
  if (depth < NH.DUNGEON_DEPTH) level.features.push({ type: 'downstairs', ...spotIn(rooms[rooms.length - 1]) });

  const middle = rooms.slice(1, -1).length ? rooms.slice(1, -1) : rooms;
  const wantFountain = depth === 1 || NH.chance(55);
  const wantSink = depth === 1 || NH.chance(35);
  const wantAltar = depth === 2 || NH.chance(35);
  if (wantFountain) level.features.push({ type: 'fountain', ...spotIn(NH.pick(middle)) });
  if (wantSink) level.features.push({ type: 'sink', ...spotIn(NH.pick(middle)), kicks: 0, ring: true, ooze: true });
  if (wantAltar) level.features.push({ type: 'altar', ...spotIn(NH.pick(middle)) });
  return level;
};

NH.idx = (x, y) => y * NH.MAP_W + x;
NH.inBounds = (x, y) => x >= 0 && y >= 0 && x < NH.MAP_W && y < NH.MAP_H;
NH.walkable = (level, x, y) => NH.inBounds(x, y) && level.tiles[NH.idx(x, y)] !== NH.T.ROCK;
NH.featureAt = (level, x, y, type) => level.features.find(f => f.x === x && f.y === y && (!type || f.type === type));
NH.roomAt = (level, x, y) => level.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

// A rock tile only gets drawn as a wall if it touches open space
NH.isWallFace = (level, x, y) => {
  if (level.tiles[NH.idx(x, y)] !== NH.T.ROCK) return false;
  for (const [dx, dy] of NH.DIR8) if (NH.walkable(level, x + dx, y + dy)) return true;
  return false;
};

// Random open floor tile inside a room
NH.randomFloor = (level, avoid) => {
  for (let t = 0; t < 500; t++) {
    const r = NH.pick(level.rooms);
    const x = r.x + NH.rn2(r.w), y = r.y + NH.rn2(r.h);
    if (avoid && avoid(x, y)) continue;
    return { x, y };
  }
  return { x: level.rooms[0].x, y: level.rooms[0].y };
};

// Field of view: what can you see right now?
// Lit rooms are fully visible when you stand in them (like the original game),
// everything else uses simple line-of-sight rays.
NH.computeFov = (level, px, py, radius) => {
  const vis = new Uint8Array(NH.MAP_W * NH.MAP_H);
  const mark = (x, y) => { if (NH.inBounds(x, y)) { vis[NH.idx(x, y)] = 1; level.seen[NH.idx(x, y)] = 1; } };
  const room = NH.roomAt(level, px, py);
  if (room && room.lit) for (let y = room.y - 1; y <= room.y + room.h; y++) for (let x = room.x - 1; x <= room.x + room.w; x++) mark(x, y);
  mark(px, py);
  for (let ty = py - radius; ty <= py + radius; ty++) for (let tx = px - radius; tx <= px + radius; tx++) {
    if (!NH.inBounds(tx, ty)) continue;
    const near = Math.max(Math.abs(tx - px), Math.abs(ty - py));
    const r = (room && room.lit) ? radius : 1; // in the dark you only see next to you
    if (near > r && !(room && NH.roomAt(level, tx, ty) === room)) {
      // corridors: you can see a short way along them
      if (near > 2) continue;
    }
    // walk a line from you to the target; stop at rock
    let x = px, y = py; const dx = Math.abs(tx - px), dy = Math.abs(ty - py);
    const sx = tx > px ? 1 : -1, sy = ty > py ? 1 : -1; let err = dx - dy;
    while (true) {
      if (x !== px || y !== py) {
        mark(x, y);
        if (level.tiles[NH.idx(x, y)] === NH.T.ROCK) break;
        // lit rooms are visible from the doorway too
        const r2 = NH.roomAt(level, x, y);
        if (r2 && r2.lit && r2 !== room) for (let yy = r2.y - 1; yy <= r2.y + r2.h; yy++) for (let xx = r2.x - 1; xx <= r2.x + r2.w; xx++) mark(xx, yy);
      }
      if (x === tx && y === ty) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  return vis;
};

// Simple breadth-first path for click-to-travel and monster chasing
NH.findPath = (level, from, to, blocked) => {
  const W = NH.MAP_W, start = NH.idx(from.x, from.y), goal = NH.idx(to.x, to.y);
  const prev = new Int32Array(W * NH.MAP_H).fill(-1); prev[start] = start;
  const q = [start];
  while (q.length) {
    const cur = q.shift(); if (cur === goal) break;
    const cx = cur % W, cy = (cur / W) | 0;
    for (const [dx, dy] of NH.DIR8) {
      const nx = cx + dx, ny = cy + dy; if (!NH.walkable(level, nx, ny)) continue;
      const ni = NH.idx(nx, ny); if (prev[ni] !== -1) continue;
      if (blocked && ni !== goal && blocked(nx, ny)) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  if (prev[goal] === -1) return null;
  const path = []; let c = goal;
  while (c !== start) { path.push({ x: c % W, y: (c / W) | 0 }); c = prev[c]; }
  return path.reverse();
};
