/* Atelier Continent — world.js
   ONE seamless continent (9000x6500, v5 — 4x the v4 landmass): the old
   NW heartland (snow ridge, river, lake, four districts) plus Sakura
   Vale, Ember Highlands volcano, Harborlight Port, Reedmarsh wetlands,
   Oasis Bazaar and Onsen Town, all joined by an extended road network.
   All static geometry is generated deterministically (seeded) so the
   renderer can pre-render it into cached tiles. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  /* Deterministic RNG so every load builds the identical continent. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  AA.rng = rng;
  var R = rng(20261225);
  function rr(a, b) { return a + R() * (b - a); }
  function pick(arr) { return arr[Math.floor(R() * arr.length)]; }

  var W = 9000, H = 6500;
  AA.WORLD = { w: W, h: H, spawn: { x: 1860, y: 1740 } };

  AA.ITEMS = {
    oak:    { name: 'Oak',    color: '#c98d4e' },
    marble: { name: 'Marble', color: '#e8e4da' },
    brass:  { name: 'Brass',  color: '#e3b341' },
    velvet: { name: 'Velvet', color: '#9b4d8f' },
    fern:   { name: 'Fern',   color: '#4da35e' },
    neon:   { name: 'Neon',   color: '#ff5fa2' }
  };

  /* ---------- geography ---------- */
  var river = [];
  for (var ry = -80; ry <= H + 80; ry += 160) {
    river.push({ x: 2180 + Math.sin(ry / 520) * 190 + Math.sin(ry / 211) * 55, y: ry });
  }
  var bridges = [760, 1600, 2440, 4300, 5500];
  var lake = { x: 3120, y: 1560, rx: 285, ry: 175 };   /* v7.1: smaller lake */
  var sea = { x: 9900, y: 5200, rx: 780, ry: 1450 };        /* v7.1: SE coast pushed back */
  var volcano = { x: 8050, y: 2450, r: 470 };               /* Ember Highlands */
  var ponds = [                                             /* v7.1: fewer, smaller ponds */
    { x: 3050, y: 4780, rx: 175, ry: 100 }, { x: 3750, y: 5350, rx: 195, ry: 110 },
    { x: 1400, y: 5550, rx: 170, ry: 100 }, { x: 5560, y: 4280, rx: 125, ry: 78 },
    { x: 6600, y: 1500, rx: 140, ry: 84 }
  ];

  var roads = [
    [{ x: 260, y: 1600 }, { x: 1400, y: 1600 }, { x: 2200, y: 1600 }, { x: 3100, y: 1600 }, { x: 4140, y: 1600 }],
    [{ x: 2200, y: 240 }, { x: 2200, y: 900 }, { x: 2200, y: 1600 }, { x: 2200, y: 2300 }, { x: 2200, y: 2960 }],
    [{ x: 2200, y: 1600 }, { x: 1500, y: 1150 }, { x: 880, y: 760 }],
    [{ x: 2200, y: 1600 }, { x: 2920, y: 1120 }, { x: 3560, y: 700 }],
    [{ x: 2200, y: 1600 }, { x: 1500, y: 2080 }, { x: 820, y: 2440 }],
    [{ x: 2200, y: 1600 }, { x: 2940, y: 2090 }, { x: 3600, y: 2440 }],
    [{ x: 880, y: 760 }, { x: 880, y: 1600 }, { x: 820, y: 2440 }],
    [{ x: 3560, y: 700 }, { x: 3600, y: 1600 }, { x: 3600, y: 2440 }],
    /* ---- v5 eastern + southern highways ---- */
    [{ x: 4140, y: 1600 }, { x: 5200, y: 1350 }, { x: 6400, y: 1050 }],
    [{ x: 6400, y: 1050 }, { x: 7250, y: 1650 }, { x: 7580, y: 2350 }],
    [{ x: 7580, y: 2350 }, { x: 7750, y: 3500 }, { x: 7700, y: 4650 }, { x: 7650, y: 5450 }],
    [{ x: 3600, y: 2440 }, { x: 4650, y: 3450 }, { x: 5700, y: 4400 }],
    [{ x: 5700, y: 4400 }, { x: 6750, y: 4900 }, { x: 7650, y: 5450 }],
    [{ x: 2200, y: 2960 }, { x: 2200, y: 4300 }, { x: 2050, y: 5500 }, { x: 1500, y: 5550 }],
    [{ x: 2200, y: 4300 }, { x: 3400, y: 5050 }, { x: 4650, y: 4780 }, { x: 5700, y: 4400 }],
    [{ x: 1500, y: 5550 }, { x: 2900, y: 5650 }, { x: 4500, y: 5550 }, { x: 6100, y: 5520 }, { x: 7650, y: 5450 }],
    [{ x: 6400, y: 1050 }, { x: 6450, y: 2300 }, { x: 6300, y: 3600 }, { x: 5700, y: 4400 }],
    [{ x: 820, y: 2440 }, { x: 1100, y: 3600 }, { x: 1500, y: 4700 }, { x: 1500, y: 5550 }],
    /* dungeon spurs so entrances are never walled in by forest */
    [{ x: 3600, y: 2440 }, { x: 2920, y: 2680 }],
    [{ x: 3560, y: 700 }, { x: 3180, y: 1030 }],
    [{ x: 880, y: 760 }, { x: 1330, y: 1080 }]
  ];

  var zones = [
    { id: 'plaza',  name: 'Atelier Plaza',   x: 2200, y: 1600, r: 470 },
    { id: 'modern', name: 'Modern Heights',  x: 880,  y: 740,  r: 620 },
    { id: 'wabi',   name: 'Wabi-Sabi Old Town', x: 3560, y: 690, r: 620 },
    { id: 'retro',  name: 'Retro Row',       x: 820,  y: 2460, r: 620 },
    { id: 'fern',   name: 'Fernwood',        x: 3600, y: 2460, r: 680 },
    { id: 'snow',   name: 'Snowcap Ridge',   x: 2200, y: 240,  r: 900 },
    { id: 'desert', name: 'Dune Flats',      x: 2200, y: 2820, r: 760 },
    { id: 'lake',   name: 'Mirror Lake',     x: 3120, y: 1560, r: 520 },
    { id: 'sakura', name: 'Sakura Vale',     x: 6400, y: 1050, r: 780 },
    { id: 'ember',  name: 'Ember Highlands', x: 8050, y: 2450, r: 900 },
    { id: 'harbor', name: 'Harborlight Port',x: 7650, y: 5450, r: 820 },
    { id: 'reed',   name: 'Reedmarsh',       x: 3400, y: 5150, r: 950 },
    { id: 'oasis',  name: 'Oasis Bazaar',    x: 1500, y: 5550, r: 800 },
    { id: 'onsen',  name: 'Onsen Town',      x: 5700, y: 4400, r: 780 },
    { id: 'meadow', name: 'Windmill Meadows',x: 5200, y: 5600, r: 850 }
  ];

  function distSeg(px, py, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var t = dx * dx + dy * dy === 0 ? 0 :
      Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy)));
    var ex = a.x + dx * t - px, ey = a.y + dy * t - py;
    return Math.sqrt(ex * ex + ey * ey);
  }
  AA.distSeg = distSeg;
  function distPolyline(px, py, line) {
    var m = 1e9;
    for (var i = 0; i < line.length - 1; i++) m = Math.min(m, distSeg(px, py, line[i], line[i + 1]));
    return m;
  }
  function riverDist(x, y) { return distPolyline(x, y, river); }
  function roadDist(x, y) {
    var m = 1e9;
    for (var i = 0; i < roads.length; i++) m = Math.min(m, distPolyline(x, y, roads[i]));
    return m;
  }
  function inLake(x, y, pad) {
    var dx = (x - lake.x) / (lake.rx + (pad || 0)), dy = (y - lake.y) / (lake.ry + (pad || 0));
    return dx * dx + dy * dy < 1;
  }
  function inEllipse(e, x, y, pad) {
    var dx = (x - e.x) / (e.rx + (pad || 0)), dy = (y - e.y) / (e.ry + (pad || 0));
    return dx * dx + dy * dy < 1;
  }
  function inSea(x, y, pad) { return inEllipse(sea, x, y, pad); }
  function inPond(x, y, pad) {
    for (var i = 0; i < ponds.length; i++) if (inEllipse(ponds[i], x, y, pad)) return true;
    return false;
  }
  function onBridge(x, y) {
    for (var i = 0; i < bridges.length; i++) {
      if (Math.abs(y - bridges[i]) < 62 && riverDist(x, y) < 190) return true;
    }
    return false;
  }

  /* ---------- colliders + spatial grid ---------- */
  var colliders = [];           /* {x,y,r} circles or {x,y,w,h} rects (top-left) */
  var grid = {}, CELL = 220;
  function gridAdd(c) {
    var x0 = Math.floor(((c.w ? c.x : c.x - c.r)) / CELL), x1 = Math.floor(((c.w ? c.x + c.w : c.x + c.r)) / CELL);
    var y0 = Math.floor(((c.h ? c.y : c.y - c.r)) / CELL), y1 = Math.floor(((c.h ? c.y + c.h : c.y + c.r)) / CELL);
    for (var gx = x0; gx <= x1; gx++) for (var gy = y0; gy <= y1; gy++) {
      var k = gx + ',' + gy;
      (grid[k] = grid[k] || []).push(c);
    }
  }
  function addCollider(c) { colliders.push(c); gridAdd(c); }
  /* v7.1 fix: query every grid cell the actor's circle overlaps (the old
     single-cell lookup let actors penetrate colliders registered in the
     neighbouring cell, then wedge inside them), and use true
     circle-vs-AABB distance so building corners are rounded and diagonal
     movement slides around them instead of catching on square corners. */
  function eachCollider(x, y, rad, fn) {
    var x0 = Math.floor((x - rad) / CELL), x1 = Math.floor((x + rad) / CELL);
    var y0 = Math.floor((y - rad) / CELL), y1 = Math.floor((y + rad) / CELL);
    var seen = [];
    for (var gx = x0; gx <= x1; gx++) for (var gy = y0; gy <= y1; gy++) {
      var list = grid[gx + ',' + gy] || [];
      for (var i = 0; i < list.length; i++) {
        if (seen.indexOf(list[i]) >= 0) continue;
        seen.push(list[i]);
        if (fn(list[i])) return true;
      }
    }
    return false;
  }
  function collides(x, y, rad) {
    return eachCollider(x, y, rad, function (c) {
      if (c.w) {
        var nx = Math.max(c.x, Math.min(x, c.x + c.w));
        var ny = Math.max(c.y, Math.min(y, c.y + c.h));
        var dx = x - nx, dy = y - ny;
        return dx * dx + dy * dy < rad * rad;
      }
      var ddx = x - c.x, ddy = y - c.y, d = c.r + rad;
      return ddx * ddx + ddy * ddy < d * d;
    });
  }
  /* Minimal push-out vector if (x,y) is embedded in a collider (legacy
     saves / knockback), so an actor can always escape instead of sticking. */
  AA.pushOut = function (x, y, rad) {
    var px = 0, py = 0;
    eachCollider(x, y, rad + 30, function (c) {
      if (c.w) {
        var nx = Math.max(c.x, Math.min(x, c.x + c.w));
        var ny = Math.max(c.y, Math.min(y, c.y + c.h));
        var dx = x - nx, dy = y - ny, d2 = dx * dx + dy * dy;
        if (d2 > 0.01) {
          var d = Math.sqrt(d2);
          if (d < rad) { px += dx / d * (rad - d); py += dy / d * (rad - d); }
        } else {  /* centre inside the rect: exit via nearest face */
          var l = x - c.x, r = c.x + c.w - x, t = y - c.y, b = c.y + c.h - y;
          var m = Math.min(l, r, t, b);
          if (m === l) px -= l + rad; else if (m === r) px += r + rad;
          else if (m === t) py -= t + rad; else py += b + rad;
        }
      } else {
        var ddx = x - c.x, ddy = y - c.y, dd = Math.hypot(ddx, ddy), need = c.r + rad;
        if (dd < need) {
          if (dd < 0.01) { px += need; }
          else { px += ddx / dd * (need - dd); py += ddy / dd * (need - dd); }
        }
      }
      return false;
    });
    return { x: px, y: py };
  };

  AA.isWalkable = function (x, y, rad) {
    rad = rad || 16;
    if (x < 46 + rad || y < 46 + rad || x > W - 46 - rad || y > H - 46 - rad) return false;
    if (inLake(x, y, -6) || inSea(x, y, -6) || inPond(x, y, -6)) return false;
    if (Math.hypot(x - volcano.x, y - volcano.y) < 305) return false;  /* lava cone */
    if (riverDist(x, y) < 40 && !onBridge(x, y)) return false;  /* v7.1: narrower river */
    return !collides(x, y, rad);
  };
  /* Spiral out to the nearest walkable spot (spawn/landing safety). */
  AA.snapWalkable = function (x, y, rad) {
    if (AA.isWalkable(x, y, rad)) return { x: x, y: y };
    for (var r = 40; r <= 640; r += 40) {
      for (var a = 0; a < 16; a++) {
        var nx = x + Math.cos(a * Math.PI / 8) * r;
        var ny = y + Math.sin(a * Math.PI / 8) * r;
        if (AA.isWalkable(nx, ny, rad)) return { x: nx, y: ny };
      }
    }
    return { x: AA.WORLD.spawn.x, y: AA.WORLD.spawn.y };
  };
  AA.zoneAt = function (x, y) {
    var best = null, bd = 1e18;
    zones.forEach(function (z) {
      var d = (x - z.x) * (x - z.x) + (y - z.y) * (y - z.y);
      if (d < z.r * z.r && d < bd) { bd = d; best = z; }
    });
    return best || { id: 'wilds', name: 'The Wilds' };
  };

  /* ---------- buildings: four district styles ---------- */
  var styles = {
    modern: { roofs: ['#3d4a57', '#54626f', '#2f3b47', '#6b7c8c'], walls: ['#e9edf1', '#d7dee6', '#f2f0ea'],
              accent: '#7fd4e8', roofType: 'flat' },
    wabi:   { roofs: ['#8a5a3c', '#a06a42', '#75503a', '#96684a'], walls: ['#e6d7bd', '#dcc7a4', '#efe3cb'],
              accent: '#b5542d', roofType: 'tile' },
    retro:  { roofs: ['#c65d7b', '#5d8ac6', '#c69a5d', '#7bc65d', '#9a5dc6'], walls: ['#f6e3d3', '#f3d9e2', '#dcebf6'],
              accent: '#ff5fa2', roofType: 'gable' },
    fern:   { roofs: ['#3f6b4a', '#527d55', '#37593f'], walls: ['#e3e8d2', '#d2dec0', '#eef0dd'],
              accent: '#7fc46b', roofType: 'gable' },
    plaza:  { roofs: ['#7a4a35', '#8f5a3d', '#6b4230'], walls: ['#f0e2c8', '#e7d5b4'],
              accent: '#e3b341', roofType: 'tile' },
    sakura: { roofs: ['#b5546e', '#c96a84', '#9c4660'], walls: ['#f7e8e4', '#f3dcd2', '#fdf2ec'],
              accent: '#ff9ec4', roofType: 'tile' },
    harbor: { roofs: ['#3d6b8f', '#54809e', '#2f5878'], walls: ['#f2f4f0', '#e2ebe8', '#f7efe0'],
              accent: '#e86a5c', roofType: 'gable' },
    onsen:  { roofs: ['#4a3a30', '#5c483a', '#3c2f28'], walls: ['#e8dcc4', '#dcc9a8'],
              accent: '#3d9e8f', roofType: 'tile' },
    oasis:  { roofs: ['#c98d5a', '#b87a48', '#d8a06a'], walls: ['#f0dcba', '#e8cfa4', '#f6e8cc'],
              accent: '#c65d3d', roofType: 'flat' }
  };
  var buildings = [];
  function clearOf(x, y, w, h) {
    var cx = x + w / 2, cy = y + h / 2;
    if (roadDist(cx, cy) < Math.max(w, h) * 0.72 + 58) return false;
    if (riverDist(cx, cy) < 190 || inLake(cx, cy, 90) || inSea(cx, cy, 90) || inPond(cx, cy, 90)) return false;
    if (Math.hypot(cx - volcano.x, cy - volcano.y) < 620) return false;
    if (Math.hypot(cx - 2200, cy - 1600) < 330) return false;      /* plaza square */
    if (Math.hypot(cx - 1860, cy - 1740) < 300) return false;      /* spawn clearing */
    if (cy < 980 && (Math.abs(cx - 6400) < 310 || Math.abs(cx - 2200) < 310)) return false; /* snow passes */
    for (var i = 0; i < buildings.length; i++) {
      var b = buildings[i];
      if (x < b.x + b.w + 110 && x + w + 110 > b.x && y < b.y + b.h + 110 && y + h + 110 > b.y) return false;
    }
    return true;
  }
  function district(cx, cy, styleId, count, spread) {
    var placed = 0, guard = 0;
    while (placed < count && guard++ < count * 60) {
      var ang = R() * Math.PI * 2, dist = 190 + Math.pow(R(), 0.7) * spread;
      var w = rr(118, 196), h = rr(104, 168);
      var x = cx + Math.cos(ang) * dist - w / 2, y = cy + Math.sin(ang) * dist * 0.82 - h / 2;
      if (x < 90 || y < 120 || x + w > W - 90 || y + h > H - 90) continue;
      if (!clearOf(x, y, w, h)) continue;
      var st = styles[styleId];
      buildings.push({ x: x, y: y, w: w, h: h, style: styleId,
        roof: pick(st.roofs), wall: pick(st.walls), accent: st.accent, roofType: st.roofType,
        seed: R() * 1000, floors: styleId === 'modern' ? 2 + Math.floor(R() * 3) : 1 + Math.floor(R() * 2) });
      addCollider({ x: x + 12, y: y + 16, w: w - 24, h: h - 28 });
      placed++;
    }
  }
  district(880, 740, 'modern', 14, 600);
  district(3560, 690, 'wabi', 14, 600);
  district(820, 2460, 'retro', 14, 600);
  district(3600, 2460, 'fern', 10, 560);
  district(2200, 1600, 'plaza', 7, 660);
  district(6400, 1050, 'sakura', 13, 640);
  district(7650, 5450, 'harbor', 14, 660);
  district(5700, 4400, 'onsen', 12, 620);
  district(1500, 5550, 'oasis', 11, 620);

  /* ---------- nature & props ---------- */
  var trees = [], rocks = [], cacti = [], lamps = [], benches = [], flowers = [];
  function scatterOK(x, y, roadPad) {
    return x > 70 && y > 70 && x < W - 70 && y < H - 70 && Math.hypot(x - 1860, y - 1740) > 190 &&
      roadDist(x, y) > (roadPad || 62) && riverDist(x, y) > 105 && !inLake(x, y, 40) &&
      !inSea(x, y, 40) && !inPond(x, y, 30) &&
      Math.hypot(x - volcano.x, y - volcano.y) > 380 && !collides(x, y, 26);
  }
  function addTree(x, y, kind) {
    var t = { x: x, y: y, kind: kind, s: rr(0.8, 1.45), seed: R() * 1000 };
    trees.push(t); addCollider({ x: x, y: y + 6, r: 10 });
  }
  var i, x, y;
  for (i = 0; i < 520; i++) {  /* Fernwood forest */
    x = 3600 + (R() - 0.5) * 1500; y = 2460 + (R() - 0.5) * 1180;
    if (scatterOK(x, y, 58)) addTree(x, y, R() < 0.72 ? 'fern' : 'round');
  }
  for (i = 0; i < 300; i++) {  /* general woodland */
    x = rr(120, W - 120); y = rr(520, H - 140);
    if (scatterOK(x, y, 66) && Math.hypot(x - 2200, y - 1600) > 380) addTree(x, y, R() < 0.4 ? 'pine' : 'round');
  }
  for (i = 0; i < 170; i++) {  /* snow pines */
    x = rr(120, W - 120); y = rr(120, 560);
    if (scatterOK(x, y, 60)) addTree(x, y, 'snowpine');
  }
  for (i = 0; i < 90; i++) {   /* desert cacti + rocks */
    x = 2200 + (R() - 0.5) * 1900; y = 2820 + (R() - 0.5) * 560;
    if (scatterOK(x, y, 60)) { cacti.push({ x: x, y: y, s: rr(0.8, 1.4), seed: R() * 9 }); addCollider({ x: x, y: y, r: 11 }); }
  }
  for (i = 0; i < 130; i++) {  /* mountain rocks along the north ridge (pass at x=2200) */
    x = rr(90, W - 90); y = rr(70, 430) - Math.abs(x - 2200) * 0.012;
    if (Math.abs(x - 2200) < 150 && y > 130) continue;      /* keep the pass open */
    if (roadDist(x, y) < 95) continue;
    var rk = { x: x, y: y, r: rr(34, 86), seed: R() * 1000, snow: true };
    rocks.push(rk); addCollider({ x: x, y: y, r: rk.r * 0.68 });
  }
  for (i = 0; i < 70; i++) {
    x = rr(140, W - 140); y = rr(560, H - 160);
    if (scatterOK(x, y, 70)) { var r2 = { x: x, y: y, r: rr(18, 44), seed: R() * 1000 }; rocks.push(r2); addCollider({ x: x, y: y, r: r2.r * 0.66 }); }
  }
  /* ---- v5 biomes ---- */
  var reeds = [];
  for (i = 0; i < 420; i++) {  /* Sakura Vale cherry grove */
    x = 6400 + (R() - 0.5) * 1900; y = 1050 + (R() - 0.5) * 1350;
    if (scatterOK(x, y, 56)) addTree(x, y, R() < 0.78 ? 'cherry' : 'round');
  }
  for (i = 0; i < 700; i++) {  /* eastern + southern woodland */
    x = rr(4400, W - 140); y = rr(560, H - 140);
    if (scatterOK(x, y, 66)) addTree(x, y, R() < 0.35 ? 'pine' : 'round');
  }
  for (i = 0; i < 650; i++) {  /* southern woodland + meadows */
    x = rr(140, 6200); y = rr(3300, H - 140);
    if (scatterOK(x, y, 66)) addTree(x, y, R() < 0.3 ? 'pine' : 'round');
  }
  for (i = 0; i < 260; i++) {  /* Reedmarsh reeds around the ponds */
    var pd = pick(ponds.slice(0, 3)), pa = R() * Math.PI * 2, prad = rr(0.92, 1.22);
    x = pd.x + Math.cos(pa) * pd.rx * prad; y = pd.y + Math.sin(pa) * pd.ry * prad;
    if (roadDist(x, y) > 55 && !collides(x, y, 14)) reeds.push({ x: x, y: y, s: rr(0.8, 1.5), seed: R() * 9 });
  }
  for (i = 0; i < 150; i++) {  /* harbor + oasis palms */
    var pc = R() < 0.55 ? [7650, 5450] : [1500, 5550];
    x = pc[0] + (R() - 0.5) * 1500; y = pc[1] + (R() - 0.5) * 1150;
    if (scatterOK(x, y, 58)) addTree(x, y, 'palm');
  }
  for (i = 0; i < 220; i++) {  /* onsen pines */
    x = 5700 + (R() - 0.5) * 1600; y = 4400 + (R() - 0.5) * 1250;
    if (scatterOK(x, y, 58)) addTree(x, y, R() < 0.6 ? 'pine' : 'round');
  }
  for (i = 0; i < 160; i++) {  /* volcano basalt ring + ember rocks */
    var va = R() * Math.PI * 2, vd = rr(330, 780);
    x = volcano.x + Math.cos(va) * vd; y = volcano.y + Math.sin(va) * vd * 0.86;
    if (roadDist(x, y) < 90 || x > W - 90 || y < 90 || y > H - 90) continue;
    var vr = { x: x, y: y, r: rr(24, 70), seed: R() * 1000, ember: true };
    rocks.push(vr); addCollider({ x: x, y: y, r: vr.r * 0.66 });
  }
  for (i = 0; i < 130; i++) {  /* oasis + southern desert cacti */
    x = 1500 + (R() - 0.5) * 2400; y = 5550 + (R() - 0.5) * 1300;
    if (scatterOK(x, y, 60)) { cacti.push({ x: x, y: y, s: rr(0.8, 1.4), seed: R() * 9 }); addCollider({ x: x, y: y, r: 11 }); }
  }
  for (i = 0; i < 240; i++) {  /* north ridge extends east (passes at 2200 + 6400) */
    x = rr(4400, W - 90); y = rr(70, 430) - Math.abs(x - 6400) * 0.008;
    if (Math.abs(x - 6400) < 170 && y > 120) continue;
    if (roadDist(x, y) < 95) continue;
    var rk2 = { x: x, y: y, r: rr(34, 86), seed: R() * 1000, snow: true };
    rocks.push(rk2); addCollider({ x: x, y: y, r: rk2.r * 0.68 });
  }
  for (i = 0; i < 160; i++) {  /* scattered boulders, new lands */
    x = rr(140, W - 140); y = rr(560, H - 160);
    if ((x > 4400 || y > 3200) && scatterOK(x, y, 70)) {
      var r3 = { x: x, y: y, r: rr(18, 48), seed: R() * 1000 };
      rocks.push(r3); addCollider({ x: x, y: y, r: r3.r * 0.66 });
    }
  }
  roads.forEach(function (line) {   /* street lamps + benches along roads */
    for (var s = 0; s < line.length - 1; s++) {
      var a = line[s], b = line[s + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
      for (var d = 130; d < len; d += 300) {
        var t = d / len, px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t;
        var nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, side = (Math.floor(d / 300) % 2) ? 1 : -1;
        var lx = px + nx * 58 * side, ly = py + ny * 58 * side;
        if (riverDist(lx, ly) > 95 && !inLake(lx, ly, 20) && !inSea(lx, ly, 20) && !inPond(lx, ly, 20) && !collides(lx, ly, 18)) lamps.push({ x: lx, y: ly });
        if (R() < 0.4) {
          var bx = px - nx * 60 * side, by = py - ny * 60 * side;
          if (riverDist(bx, by) > 95 && !collides(bx, by, 18)) benches.push({ x: bx, y: by, ang: Math.atan2(b.y - a.y, b.x - a.x) });
        }
      }
    }
  });
  for (i = 0; i < 2400; i++) {
    x = rr(90, W - 90); y = rr(500, H - 110);
    if (roadDist(x, y) > 52 && riverDist(x, y) > 82 && !inLake(x, y, 16) && !inSea(x, y, 16) && !inPond(x, y, 12))
      flowers.push({ x: x, y: y, c: pick(['#ffd98a', '#ff9ec4', '#ffffff', '#c4a8ff', '#ffb199']), s: rr(2, 4.4) });
  }

  /* ---------- landmarks, portals, NPCs, materials ---------- */
  var landmarks = [
    { kind: 'clocktower', x: 2200, y: 1430, name: 'Atelier Clock Tower' },
    { kind: 'spire', x: 880, y: 560, name: 'Glass Spire' },
    { kind: 'pagoda', x: 3560, y: 500, name: 'Wabi Pagoda' },
    { kind: 'neonarch', x: 820, y: 2280, name: 'Neon Arch' },
    { kind: 'motherfern', x: 3600, y: 2290, name: 'The Mother Fern' },
    { kind: 'windmill', x: 1660, y: 2760, name: 'Dune Windmill' },
    { kind: 'lighthouse', x: 2760, y: 1320, name: 'Mirror Lake Light' },
    { kind: 'torii', x: 6400, y: 760, name: 'Sakura Torii' },
    { kind: 'volcano', x: 8050, y: 2450, name: 'Mount Ember' },
    { kind: 'tower', x: 7420, y: 1980, name: 'Ancient Watchtower' },
    { kind: 'lighthouse', x: 8380, y: 5050, name: 'Harborlight Beacon' },
    { kind: 'waterfall', x: 2520, y: 4620, name: 'Reedmarsh Falls' },
    { kind: 'windmill', x: 5050, y: 5450, name: 'Meadow Windmill' },
    { kind: 'windmill', x: 5450, y: 5750, name: 'Meadow Windmill' },
    { kind: 'windmill', x: 4800, y: 5850, name: 'Meadow Windmill' }
  ];
  landmarks.forEach(function (l) { addCollider({ x: l.x, y: l.y + 16, r: 36 }); });

  var portals = [
    { id: 'showhome', name: 'The Occupied Show Home', x: 1330, y: 1080, color: '#ffd98a',
      blurb: 'A luxury show home seized by the badges. Boss inside.' },
    { id: 'datacenter', name: 'AI Data Center', x: 2920, y: 2680, color: '#7fd4e8',
      blurb: 'Server-rack maze. Dense badges, rare brass.' },
    { id: 'mansion', name: 'The Commission Mansion', x: 3180, y: 1030, color: '#ff9ec4',
      blurb: 'Timed clear-out. Rare furniture reward.' }
  ];
  portals.forEach(function (p) { addCollider({ x: p.x, y: p.y - 34, r: 33 }); });

  var npcs = [
    { id: 'odette', name: 'Odette', role: 'Client', x: 2060, y: 1720, color: '#c65d7b' },
    { id: 'marco', name: 'Marco', role: 'Modern Heights Agent', x: 980, y: 880, color: '#3d6b8f' },
    { id: 'yuki', name: 'Yuki', role: 'Tea House Owner', x: 3460, y: 820, color: '#8a5a3c' },
    { id: 'rosa', name: 'Rosa', role: 'Diner Owner', x: 920, y: 2340, color: '#c65d5d' },
    { id: 'fern', name: 'Fern', role: 'Botanist', x: 3500, y: 2580, color: '#3f6b4a' },
    { id: 'hana', name: 'Hana', role: 'Sakura Florist', x: 6520, y: 1180, color: '#c96a84' },
    { id: 'marlowe', name: 'Marlowe', role: 'Harbor Captain', x: 7580, y: 5320, color: '#3d6b8f' },
    { id: 'sana', name: 'Sana', role: 'Onsen Keeper', x: 5620, y: 4520, color: '#3d9e8f' },
    { id: 'omar', name: 'Omar', role: 'Bazaar Merchant', x: 1620, y: 5420, color: '#c65d3d' }
  ];

  /* Fast-travel signposts: discover by walking near, travel with E. */
  var fastTravel = [
    { id: 'plaza', name: 'Atelier Plaza', x: 2320, y: 1740 },
    { id: 'modern', name: 'Modern Heights', x: 1000, y: 900 },
    { id: 'wabi', name: 'Wabi-Sabi Old Town', x: 3440, y: 840 },
    { id: 'retro', name: 'Retro Row', x: 940, y: 2360 },
    { id: 'fern', name: 'Fernwood', x: 3480, y: 2600 },
    { id: 'sakura', name: 'Sakura Vale', x: 6400, y: 1220 },
    { id: 'onsen', name: 'Onsen Town', x: 5700, y: 4560 },
    { id: 'harbor', name: 'Harborlight Port', x: 7650, y: 5600 },
    { id: 'oasis', name: 'Oasis Bazaar', x: 1500, y: 5700 },
    { id: 'reed', name: 'Reedmarsh', x: 3400, y: 5280 }
  ];

  var materialNodes = [];
  var nodeKinds = [
    ['oak', 1500, 900], ['marble', 1050, 620], ['brass', 2600, 2700], ['velvet', 760, 2620],
    ['fern', 3820, 2620], ['neon', 640, 2280], ['oak', 3300, 900], ['marble', 3560, 1080],
    ['brass', 1900, 2900], ['velvet', 2380, 1900], ['fern', 3380, 2280], ['neon', 1040, 2580],
    ['oak', 6150, 900], ['velvet', 6700, 1300], ['neon', 6400, 700], ['marble', 7400, 2100],
    ['brass', 7700, 3000], ['oak', 7000, 3400], ['fern', 3100, 4900], ['fern', 3700, 5450],
    ['marble', 5450, 4200], ['oak', 5950, 4650], ['brass', 7900, 5200], ['velvet', 7350, 5650],
    ['neon', 8000, 5750], ['brass', 1250, 5300], ['velvet', 1800, 5800], ['oak', 4700, 3600],
    ['fern', 5200, 5400], ['marble', 6600, 4200], ['oak', 2600, 3900], ['neon', 5600, 6000]
  ];
  nodeKinds.forEach(function (n) {
    for (var k = 0; k < 6; k++) {
      for (var attempt = 0; attempt < 40; attempt++) {
        var nx = n[1] + (R() - 0.5) * 520, ny = n[2] + (R() - 0.5) * 460;
        if (scatterOK(nx, ny, 24)) {
          materialNodes.push({ item: n[0], x: nx, y: ny, taken: false, seed: R() * 9 });
          break;
        }
      }
    }
  });
  /* NPCs + signposts must never end up inside scenery */
  npcs.forEach(function (npc) {
    var sn = AA.snapWalkable(npc.x, npc.y, 16);
    npc.x = sn.x; npc.y = sn.y;
  });

  /* Clear scenery out of road corridors + around key points, then rebuild
     the collider grid (dense forest must never wall in a portal/NPC). */
  (function clearCorridors() {
    var keyPts = portals.concat(npcs).concat(fastTravel);
    function blocked(x, y) {
      if (roadDist(x, y) < 82) return true;
      if (y < 620 && (Math.abs(x - 2200) < 200 || Math.abs(x - 6400) < 200)) return true; /* snow passes */
      for (var i = 0; i < keyPts.length; i++)
        if (Math.hypot(x - keyPts[i].x, y - keyPts[i].y) < 175) return true;
      return false;
    }
    trees = trees.filter(function (t) { return !blocked(t.x, t.y); });
    rocks = rocks.filter(function (r) { return !blocked(r.x, r.y); });
    cacti = cacti.filter(function (c) { return !blocked(c.x, c.y); });
    colliders = []; grid = {};
    buildings.forEach(function (b) { addCollider({ x: b.x + 12, y: b.y + 16, w: b.w - 24, h: b.h - 28 }); });
    trees.forEach(function (t) { addCollider({ x: t.x, y: t.y + 6, r: 10 }); });
    rocks.forEach(function (r) { addCollider({ x: r.x, y: r.y, r: r.r * 0.66 }); });
    cacti.forEach(function (c) { addCollider({ x: c.x, y: c.y, r: 11 }); });
    landmarks.forEach(function (l) { addCollider({ x: l.x, y: l.y + 16, r: 36 }); });
    portals.forEach(function (pt) { addCollider({ x: pt.x, y: pt.y - 34, r: 33 }); });
    npcs.forEach(function (npc) {
      var sn = AA.snapWalkable(npc.x, npc.y, 16);
      npc.x = sn.x; npc.y = sn.y;
    });
  })();

  /* Decorations Aria unlocks at the plaza (one per finished commission). */
  var plazaDecor = [
    { kind: 'rug', x: 2060, y: 1560 }, { kind: 'lamp', x: 2340, y: 1560 },
    { kind: 'shelf', x: 2060, y: 1660 }, { kind: 'sofa', x: 2340, y: 1660 },
    { kind: 'plantwall', x: 2200, y: 1500 }, { kind: 'gold', x: 2200, y: 1700 }
  ];

  AA.GEO = {
    river: river, bridges: bridges, lake: lake, roads: roads, zones: zones,
    buildings: buildings, trees: trees, rocks: rocks, cacti: cacti,
    lamps: lamps, benches: benches, flowers: flowers,
    landmarks: landmarks, portals: portals, npcs: npcs,
    materialNodes: materialNodes, plazaDecor: plazaDecor,
    sea: sea, ponds: ponds, volcano: volcano, reeds: reeds, fastTravel: fastTravel,
    riverDist: riverDist, roadDist: roadDist, inLake: inLake, onBridge: onBridge,
    inSea: inSea, inPond: inPond
  };
})();
