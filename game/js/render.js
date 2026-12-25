/* Atelier Continent — render.js  (v7: pixel 2.5D RPG)
   PROJECTION: oblique / cabinet — ground plane keeps world (x,y) so
   collision, saves, minimap and logic are untouched; every entity is
   extruded upward (+ side face offset) and depth-sorted by base Y.
   PERFORMANCE: ground/roads/water pre-rendered into 512px LRU tiles;
   buildings/trees/landmarks/props pre-rendered ONCE into per-object
   sprite canvases, then blitted in depth order with view culling.
   Dungeon floor pre-renders; walls+furniture depth-sort per frame. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};
  var G = AA.GEO, TILE = 512, MAXTILES = 42;  /* v5: bigger map, same per-frame cost */
  var tileCache = new Map();
  var dungeonCache = {};
  var stats = { tilesDrawn: 0, tilesRendered: 0, entitiesDrawn: 0, cacheSize: 0 };
  AA.renderStats = stats;

  function hash(x, y) {
    var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(c1, c2, t) {
    return 'rgb(' + Math.round(lerp(c1[0], c2[0], t)) + ',' +
      Math.round(lerp(c1[1], c2[1], t)) + ',' + Math.round(lerp(c1[2], c2[2], t)) + ')';
  }
  /* Biome colour at a point: snow north, desert south, fernwood SE,
     plaza stone, meadow elsewhere — smoothly blended. */
  function groundColor(x, y) {
    var c = [116, 168, 92];                                    /* meadow */
    var fern = Math.max(0, 1 - Math.hypot(x - 3600, y - 2460) / 1050);
    c = [lerp(c[0], 74, fern), lerp(c[1], 138, fern), lerp(c[2], 78, fern)];
    var desert = Math.max(0, 1 - Math.hypot((x - 2200) / 1.5, y - 2880) / 620);
    c = [lerp(c[0], 226, desert), lerp(c[1], 196, desert), lerp(c[2], 138, desert)];
    var snow = Math.max(0, Math.min(1, (560 - y) / 340));
    c = [lerp(c[0], 238, snow), lerp(c[1], 244, snow), lerp(c[2], 250, snow)];
    /* v5 biomes */
    var sakura = Math.max(0, 1 - Math.hypot(x - 6400, y - 1050) / 1050);
    c = [lerp(c[0], 168, sakura), lerp(c[1], 196, sakura), lerp(c[2], 128, sakura)];
    var ember = Math.max(0, 1 - Math.hypot(x - 8050, y - 2450) / 980);
    c = [lerp(c[0], 92, ember), lerp(c[1], 76, ember), lerp(c[2], 70, ember)];
    var reed = Math.max(0, 1 - Math.hypot((x - 3400) / 1.25, y - 5150) / 900);
    c = [lerp(c[0], 86, reed), lerp(c[1], 150, reed), lerp(c[2], 108, reed)];
    var oasis = Math.max(0, 1 - Math.hypot((x - 1500) / 1.3, y - 5550) / 850);
    c = [lerp(c[0], 232, oasis), lerp(c[1], 202, oasis), lerp(c[2], 144, oasis)];
    var harborSand = Math.max(0, 1 - Math.hypot(x - 7900, y - 5450) / 1050);
    c = [lerp(c[0], 222, harborSand * 0.8), lerp(c[1], 204, harborSand * 0.8), lerp(c[2], 160, harborSand * 0.8)];
    var plaza = Math.max(0, 1 - Math.hypot(x - 2200, y - 1600) / 430);
    c = [lerp(c[0], 196, plaza * 0.85), lerp(c[1], 182, plaza * 0.85), lerp(c[2], 158, plaza * 0.85)];
    var n = (hash(Math.floor(x / 90), Math.floor(y / 90)) - 0.5) * 17;
    function q(v) { return Math.max(0, Math.min(255, Math.round((v + n) / 14) * 14)); } /* pixel palette */
    return 'rgb(' + q(c[0]) + ',' + q(c[1]) + ',' + q(c[2]) + ')';
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }

  /* ---------------- static tile painting ---------------- */
  function paintGround(ctx, ox, oy) {
    var step = 32; /* v7 pixel tiles */
    for (var y = oy; y < oy + TILE; y += step) {
      for (var x = ox; x < ox + TILE; x += step) {
        ctx.fillStyle = groundColor(x + step / 2, y + step / 2);
        ctx.fillRect(x - ox, y - oy, step, step);
        if (((x / step) + (y / step)) % 2 === 0) { /* checker dither */
          ctx.fillStyle = 'rgba(255,255,255,.055)';
          ctx.fillRect(x - ox, y - oy, step, step);
        } else {
          ctx.fillStyle = 'rgba(10,20,40,.06)';
          ctx.fillRect(x - ox, y - oy, step, step);
        }
        if (hash(x / step, y / step) > 0.86) { /* pixel detail clump */
          ctx.fillStyle = 'rgba(20,60,40,.28)';
          ctx.fillRect(x - ox + 6, y - oy + 18, 4, 10);
          ctx.fillRect(x - ox + 14, y - oy + 14, 4, 14);
          ctx.fillRect(x - ox + 22, y - oy + 20, 4, 8);
        }
      }
    }
    /* grass speckle / sand ripples, deterministic per tile */
    var R = AA.rng((ox * 73856093) ^ (oy * 19349663));
    for (var i = 0; i < 260; i++) {
      var x2 = R() * TILE, y2 = R() * TILE, wy = oy + y2;
      if (wy < 520) { ctx.fillStyle = 'rgba(255,255,255,.5)'; }
      else if (wy > 2500 && Math.abs(ox + x2 - 2200) < 1150) { ctx.fillStyle = 'rgba(190,150,90,.35)'; }
      else { ctx.fillStyle = R() < 0.5 ? 'rgba(60,110,52,.35)' : 'rgba(168,214,120,.32)'; }
      ctx.fillRect(x2, y2, 3.2, 6.5);
    }
  }

  function paintWater(ctx, ox, oy) {
    ctx.save(); ctx.translate(-ox, -oy);
    /* lake */
    var lake = G.lake;
    if (lake.x + lake.rx > ox && lake.x - lake.rx < ox + TILE && lake.y + lake.ry > oy && lake.y - lake.ry < oy + TILE) {
      ctx.fillStyle = '#d9c493';
      ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx + 26, lake.ry + 24, 0, 0, 7); ctx.fill();
      var lg = ctx.createRadialGradient(lake.x - 120, lake.y - 80, 60, lake.x, lake.y, lake.rx);
      lg.addColorStop(0, '#8fd8e8'); lg.addColorStop(0.6, '#4aa8c8'); lg.addColorStop(1, '#2f7fa8');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx, lake.ry, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3;
      for (var i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse(lake.x, lake.y, lake.rx * (0.35 + i * 0.09), lake.ry * (0.35 + i * 0.09),
          0, i * 0.9, i * 0.9 + 1.5);
        ctx.stroke();
      }
    }
    /* v5: SE sea + ponds (wetland / oasis / onsen / sakura) */
    if (G.sea.x - G.sea.rx < ox + TILE && G.sea.y - G.sea.ry < oy + TILE && G.sea.y + G.sea.ry > oy) {
      ctx.fillStyle = '#e6d3a3';
      ctx.beginPath(); ctx.ellipse(G.sea.x, G.sea.y, G.sea.rx + 30, G.sea.ry + 28, 0, 0, 7); ctx.fill();
      var sg = ctx.createRadialGradient(G.sea.x - 500, G.sea.y - 400, 120, G.sea.x, G.sea.y, G.sea.rx);
      sg.addColorStop(0, '#7fd0e8'); sg.addColorStop(0.55, '#3f9ec4'); sg.addColorStop(1, '#2a6f9e');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.ellipse(G.sea.x, G.sea.y, G.sea.rx, G.sea.ry, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
      for (var wi = 0; wi < 9; wi++) {
        ctx.beginPath();
        ctx.ellipse(G.sea.x, G.sea.y, G.sea.rx * (0.3 + wi * 0.08), G.sea.ry * (0.3 + wi * 0.08),
          0, wi * 1.1, wi * 1.1 + 1.2);
        ctx.stroke();
      }
    }
    G.ponds.forEach(function (pd) {
      if (pd.x + pd.rx < ox || pd.x - pd.rx > ox + TILE || pd.y + pd.ry < oy || pd.y - pd.ry > oy + TILE) return;
      ctx.fillStyle = '#d9c493';
      ctx.beginPath(); ctx.ellipse(pd.x, pd.y, pd.rx + 20, pd.ry + 18, 0, 0, 7); ctx.fill();
      var pg = ctx.createRadialGradient(pd.x - 60, pd.y - 40, 30, pd.x, pd.y, pd.rx);
      pg.addColorStop(0, '#a8e0d8'); pg.addColorStop(0.6, '#5db8b0'); pg.addColorStop(1, '#3d8f96');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.6;
      for (var pi = 0; pi < 4; pi++) {
        ctx.beginPath();
        ctx.ellipse(pd.x, pd.y, pd.rx * (0.35 + pi * 0.16), pd.ry * (0.35 + pi * 0.16),
          0, pi * 1.4, pi * 1.4 + 1.6);
        ctx.stroke();
      }
    });
    /* river: sandy bank, water, sparkle line */
    function strokeRiver(width, style) {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      G.river.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.stroke();
    }
    strokeRiver(104, '#d9c493');
    var rg = ctx.createLinearGradient(1900, 0, 2500, 0);
    rg.addColorStop(0, '#3f96bd'); rg.addColorStop(0.5, '#6fc3dd'); rg.addColorStop(1, '#357fa6');
    strokeRiver(78, rg);
    ctx.setLineDash([26, 44]); strokeRiver(7, 'rgba(255,255,255,.5)'); ctx.setLineDash([]);
    /* bridges */
    G.bridges.forEach(function (by) {
      var bx = 2180 + Math.sin(by / 520) * 190 + Math.sin(by / 211) * 55;
      ctx.fillStyle = 'rgba(30,40,36,.28)';
      ctx.fillRect(bx - 150, by - 44, 300, 104);
      var bg = ctx.createLinearGradient(bx, by - 58, bx, by + 58);
      bg.addColorStop(0, '#b08a5e'); bg.addColorStop(0.5, '#c9a06c'); bg.addColorStop(1, '#96754e');
      ctx.fillStyle = bg; ctx.fillRect(bx - 158, by - 58, 316, 116);
      ctx.strokeStyle = 'rgba(90,62,36,.55)'; ctx.lineWidth = 3;
      for (var px = bx - 146; px < bx + 150; px += 26) {
        ctx.beginPath(); ctx.moveTo(px, by - 58); ctx.lineTo(px, by + 58); ctx.stroke();
      }
      ctx.fillStyle = '#7a5a38';
      ctx.fillRect(bx - 158, by - 66, 316, 10); ctx.fillRect(bx - 158, by + 56, 316, 10);
      for (var post = bx - 150; post <= bx + 150; post += 50) {
        ctx.fillRect(post - 4, by - 78, 8, 24); ctx.fillRect(post - 4, by + 54, 8, 24);
      }
    });
    ctx.restore();
  }

  function paintRoads(ctx, ox, oy) {
    ctx.save(); ctx.translate(-ox, -oy);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    G.roads.forEach(function (line) {
      function stroke(w, style, dash) {
        ctx.strokeStyle = style; ctx.lineWidth = w;
        ctx.setLineDash(dash || []);
        ctx.beginPath();
        line.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.stroke(); ctx.setLineDash([]);
      }
      stroke(96, 'rgba(120,104,80,.55)');
      stroke(84, '#c9b18c');
      stroke(74, '#d8c49c');
      stroke(5, 'rgba(255,250,230,.75)', [30, 34]);
    });
    /* plaza paving rings */
    ctx.strokeStyle = 'rgba(140,118,88,.65)';
    [120, 205, 295].forEach(function (r) {
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(2200, 1600, r, 0, 7); ctx.stroke();
    });
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.arc(2200, 1600, 104, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b89a68'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(2200, 1600, 104, 0, 7); ctx.stroke();
    ctx.restore();
  }

  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
    var g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
    var b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  /* A detailed micro-isometric building: garden, shadow, walls with lit
     windows and door, layered roof with ridge, tiles, chimney, skylight. */
  /* v7 2.5D building: front wall + right side wall + roof top face.
     Footprint (b.x,b.y,b.w,b.h) is the ground plot; the house body sits
     on the south edge so the front door faces the street (+y). */
  var DEPTH_X = 30, DEPTH_Y = -20; /* oblique extrusion vector */
  function poly(ctx, pts, fill) {
    ctx.fillStyle = fill; ctx.beginPath();
    pts.forEach(function (pt, i) { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
    ctx.closePath(); ctx.fill();
  }
  function paintBuilding(ctx, b) {
    var R = AA.rng(Math.floor(b.seed * 1000) + 7);
    var baseY = b.y + b.h;                       /* ground line (sort Y) */
    var wallH = 62 + b.floors * 34;              /* facade height */
    var topY = baseY - wallH;
    var dx = DEPTH_X, dy = DEPTH_Y;
    /* long cast shadow + garden plot */
    poly(ctx, [[b.x - 8, baseY + 4], [b.x + b.w + dx + 46, baseY + dy + 26],
               [b.x + b.w + dx + 10, baseY + 22], [b.x - 8, baseY + 22]], 'rgba(16,24,44,.30)');
    ctx.fillStyle = 'rgba(70,130,70,.5)';
    ctx.fillRect(b.x - 12, baseY - 4, b.w + 24, 16);
    for (var f = 0; f < 9; f++) {
      ctx.fillStyle = ['#ff9ec4', '#ffd23e', '#ff5fa2', '#fff'][f % 4];
      ctx.fillRect(b.x - 6 + R() * (b.w + 8), baseY + 1 + R() * 8, 5, 5);
    }
    /* right side wall (darker) */
    poly(ctx, [[b.x + b.w, topY], [b.x + b.w + dx, topY + dy],
               [b.x + b.w + dx, baseY + dy], [b.x + b.w, baseY]], shade(b.wall, 0.68));
    /* side windows */
    for (var fl2 = 0; fl2 < b.floors; fl2++) {
      var sy = topY + 16 + fl2 * 34;
      poly(ctx, [[b.x + b.w + 5, sy], [b.x + b.w + dx - 4, sy + dy + 3],
                 [b.x + b.w + dx - 4, sy + dy + 19], [b.x + b.w + 5, sy + 16]],
           R() < 0.7 ? '#ffe9a8' : '#33506b');
    }
    /* front facade */
    ctx.fillStyle = b.wall; ctx.fillRect(b.x, topY, b.w, wallH);
    ctx.fillStyle = shade(b.wall, 0.88); ctx.fillRect(b.x, baseY - 14, b.w, 14); /* plinth */
    /* pixel brick courses */
    ctx.fillStyle = 'rgba(90,70,50,.16)';
    for (var by2 = topY + 12; by2 < baseY - 16; by2 += 16) ctx.fillRect(b.x + 3, by2, b.w - 6, 2);
    /* front windows: pixel frames, lit glass, shutters */
    var cols = Math.max(2, Math.floor(b.w / 46));
    for (var fl = 0; fl < b.floors; fl++) {
      for (var c = 0; c < cols; c++) {
        var wx = b.x + 14 + c * (b.w - 28) / Math.max(1, cols - 1) - 10;
        var wy = topY + 14 + fl * 34;
        if (fl === b.floors - 1 && Math.abs(wx + 10 - (b.x + b.w / 2)) < 26) continue; /* door bay */
        ctx.fillStyle = shade(b.accent, 0.8); ctx.fillRect(wx - 4, wy, 4, 22); ctx.fillRect(wx + 20, wy, 4, 22);
        ctx.fillStyle = '#2b2f36'; ctx.fillRect(wx - 2, wy - 2, 24, 26);
        ctx.fillStyle = R() < 0.72 ? '#ffe9a8' : '#3d6b8f'; ctx.fillRect(wx, wy, 20, 22);
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(wx + 3, wy + 3, 6, 8);
        ctx.fillStyle = '#2b2f36'; ctx.fillRect(wx + 9, wy, 2, 22); ctx.fillRect(wx, wy + 10, 20, 2);
      }
    }
    /* door + step + awning + lantern */
    var doorX = b.x + b.w / 2 - 14;
    ctx.fillStyle = '#5a4030'; ctx.fillRect(doorX - 3, baseY - 46, 34, 46);
    ctx.fillStyle = shade(b.accent, 0.92); ctx.fillRect(doorX, baseY - 43, 28, 43);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(doorX + 6, baseY - 38, 16, 14);
    ctx.fillStyle = '#ffd23e'; ctx.fillRect(doorX + 22, baseY - 22, 4, 4);
    ctx.fillStyle = '#9a8a72'; ctx.fillRect(doorX - 8, baseY, 44, 7);
    poly(ctx, [[doorX - 12, baseY - 50], [doorX + 40, baseY - 50],
               [doorX + 34, baseY - 40], [doorX - 6, baseY - 40]], b.accent);
    ctx.fillStyle = '#ffe3a1'; ctx.fillRect(doorX + 38, baseY - 42, 7, 9);
    /* neon sign strip (cyber erosion) */
    if (R() < 0.75) {
      ctx.fillStyle = R() < 0.5 ? '#ff2ea6' : '#00e5ff';
      ctx.fillRect(b.x + 8, topY + 4, b.w - 16, 5);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (var nx = b.x + 14; nx < b.x + b.w - 18; nx += 16) if (R() < 0.7) ctx.fillRect(nx, topY + 5, 8, 3);
    }
    /* roof: top face (parallelogram) + ridge */
    var roofY = topY - (b.roofType === 'flat' ? 8 : 30);
    if (b.roofType === 'flat') {
      poly(ctx, [[b.x - 5, topY], [b.x - 5 + dx, topY + dy],
                 [b.x + b.w + 5 + dx, topY + dy], [b.x + b.w + 5, topY]], shade(b.roof, 1.12));
      ctx.fillStyle = shade(b.roof, 0.85); ctx.fillRect(b.x - 5, topY - 7, b.w + 10, 8);
      ctx.fillStyle = '#8a97a5'; ctx.fillRect(b.x + b.w * 0.62, topY + dy - 12, 30, 14); /* AC unit */
      ctx.fillStyle = '#5df68a'; ctx.fillRect(b.x + b.w * 0.62 + 4, topY + dy - 9, 5, 5);
      if (R() < 0.5) { /* rooftop garden */
        ctx.fillStyle = '#4da35e'; ctx.fillRect(b.x + 12, topY + dy + 2, 52, 14);
        ctx.fillStyle = '#ff9ec4'; ctx.fillRect(b.x + 20, topY + dy + 5, 6, 6); ctx.fillRect(b.x + 42, topY + dy + 7, 6, 6);
      }
    } else {
      /* gable/tile: front slope + side slope + ridge cap */
      poly(ctx, [[b.x - 8, topY + 2], [b.x + b.w + 8, topY + 2],
                 [b.x + b.w + 8 + dx * 0.55, roofY + dy * 0.4], [b.x - 8 + dx * 0.55, roofY + dy * 0.4]],
           b.roof);
      poly(ctx, [[b.x + b.w + 8, topY + 2], [b.x + b.w + 8 + dx, topY + 2 + dy],
                 [b.x + b.w + 8 + dx * 0.55, roofY + dy * 0.4]], shade(b.roof, 0.66));
      /* pixel tile rows on front slope */
      ctx.fillStyle = 'rgba(0,0,0,.20)';
      for (var tr = 1; tr < 4; tr++) {
        var ty2 = topY + 2 - tr * 8, tx2 = dx * 0.55 * tr / 4;
        ctx.fillRect(b.x - 6 + tx2, ty2, b.w + 12, 3);
      }
      ctx.fillStyle = shade(b.roof, 1.25);
      ctx.fillRect(b.x - 8 + dx * 0.55, roofY + dy * 0.4 - 4, b.w + 16, 7);
      /* chimney + pixel smoke */
      var chX = b.x + b.w * 0.72;
      ctx.fillStyle = '#8a6a58'; ctx.fillRect(chX, roofY - 16, 16, 24);
      ctx.fillStyle = '#6b5040'; ctx.fillRect(chX - 2, roofY - 20, 20, 6);
      ctx.fillStyle = 'rgba(240,244,248,.75)';
      ctx.fillRect(chX + 3, roofY - 34, 10, 10); ctx.fillRect(chX + 9, roofY - 48, 13, 13);
      ctx.fillRect(chX + 18, roofY - 64, 16, 16);
    }
    /* outline */
    ctx.strokeStyle = 'rgba(24,20,40,.55)'; ctx.lineWidth = 3;
    ctx.strokeRect(b.x, topY, b.w, wallH);
  }

  function paintTree(ctx, t) {
    var s = t.s;
    /* long shadow */
    ctx.fillStyle = 'rgba(16,24,44,.28)';
    ctx.beginPath(); ctx.ellipse(t.x + 26 * s, t.y + 16, 44 * s, 12 * s, 0, 0, 7); ctx.fill();
    var R = AA.rng(Math.floor(t.seed * 91) + 3);
    function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
    /* trunk with side shading */
    px(t.x - 6 * s, t.y - 34 * s, 12 * s, 46 * s, '#6b4a2f');
    px(t.x + 1 * s, t.y - 34 * s, 5 * s, 46 * s, '#4e3421');
    px(t.x - 6 * s, t.y - 34 * s, 4 * s, 46 * s, '#8a6238');
    var palettes = {
      snowpine: ['#1f4a38', '#2f6e4e', '#478a5e', '#eef4fa'],
      cherry: ['#c65d8f', '#ff9ec4', '#ffc4d8', '#fff0f6'],
      palm: ['#2e7d4f', '#43a35e', '#7fc46b', '#ffe9a8'],
      fern: ['#1f5c3a', '#2e7d4f', '#55a863', '#a8e063']
    };
    var pal = palettes[t.kind] || ['#245c36', '#35784a', '#4da35e', '#8fd06b'];
    if (t.kind === 'snowpine' || t.kind === 'fern') {
      /* stacked pixel triangles */
      for (var i = 0; i < 4; i++) {
        var w = (64 - i * 13) * s, yy = t.y - (26 + i * 26) * s;
        for (var row = 0; row < 5; row++) {
          var rw = w * (1 - row / 6);
          px(t.x - rw / 2, yy - row * 6 * s, rw, 6 * s + 1, pal[Math.min(2, i > 1 ? 2 : i)]);
        }
        px(t.x - w / 2, yy + 4 * s, w * 0.4, 4 * s, pal[0]); /* shade underside */
      }
      px(t.x - 5 * s, t.y - 138 * s, 10 * s, 12 * s, pal[3]);
    } else if (t.kind === 'palm') {
      for (var pf = 0; pf < 7; pf++) {
        var a = -Math.PI * 0.95 + pf * 0.34;
        for (var seg = 0; seg < 5; seg++) {
          px(t.x + Math.cos(a) * seg * 13 * s - 5 * s,
             t.y - 40 * s + Math.sin(a) * seg * 11 * s + seg * seg * 1.6 * s,
             11 * s, 6 * s, pal[seg % 3]);
        }
      }
      px(t.x - 8 * s, t.y - 44 * s, 9 * s, 9 * s, '#8a6238');
      px(t.x + 2 * s, t.y - 42 * s, 9 * s, 9 * s, '#a87948');
    } else {
      /* round / cherry canopy: chunky pixel blobs with rim light */
      var blobs = [[0, -78, 58], [-34, -58, 42], [34, -58, 42], [-16, -96, 40], [18, -98, 38], [0, -52, 48]];
      blobs.forEach(function (bl, bi) {
        var bx = t.x + bl[0] * s, by3 = t.y + bl[1] * s, br = bl[2] * s;
        px(bx - br / 2, by3 - br / 2 + 6 * s, br, br - 12 * s, pal[1]);
        px(bx - br / 2 + 6 * s, by3 - br / 2, br - 12 * s, br, pal[1]);
        px(bx - br / 2 + 6 * s, by3 - br / 2, br * 0.55, 10 * s, pal[2]); /* top light */
        px(bx + br * 0.18, by3 + br * 0.22, br * 0.32, 9 * s, pal[0]);    /* shade */
        for (var d = 0; d < 7; d++) {
          px(bx + (R() - 0.5) * br * 0.8, by3 + (R() - 0.5) * br * 0.7, 6 * s, 6 * s,
             R() < 0.4 ? pal[3] : pal[2]);
        }
      });
    }
  }

  function paintRock(ctx, r) {
    ctx.fillStyle = 'rgba(24,38,30,.3)';
    ctx.beginPath(); ctx.ellipse(r.x + r.r * 0.3, r.y + r.r * 0.55, r.r, r.r * 0.4, 0, 0, 7); ctx.fill();
    var R = AA.rng(Math.floor(r.seed * 57) + 11);
    ctx.fillStyle = r.ember ? '#4c403c' : r.snow ? '#8b99a8' : '#8a8f96';
    ctx.beginPath();
    for (var i = 0; i < 7; i++) {
      var a = i / 7 * Math.PI * 2, d = r.r * (0.72 + R() * 0.36);
      var px = r.x + Math.cos(a) * d, py = r.y + Math.sin(a) * d * 0.82 - r.r * 0.18;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = r.ember ? '#6b5648' : r.snow ? '#aebccb' : '#a8adb4';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r * 0.5, r.y); ctx.lineTo(r.x - r.r * 0.08, r.y - r.r * 0.78);
    ctx.lineTo(r.x + r.r * 0.42, r.y - r.r * 0.2); ctx.lineTo(r.x + r.r * 0.1, r.y + r.r * 0.28);
    ctx.closePath(); ctx.fill();
    if (r.snow) {
      ctx.fillStyle = 'rgba(255,255,255,.94)';
      ctx.beginPath();
      ctx.moveTo(r.x - r.r * 0.34, r.y - r.r * 0.42); ctx.lineTo(r.x - r.r * 0.08, r.y - r.r * 0.78);
      ctx.lineTo(r.x + r.r * 0.24, r.y - r.r * 0.44); ctx.lineTo(r.x, r.y - r.r * 0.3);
      ctx.closePath(); ctx.fill();
    }
  }

  function paintLandmark(ctx, l) {
    ctx.fillStyle = 'rgba(24,38,30,.3)';
    ctx.beginPath(); ctx.ellipse(l.x + 16, l.y + 44, 62, 20, 0, 0, 7); ctx.fill();
    if (l.kind === 'clocktower') {
      ctx.fillStyle = '#e7d5b4'; ctx.fillRect(l.x - 34, l.y - 118, 68, 158);
      ctx.fillStyle = '#c9b18c'; ctx.fillRect(l.x - 34, l.y - 118, 14, 158);
      ctx.fillStyle = '#7a4a35';
      ctx.beginPath(); ctx.moveTo(l.x - 46, l.y - 116); ctx.lineTo(l.x, l.y - 178); ctx.lineTo(l.x + 46, l.y - 116);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fdf6e9'; ctx.beginPath(); ctx.arc(l.x, l.y - 82, 25, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7a4a35'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(l.x, l.y - 82, 25, 0, 7); ctx.stroke();
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(l.x, l.y - 82); ctx.lineTo(l.x, l.y - 100); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(l.x, l.y - 82); ctx.lineTo(l.x + 14, l.y - 74); ctx.stroke();
      ctx.fillStyle = '#8f5a3d'; rr(ctx, l.x - 15, l.y - 6, 30, 46, 6); ctx.fill();
    } else if (l.kind === 'spire') {
      var g = ctx.createLinearGradient(l.x - 40, l.y, l.x + 40, l.y);
      g.addColorStop(0, '#9fd4e8'); g.addColorStop(0.5, '#d9f2fa'); g.addColorStop(1, '#6fb3cc');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(l.x - 42, l.y + 44); ctx.lineTo(l.x, l.y - 190); ctx.lineTo(l.x + 42, l.y + 44);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
      for (var i = 1; i < 6; i++) {
        var yy = l.y + 44 - i * 38, ww = 42 * (1 - i / 7);
        ctx.beginPath(); ctx.moveTo(l.x - ww, yy); ctx.lineTo(l.x + ww, yy); ctx.stroke();
      }
      ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(l.x, l.y - 196, 7, 0, 7); ctx.fill();
    } else if (l.kind === 'pagoda') {
      for (var tier = 0; tier < 4; tier++) {
        var tw = 118 - tier * 22, ty = l.y + 36 - tier * 52;
        ctx.fillStyle = tier % 2 ? '#e6d7bd' : '#dcc7a4';
        ctx.fillRect(l.x - tw / 2 + 12, ty - 34, tw - 24, 36);
        ctx.fillStyle = '#75503a';
        ctx.beginPath();
        ctx.moveTo(l.x - tw / 2 - 8, ty - 30); ctx.quadraticCurveTo(l.x, ty - 62, l.x + tw / 2 + 8, ty - 30);
        ctx.quadraticCurveTo(l.x, ty - 42, l.x - tw / 2 - 8, ty - 30);
        ctx.fill();
        ctx.fillStyle = '#ffe3a1'; ctx.fillRect(l.x - 10, ty - 26, 20, 22);
      }
      ctx.strokeStyle = '#b5542d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(l.x, l.y - 168); ctx.lineTo(l.x, l.y - 200); ctx.stroke();
    } else if (l.kind === 'neonarch') {
      ctx.fillStyle = '#4a3a52';
      ctx.fillRect(l.x - 96, l.y - 96, 26, 140); ctx.fillRect(l.x + 70, l.y - 96, 26, 140);
      ctx.fillRect(l.x - 106, l.y - 122, 212, 34);
      ctx.shadowColor = '#ff5fa2'; ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ff5fa2'; ctx.lineWidth = 6;
      rr(ctx, l.x - 106, l.y - 122, 212, 34, 12); ctx.stroke();
      ctx.fillStyle = '#ffe3f0'; ctx.font = '900 25px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('RETRO ROW', l.x, l.y - 104);
      ctx.shadowBlur = 0;
    } else if (l.kind === 'motherfern') {
      ctx.fillStyle = '#5a4030'; ctx.fillRect(l.x - 13, l.y - 40, 26, 84);
      for (var fr = 0; fr < 11; fr++) {
        var a = -Math.PI / 2 + (fr - 5) * 0.34;
        ctx.strokeStyle = fr % 2 ? '#3d8a4e' : '#55a863'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(l.x, l.y - 36);
        ctx.quadraticCurveTo(l.x + Math.cos(a) * 105, l.y - 36 + Math.sin(a) * 105,
          l.x + Math.cos(a) * 165, l.y + 34);
        ctx.stroke();
      }
      ctx.fillStyle = '#7fc46b'; ctx.beginPath(); ctx.arc(l.x, l.y - 52, 30, 0, 7); ctx.fill();
    } else if (l.kind === 'windmill') {
      ctx.fillStyle = '#e7d5b4';
      ctx.beginPath(); ctx.moveTo(l.x - 36, l.y + 46); ctx.lineTo(l.x - 20, l.y - 96);
      ctx.lineTo(l.x + 20, l.y - 96); ctx.lineTo(l.x + 36, l.y + 46); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a5a3c';
      ctx.beginPath(); ctx.moveTo(l.x - 30, l.y - 94); ctx.lineTo(l.x, l.y - 132); ctx.lineTo(l.x + 30, l.y - 94);
      ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(l.x, l.y - 96); ctx.rotate(0.6);
      ctx.fillStyle = 'rgba(253,246,233,.94)';
      for (var b = 0; b < 4; b++) {
        ctx.save(); ctx.rotate(b * Math.PI / 2);
        ctx.fillRect(-7, -104, 15, 96); ctx.restore();
      }
      ctx.restore();
      ctx.fillStyle = '#7a4a35'; ctx.beginPath(); ctx.arc(l.x, l.y - 96, 10, 0, 7); ctx.fill();
    } else if (l.kind === 'lighthouse') {
      for (var band = 0; band < 5; band++) {
        ctx.fillStyle = band % 2 ? '#fdf6e9' : '#c65d5d';
        var bw = 46 - band * 4;
        ctx.fillRect(l.x - bw / 2, l.y + 40 - (band + 1) * 34, bw, 34);
      }
      ctx.fillStyle = '#2b2f36'; ctx.fillRect(l.x - 17, l.y - 152, 34, 24);
      ctx.fillStyle = '#ffe3a1'; ctx.beginPath(); ctx.arc(l.x, l.y - 140, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#2b2f36';
      ctx.beginPath(); ctx.moveTo(l.x - 24, l.y - 152); ctx.lineTo(l.x, l.y - 182); ctx.lineTo(l.x + 24, l.y - 152);
      ctx.closePath(); ctx.fill();
    } else if (l.kind === 'torii') {
      ctx.fillStyle = '#c23b4e';
      ctx.fillRect(l.x - 78, l.y - 118, 20, 162); ctx.fillRect(l.x + 58, l.y - 118, 20, 162);
      ctx.beginPath();
      ctx.moveTo(l.x - 118, l.y - 150); ctx.quadraticCurveTo(l.x, l.y - 128, l.x + 118, l.y - 150);
      ctx.lineTo(l.x + 118, l.y - 122); ctx.quadraticCurveTo(l.x, l.y - 102, l.x - 118, l.y - 122);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(l.x - 92, l.y - 96, 184, 16);
      ctx.fillStyle = '#ffd9e6'; ctx.font = '900 19px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('SAKURA VALE', l.x, l.y - 88);
    } else if (l.kind === 'volcano') {
      var vg = ctx.createLinearGradient(l.x, l.y - 330, l.x, l.y + 190);
      vg.addColorStop(0, '#5c4a44'); vg.addColorStop(0.6, '#4c3a36'); vg.addColorStop(1, '#3a2c2a');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.moveTo(l.x - 430, l.y + 200); ctx.lineTo(l.x - 110, l.y - 300);
      ctx.lineTo(l.x + 110, l.y - 300); ctx.lineTo(l.x + 430, l.y + 200);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,122,60,.75)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      [[-60, -290, -170, 60], [30, -295, 60, 90], [95, -285, 230, 40]].forEach(function (fl) {
        ctx.beginPath(); ctx.moveTo(l.x + fl[0], l.y + fl[1]);
        ctx.quadraticCurveTo(l.x + fl[0] * 1.6, l.y - 60, l.x + fl[2], l.y + fl[3]); ctx.stroke();
      });
      var lg3 = ctx.createRadialGradient(l.x, l.y - 302, 8, l.x, l.y - 302, 118);
      lg3.addColorStop(0, '#fff3c4'); lg3.addColorStop(0.45, '#ff9a3d'); lg3.addColorStop(1, '#c93d1e');
      ctx.fillStyle = lg3;
      ctx.beginPath(); ctx.ellipse(l.x, l.y - 302, 112, 30, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(240,240,240,.5)';
      [[-30, -380, 42], [25, -440, 56], [-8, -510, 72]].forEach(function (sm) {
        ctx.beginPath(); ctx.ellipse(l.x + sm[0], l.y + sm[1], sm[2], sm[2] * 0.42, 0, 0, 7); ctx.fill();
      });
    } else if (l.kind === 'tower') {
      ctx.fillStyle = '#9a8f80'; ctx.fillRect(l.x - 40, l.y - 170, 80, 214);
      ctx.fillStyle = '#7d7264'; ctx.fillRect(l.x - 40, l.y - 170, 20, 214);
      ctx.fillStyle = '#8a7f6e';
      for (var cr = 0; cr < 5; cr++) ctx.fillRect(l.x - 48 + cr * 21, l.y - 196, 15, 28);
      ctx.fillStyle = '#5c5348'; ctx.fillRect(l.x - 52, l.y - 172, 104, 12);
      ctx.fillStyle = '#ffe3a1'; ctx.fillRect(l.x - 11, l.y - 138, 22, 30);
      ctx.fillStyle = '#4c443c'; rr(ctx, l.x - 15, l.y - 6, 30, 50, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(70,120,60,.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(l.x - 38, l.y + 40);
      ctx.quadraticCurveTo(l.x - 20, l.y - 60, l.x - 34, l.y - 150); ctx.stroke();
    } else if (l.kind === 'waterfall') {
      ctx.fillStyle = '#7d8a90';
      ctx.beginPath();
      ctx.moveTo(l.x - 120, l.y + 90); ctx.lineTo(l.x - 70, l.y - 150);
      ctx.lineTo(l.x + 80, l.y - 150); ctx.lineTo(l.x + 130, l.y + 90);
      ctx.closePath(); ctx.fill();
      var wfg = ctx.createLinearGradient(l.x, l.y - 150, l.x, l.y + 90);
      wfg.addColorStop(0, '#c8f0fa'); wfg.addColorStop(1, '#5db8d8');
      ctx.fillStyle = wfg; ctx.fillRect(l.x - 34, l.y - 148, 68, 238);
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4;
      for (var wl = -22; wl <= 22; wl += 15) {
        ctx.beginPath(); ctx.moveTo(l.x + wl, l.y - 140); ctx.lineTo(l.x + wl, l.y + 82); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.ellipse(l.x, l.y + 96, 92, 22, 0, 0, 7); ctx.fill();
    }
  }

  function paintPortal(ctx, p) {
    ctx.fillStyle = 'rgba(24,38,30,.32)';
    ctx.beginPath(); ctx.ellipse(p.x + 10, p.y + 26, 74, 22, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a3a30';
    ctx.fillRect(p.x - 58, p.y - 92, 18, 118); ctx.fillRect(p.x + 40, p.y - 92, 18, 118);
    ctx.fillRect(p.x - 68, p.y - 116, 136, 30);
    var g = ctx.createLinearGradient(p.x, p.y - 92, p.x, p.y + 26);
    g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(20,26,40,.92)');
    ctx.fillStyle = g;
    rr(ctx, p.x - 40, p.y - 92, 80, 118, 34); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3;
    rr(ctx, p.x - 40, p.y - 92, 80, 118, 34); ctx.stroke();
    ctx.fillStyle = '#fdf6e9'; ctx.font = '900 17px "Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('DUNGEON', p.x, p.y - 101);
  }

  function inTile(x, y, ox, oy, pad) {
    return x > ox - pad && x < ox + TILE + pad && y > oy - pad && y < oy + TILE + pad;
  }


  /* Static props pre-bucketed by tile once, so rendering a fresh tile
     never scans the whole continent (avoids boundary hitches). */
  var buckets = null;
  function tileBucket(tx, ty) {
    if (!buckets) {
      buckets = {};
      function put(x, y, pad, kind, o) {
        var x0 = Math.floor((x - pad) / TILE), x1 = Math.floor((x + pad) / TILE);
        var y0 = Math.floor((y - pad) / TILE), y1 = Math.floor((y + pad) / TILE);
        for (var gx = x0; gx <= x1; gx++) for (var gy = y0; gy <= y1; gy++) {
          var k = gx + ',' + gy;
          var b = buckets[k] || (buckets[k] = { props: [], flowers: [] });
          if (kind === 'flower') b.flowers.push(o);
          else b.props.push({ y: o._sortY, kind: kind, o: o });
        }
      }
      G.buildings.forEach(function (b) { b._sortY = b.y + b.h; put(b.x + b.w / 2, b.y + b.h / 2, 280, 'b', b); });
      G.trees.forEach(function (t) { t._sortY = t.y + 14; put(t.x, t.y, 100, 't', t); });
      G.rocks.forEach(function (r) { r._sortY = r.y + r.r * 0.5; put(r.x, r.y, 130, 'r', r); });
      G.cacti.forEach(function (t) { t._sortY = t.y + 10; put(t.x, t.y, 70, 'c', t); });
      G.landmarks.forEach(function (l) { l._sortY = l.y + 46; put(l.x, l.y, 280, 'l', l); });
      G.portals.forEach(function (p) { p._sortY = p.y + 28; put(p.x, p.y, 200, 'p', p); });
      G.lamps.forEach(function (l) { l._sortY = l.y + 8; put(l.x, l.y, 80, 'lamp', l); });
      G.benches.forEach(function (b) { b._sortY = b.y + 8; put(b.x, b.y, 70, 'bench', b); });
      G.flowers.forEach(function (f) { put(f.x, f.y, 10, 'flower', f); });
      (G.reeds || []).forEach(function (r) { r._sortY = r.y + 8; put(r.x, r.y, 60, 'reed', r); });
      (G.fastTravel || []).forEach(function (ft) { ft._sortY = ft.y + 10; put(ft.x, ft.y, 120, 'sign', ft); });
      Object.keys(buckets).forEach(function (k) {
        buckets[k].props.sort(function (a, b) { return a.y - b.y; });
      });
    }
    return buckets[tx + ',' + ty] || { props: [], flowers: [] };
  }

  function renderTile(tx, ty) {
    var ox = tx * TILE, oy = ty * TILE;
    var c = document.createElement('canvas');
    c.width = TILE; c.height = TILE;
    var ctx = c.getContext('2d');
    paintGround(ctx, ox, oy);
    paintWater(ctx, ox, oy);
    paintRoads(ctx, ox, oy);
    /* v7: props are NOT baked into ground tiles — they render as
       depth-sorted 2.5D sprites so characters can walk behind them. */
    ctx.save(); ctx.translate(-ox, -oy);
    var bucket = tileBucket(tx, ty);
    bucket.flowers.forEach(function (f) {
      ctx.fillStyle = f.c;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,120,.9)';
      ctx.beginPath(); ctx.arc(f.x, f.y, f.s * 0.42, 0, 7); ctx.fill();
    });
    /* flowers stay baked (flat ground detail) */
    ctx.restore();
    stats.tilesRendered++;
    return c;
  }

  function getTile(tx, ty) {
    var key = tx + ',' + ty;
    var c = tileCache.get(key);
    if (c) { tileCache.delete(key); tileCache.set(key, c); return c; }
    c = renderTile(tx, ty);
    tileCache.set(key, c);
    if (tileCache.size > MAXTILES) {
      var first = tileCache.keys().next().value;
      tileCache.delete(first);
    }
    stats.cacheSize = tileCache.size;
    return c;
  }


  /* ---- v7 prop sprite cache: each static prop pre-rendered once ---- */
  var spriteCache = new Map();
  function propBounds(kind, o) {
    if (kind === 'b') return { x: o.x - 40, y: o.y - 240, w: o.w + 150, h: o.h + 290 };
    if (kind === 'l') return { x: o.x - 360, y: o.y - 620, w: 720, h: 760 };
    if (kind === 't') return { x: o.x - 110, y: o.y - 230, w: 220, h: 270 };
    if (kind === 'p') return { x: o.x - 130, y: o.y - 190, w: 260, h: 260 };
    return { x: o.x - 130, y: o.y - 170, w: 260, h: 230 };
  }
  function paintProp(ctx, kind, o) {
    if (kind === 'b') paintBuilding(ctx, o);
    else if (kind === 't') paintTree(ctx, o);
    else if (kind === 'r') paintRock(ctx, o);
    else if (kind === 'l') paintLandmark(ctx, o);
    else if (kind === 'p') paintPortal(ctx, o);
    else if (kind === 'c') {
      ctx.fillStyle = 'rgba(16,24,44,.3)';
      ctx.beginPath(); ctx.ellipse(o.x + 14, o.y + 12, 26 * o.s, 8 * o.s, 0, 0, 7); ctx.fill();
      function px2(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
      px2(o.x - 8 * o.s, o.y - 52 * o.s, 16 * o.s, 64 * o.s, '#3d8a52');
      px2(o.x + 2 * o.s, o.y - 52 * o.s, 6 * o.s, 64 * o.s, '#2c6b3e');
      px2(o.x - 26 * o.s, o.y - 34 * o.s, 12 * o.s, 30 * o.s, '#35784a');
      px2(o.x - 26 * o.s, o.y - 34 * o.s, 20 * o.s, 10 * o.s, '#35784a');
      px2(o.x + 14 * o.s, o.y - 24 * o.s, 12 * o.s, 24 * o.s, '#3d8a52');
      px2(o.x + 6 * o.s, o.y - 24 * o.s, 20 * o.s, 10 * o.s, '#3d8a52');
      px2(o.x - 5 * o.s, o.y - 62 * o.s, 10 * o.s, 10 * o.s, '#ff9ec4');
    } else if (kind === 'lamp') {
      ctx.strokeStyle = '#232c3d'; ctx.lineWidth = 6; ctx.lineCap = 'square';
      ctx.beginPath(); ctx.moveTo(o.x, o.y + 10); ctx.lineTo(o.x, o.y - 58); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(o.x, o.y - 58); ctx.lineTo(o.x + 20, o.y - 58); ctx.stroke();
      var lg2 = ctx.createRadialGradient(o.x + 22, o.y - 48, 2, o.x + 22, o.y - 48, 44);
      lg2.addColorStop(0, 'rgba(0,229,255,.55)'); lg2.addColorStop(1, 'rgba(0,229,255,0)');
      ctx.fillStyle = lg2; ctx.beginPath(); ctx.arc(o.x + 22, o.y - 48, 44, 0, 7); ctx.fill();
      ctx.fillStyle = '#0b2a3a'; ctx.fillRect(o.x + 13, o.y - 60, 18, 14);
      ctx.fillStyle = '#aef4ff'; ctx.fillRect(o.x + 16, o.y - 57, 12, 8);
      ctx.fillStyle = 'rgba(16,24,44,.3)'; ctx.fillRect(o.x - 12, o.y + 9, 40, 7);
    } else if (kind === 'reed') {
      ctx.strokeStyle = '#3d8a5e'; ctx.lineWidth = 4; ctx.lineCap = 'square';
      for (var rd = -2; rd <= 2; rd++) {
        ctx.beginPath(); ctx.moveTo(o.x + rd * 6 * o.s, o.y + 8 * o.s);
        ctx.lineTo(o.x + rd * 11 * o.s, o.y - 42 * o.s); ctx.stroke();
      }
      ctx.fillStyle = '#8a6a48'; ctx.fillRect(o.x - 4 * o.s, o.y - 54 * o.s, 8 * o.s, 16 * o.s);
    } else if (kind === 'sign') {
      ctx.fillStyle = 'rgba(16,24,44,.3)'; ctx.fillRect(o.x - 8, o.y + 10, 62, 8);
      ctx.fillStyle = '#4e3421'; ctx.fillRect(o.x - 4, o.y - 62, 9, 74);
      ctx.fillStyle = '#2b1a3d'; ctx.fillRect(o.x - 56, o.y - 104, 112, 46);
      ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 3; ctx.strokeRect(o.x - 56, o.y - 104, 112, 46);
      ctx.fillStyle = '#00e5ff'; ctx.font = '900 15px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✦ TRAVEL', o.x, o.y - 90);
      ctx.fillStyle = '#fdf6e9'; ctx.font = '700 11.5px monospace';
      ctx.fillText(o.name, o.x, o.y - 71);
    } else if (kind === 'bench') {
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.ang);
      ctx.fillStyle = 'rgba(16,24,44,.3)'; ctx.fillRect(-24, 8, 56, 9);
      ctx.fillStyle = '#6b4a2f'; ctx.fillRect(-28, -26, 56, 8); ctx.fillRect(-28, -14, 56, 7);
      ctx.fillStyle = '#8a5a3c'; ctx.fillRect(-28, -4, 56, 10);
      ctx.fillStyle = '#4e3421'; ctx.fillRect(-24, 6, 7, 12); ctx.fillRect(17, 6, 7, 12);
      ctx.restore();
    }
  }
  function propSprite(kind, o) {
    var sp = spriteCache.get(o);
    if (sp) return sp;
    var bd = propBounds(kind, o);
    var c = document.createElement('canvas');
    c.width = Math.ceil(bd.w); c.height = Math.ceil(bd.h);
    var ctx = c.getContext('2d');
    ctx.translate(-bd.x, -bd.y);
    paintProp(ctx, kind, o);
    sp = { img: c, x: bd.x, y: bd.y };
    if (spriteCache.size > 900) spriteCache.clear();
    spriteCache.set(o, sp);
    return sp;
  }
  /* visible static props in view (deduped across tile buckets) */
  function visibleProps(cam, vw, vh) {
    var out = [], seen = new Set();
    var tx0 = Math.floor((cam.x - 320) / TILE), tx1 = Math.floor((cam.x + vw + 320) / TILE);
    var ty0 = Math.floor((cam.y - 320) / TILE), ty1 = Math.floor((cam.y + vh + 320) / TILE);
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      var bucket = tileBucket(tx, ty);
      for (var i = 0; i < bucket.props.length; i++) {
        var pr = bucket.props[i];
        if (seen.has(pr.o)) continue;
        seen.add(pr.o);
        var bd = propBounds(pr.kind, pr.o);
        if (bd.x > cam.x + vw || bd.y > cam.y + vh || bd.x + bd.w < cam.x || bd.y + bd.h < cam.y) continue;
        out.push(pr);
      }
    }
    return out;
  }

  /* ---------------- dungeon static layer ---------------- */
  function paintFurniture(ctx, f) {
    var x = f.x, y = f.y, w = f.w, h = f.h;
    if (f.kind === 'rug') {
      ctx.fillStyle = f.color || '#c65d7b'; rr(ctx, x, y, w, h, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,.75)'; ctx.lineWidth = 5;
      rr(ctx, x + 14, y + 14, w - 28, h - 28, 10); ctx.stroke();
      ctx.strokeStyle = 'rgba(60,30,40,.35)'; ctx.lineWidth = 3;
      rr(ctx, x + 30, y + 30, w - 60, h - 60, 8); ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,210,.5)';
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * 0.18, h * 0.18, 0, 0, 7); ctx.fill();
      return;
    }
    ctx.fillStyle = 'rgba(16,22,26,.32)';
    rr(ctx, x + 7, y + 10, w, h, 10); ctx.fill();
    if (f.kind === 'sofa') {
      ctx.fillStyle = shade(f.color, 0.78); rr(ctx, x, y, w, h, 16); ctx.fill();
      ctx.fillStyle = f.color; rr(ctx, x + 8, y + 10, w - 16, h - 22, 13); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3;
      var n = Math.max(2, Math.round(w / 78));
      for (var i = 1; i < n; i++) {
        ctx.beginPath(); ctx.moveTo(x + w * i / n, y + 14); ctx.lineTo(x + w * i / n, y + h - 16); ctx.stroke();
      }
      ctx.fillStyle = shade(f.color, 1.18);
      rr(ctx, x - 2, y + 6, 22, h - 12, 10); ctx.fill();
      rr(ctx, x + w - 20, y + 6, 22, h - 12, 10); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      rr(ctx, x + w * 0.2, y + h * 0.3, 34, 26, 7); ctx.fill();
      ctx.fillStyle = '#9fe3ff';
      rr(ctx, x + w * 0.68, y + h * 0.3, 34, 26, 7); ctx.fill();
    } else if (f.kind === 'table') {
      var tg = ctx.createLinearGradient(x, y, x, y + h);
      tg.addColorStop(0, shade(f.color, 1.22)); tg.addColorStop(1, shade(f.color, 0.8));
      ctx.fillStyle = tg; rr(ctx, x, y, w, h, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(70,44,24,.5)'; ctx.lineWidth = 3;
      for (var p = 1; p < 4; p++) {
        ctx.beginPath(); ctx.moveTo(x + 8, y + h * p / 4); ctx.lineTo(x + w - 8, y + h * p / 4); ctx.stroke();
      }
      ctx.fillStyle = '#fdf6e9';
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, 26, 15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c65d7b'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 8, 0, 7); ctx.fill();
    } else if (f.kind === 'bed') {
      ctx.fillStyle = '#6b4a2f'; rr(ctx, x - 6, y - 14, w + 12, 40, 10); ctx.fill();
      ctx.fillStyle = '#fdf6e9'; rr(ctx, x, y, w, h, 12); ctx.fill();
      ctx.fillStyle = f.color; rr(ctx, x, y + h * 0.34, w, h * 0.66, 12); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (var s = 0; s < 5; s++) ctx.fillRect(x + 12, y + h * (0.42 + s * 0.11), w - 24, 5);
      ctx.fillStyle = '#ffffff';
      rr(ctx, x + 16, y + 14, w * 0.38, 44, 10); ctx.fill();
      rr(ctx, x + w * 0.54, y + 14, w * 0.38, 44, 10); ctx.fill();
    } else if (f.kind === 'shelf' || f.kind === 'wardrobe') {
      ctx.fillStyle = f.color; rr(ctx, x, y, w, h, 6); ctx.fill();
      var horiz = w >= h, books = ['#c65d7b', '#5d8ac6', '#e3b341', '#4da35e', '#9a5df6', '#ff8a5c'];
      var R = AA.rng(f.seed * 31 + 5);
      var count = Math.floor((horiz ? w : h) / 17);
      for (var b2 = 0; b2 < count; b2++) {
        ctx.fillStyle = books[Math.floor(R() * books.length)];
        if (horiz) ctx.fillRect(x + 7 + b2 * 17, y + 6, 12, h - 12);
        else ctx.fillRect(x + 6, y + 7 + b2 * 17, w - 12, 12);
      }
      ctx.strokeStyle = 'rgba(40,26,16,.6)'; ctx.lineWidth = 3;
      rr(ctx, x, y, w, h, 6); ctx.stroke();
    } else if (f.kind === 'counter') {
      ctx.fillStyle = shade(f.color, 0.86); rr(ctx, x, y, w, h, 8); ctx.fill();
      ctx.fillStyle = '#fdf6e9'; rr(ctx, x + 4, y + 4, w - 8, h - 8, 6); ctx.fill();
      ctx.fillStyle = '#9fb4c0';
      var horiz2 = w >= h;
      for (var s2 = 0; s2 < 3; s2++) {
        if (horiz2) { ctx.beginPath(); ctx.arc(x + w * (0.22 + s2 * 0.28), y + h / 2, 15, 0, 7); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(x + w / 2, y + h * (0.22 + s2 * 0.28), 15, 0, 7); ctx.fill(); }
      }
    } else if (f.kind === 'rack') {
      ctx.fillStyle = '#1b2833'; rr(ctx, x, y, w, h, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(127,212,232,.5)'; ctx.lineWidth = 2;
      rr(ctx, x, y, w, h, 7); ctx.stroke();
      var R2 = AA.rng(f.seed * 17 + 9);
      for (var u = 0; u < Math.floor(w / 34); u++) {
        ctx.fillStyle = '#26394a';
        ctx.fillRect(x + 8 + u * 34, y + 7, 27, h - 14);
        for (var led = 0; led < 4; led++) {
          ctx.fillStyle = ['#5df68a', '#7fd4e8', '#ffd23e', '#ff5fa2'][Math.floor(R2() * 4)];
          ctx.beginPath(); ctx.arc(x + 15 + u * 34, y + 14 + led * (h - 24) / 3, 2.7, 0, 7); ctx.fill();
        }
      }
    } else if (f.kind === 'console') {
      ctx.fillStyle = f.color; rr(ctx, x, y, w, h, 9); ctx.fill();
      ctx.fillStyle = '#0e2a38'; rr(ctx, x + 10, y + 9, w - 20, h - 30, 6); ctx.fill();
      ctx.strokeStyle = '#5df68a'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var gx = 0; gx <= 8; gx++) {
        var px = x + 18 + gx * (w - 36) / 8;
        var py = y + h * 0.42 + Math.sin(gx * 1.7 + f.seed) * h * 0.16;
        if (gx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (f.kind === 'plant') {
      ctx.fillStyle = '#b5542d';
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.78, w * 0.34, h * 0.2, 0, 0, 7); ctx.fill();
      for (var lf = 0; lf < 7; lf++) {
        var a = -Math.PI / 2 + (lf - 3) * 0.42;
        ctx.strokeStyle = lf % 2 ? '#3d8a4e' : '#55a863'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + w / 2, y + h * 0.72);
        ctx.quadraticCurveTo(x + w / 2 + Math.cos(a) * w * 0.42, y + h * 0.72 + Math.sin(a) * h * 0.55,
          x + w / 2 + Math.cos(a) * w * 0.58, y + h * 0.86);
        ctx.stroke();
      }
    } else if (f.kind === 'lamp') {
      var lg = ctx.createRadialGradient(x + w / 2, y + h / 2, 3, x + w / 2, y + h / 2, 62);
      lg.addColorStop(0, 'rgba(255,227,161,.85)'); lg.addColorStop(1, 'rgba(255,227,161,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 62, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a6a3c'; ctx.fillRect(x + w / 2 - 3, y + h * 0.4, 6, h * 0.55);
      ctx.fillStyle = f.color || '#ffd98a';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.24, y + h * 0.44); ctx.lineTo(x + w * 0.38, y + 4);
      ctx.lineTo(x + w * 0.62, y + 4); ctx.lineTo(x + w * 0.76, y + h * 0.44);
      ctx.closePath(); ctx.fill();
    }
  }

  function renderDungeon(d) {
    if (dungeonCache[d.id]) return dungeonCache[d.id];
    var c = document.createElement('canvas');
    c.width = d.w; c.height = d.h;
    var ctx = c.getContext('2d');
    /* floor */
    var palettes = {
      showhome: ['#c9a06c', '#bd9259'], mansion: ['#b08a5e', '#a37c52'], datacenter: ['#2c3e4c', '#263745'],
      mainframe: ['#241430', '#1c0f28']
    };
    var pal = palettes[d.style] || palettes.showhome;
    ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, d.w, d.h);
    var R = AA.rng(d.id.length * 977 + 13);
    if (d.style === 'datacenter' || d.style === 'mainframe') {
      ctx.strokeStyle = d.style === 'mainframe' ? 'rgba(255,77,109,.22)' : 'rgba(127,212,232,.20)'; ctx.lineWidth = 2;
      for (var gx = 0; gx <= d.w; gx += 78) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, d.h); ctx.stroke(); }
      for (var gy = 0; gy <= d.h; gy += 78) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(d.w, gy); ctx.stroke(); }
      for (var i = 0; i < 130; i++) {
        ctx.fillStyle = (d.style === 'mainframe' ? 'rgba(255,77,109,' : 'rgba(127,212,232,') + (0.05 + R() * 0.12) + ')';
        ctx.fillRect(R() * d.w, R() * d.h, 44, 5);
      }
    } else {
      /* herringbone-ish wood planks */
      for (var py = 0; py < d.h; py += 46) {
        ctx.fillStyle = (py / 46) % 2 ? pal[0] : pal[1];
        ctx.fillRect(0, py, d.w, 46);
        ctx.strokeStyle = 'rgba(90,62,36,.4)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(d.w, py); ctx.stroke();
        for (var px = ((py / 46) % 2) * 90; px < d.w; px += 180) {
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + 46); ctx.stroke();
        }
      }
      for (var s = 0; s < 500; s++) {
        ctx.fillStyle = 'rgba(120,84,48,.18)';
        ctx.fillRect(R() * d.w, R() * d.h, 26 + R() * 40, 2.4);
      }
    }
    /* room labels */
    ctx.font = '800 19px "Segoe UI",sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    d.rooms.forEach(function (room) {
      ctx.fillStyle = d.style === 'mainframe' ? 'rgba(255,179,194,.85)' : d.style === 'datacenter' ? 'rgba(159,227,255,.8)' : 'rgba(90,62,36,.66)';
      ctx.fillText(room.name.toUpperCase(), room.x + 18, room.y + 14);
    });
    /* v7: furniture + walls depth-sort per frame (2.5D interior) */
    /* walls with trim + wainscot */
    d._wallRect = function (ctx2, x, y, w, h) {
      /* 2.5D wall: top cap offset up, front face below */
      var H = 46;
      ctx2.fillStyle = 'rgba(10,14,24,.35)'; ctx2.fillRect(x + 8, y + h - 2, w, 12);
      var wg2 = ctx2.createLinearGradient(x, y - H, x, y + h);
      if (d.style === 'mainframe') { wg2.addColorStop(0, '#5c2a4a'); wg2.addColorStop(1, '#33183a'); }
      else if (d.style === 'datacenter') { wg2.addColorStop(0, '#4d6a82'); wg2.addColorStop(1, '#2c3e4c'); }
      else { wg2.addColorStop(0, '#f6ead2'); wg2.addColorStop(1, '#d8c49c'); }
      ctx2.fillStyle = wg2; ctx2.fillRect(x, y - H, w, h + H);
      ctx2.fillStyle = d.style === 'mainframe' ? '#ff4d6d' : d.style === 'datacenter' ? '#00e5ff' : '#b5542d';
      ctx2.fillRect(x, y - H, w, 7);
      ctx2.fillStyle = 'rgba(255,255,255,.20)'; ctx2.fillRect(x, y - H + 7, w, 4);
      ctx2.strokeStyle = 'rgba(40,28,50,.6)'; ctx2.lineWidth = 2;
      ctx2.strokeRect(x, y - H, w, h + H);
      /* pixel panel seams */
      ctx2.fillStyle = 'rgba(60,44,70,.22)';
      if (w >= h) { for (var sx2 = x + 42; sx2 < x + w - 8; sx2 += 42) ctx2.fillRect(sx2, y - H + 10, 3, h + H - 14); }
      else { for (var sy2 = y - H + 34; sy2 < y + h - 8; sy2 += 34) ctx2.fillRect(x + 4, sy2, w - 8, 3); }
    };
    function wallRect(x, y, w, h) {
      ctx.fillStyle = 'rgba(16,22,26,.35)'; ctx.fillRect(x + 6, y + 9, w, h);
      var wg = ctx.createLinearGradient(x, y, x, y + h);
      if (d.style === 'mainframe') { wg.addColorStop(0, '#4a2440'); wg.addColorStop(1, '#2c1430'); }
      else if (d.style === 'datacenter') { wg.addColorStop(0, '#41586c'); wg.addColorStop(1, '#2c3e4c'); }
      else { wg.addColorStop(0, '#f0e2c8'); wg.addColorStop(1, '#d8c49c'); }
      ctx.fillStyle = wg; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = d.style === 'mainframe' ? '#ff4d6d' : d.style === 'datacenter' ? '#7fd4e8' : '#b5542d';
      if (w >= h) ctx.fillRect(x, y + h - 6, w, 6); else ctx.fillRect(x + w - 6, y, 6, h);
      ctx.strokeStyle = 'rgba(70,50,32,.55)'; ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }
    /* walls drawn per-frame with height — see drawDungeonProps */
    /* exit mat */
    ctx.fillStyle = '#3d8a4e'; rr(ctx, d.exit.x - 52, d.exit.y - 30, 104, 60, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 19px "Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('EXIT · E', d.exit.x, d.exit.y);
    dungeonCache[d.id] = c;
    return c;
  }

  /* ---------------- per-frame scene ---------------- */
  var vignette = null, vigW = 0, vigH = 0;
  function drawDecorOne(ctx, state, dec, t) {
    {
      if (dec.kind === 'rug') paintFurniture(ctx, { kind: 'rug', x: dec.x - 70, y: dec.y - 46, w: 140, h: 92, color: '#c65d7b', seed: 3 });
      else if (dec.kind === 'sofa') paintFurniture(ctx, { kind: 'sofa', x: dec.x - 80, y: dec.y - 36, w: 160, h: 72, color: '#9b4d8f', seed: 4 });
      else if (dec.kind === 'lamp') paintFurniture(ctx, { kind: 'lamp', x: dec.x - 22, y: dec.y - 44, w: 44, h: 66, color: '#ffd98a', seed: 5 });
      else if (dec.kind === 'shelf') paintFurniture(ctx, { kind: 'shelf', x: dec.x - 66, y: dec.y - 24, w: 132, h: 48, color: '#6b4a2f', seed: 6 });
      else if (dec.kind === 'plantwall') {
        ctx.fillStyle = '#3d6b4a'; rr(ctx, dec.x - 84, dec.y - 40, 168, 62, 12); ctx.fill();
        for (var i = 0; i < 16; i++) {
          ctx.fillStyle = i % 2 ? '#55a863' : '#7fc46b';
          ctx.beginPath();
          ctx.arc(dec.x - 70 + (i % 8) * 20, dec.y - 26 + Math.floor(i / 8) * 28 + Math.sin(t * 2 + i) * 2, 13, 0, 7);
          ctx.fill();
        }
      } else if (dec.kind === 'gold') {
        ctx.fillStyle = '#e3b341';
        ctx.beginPath(); ctx.arc(dec.x, dec.y - 26, 24, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(dec.x - 8, dec.y - 36, 9, 0, 7); ctx.fill();
        ctx.fillStyle = '#8a6a3c'; ctx.fillRect(dec.x - 6, dec.y - 4, 12, 34);
      }
    }
  }

  AA.drawScene = function (ctx, state, vw, vh, t) {
    var cam = state.camera;
    stats.tilesDrawn = 0; stats.entitiesDrawn = 0;
    ctx.fillStyle = state.dungeon ? '#141d24'
      : state.worldId === 'cyber' ? '#07031c'
      : state.worldId === 'dream' ? '#241536' : '#1a0f33';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    var shakeX = 0, shakeY = 0;
    if (state.shake > 0) {
      shakeX = Math.sin(t * 71) * state.shake * 22;
      shakeY = Math.cos(t * 83) * state.shake * 16;
    }
    ctx.translate(-Math.round(cam.x) + shakeX, -Math.round(cam.y) + shakeY);

    if (state.dungeon) {
      var img = renderDungeon(state.dungeon.def);
      ctx.drawImage(img, 0, 0);
      stats.tilesDrawn = 1;
      /* collectibles */
      (state.dungeon.collectibles || []).forEach(function (c) {
        if (c.taken) return;
        var bob = Math.sin(t * 3.4 + c.x) * 5;
        ctx.fillStyle = AA.ITEMS[c.item].color;
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(c.x, c.y + bob, 15, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath(); ctx.arc(c.x - 5, c.y + bob - 5, 4.5, 0, 7); ctx.fill();
      });
    } else if (state.worldId && state.worldId !== 'real') {
      AA.Worlds.drawGround(ctx, state, cam, vw, vh, t);
      stats.tilesDrawn = 1;
    } else {
      var tx0 = Math.floor(cam.x / TILE), ty0 = Math.floor(cam.y / TILE);
      var tx1 = Math.floor((cam.x + vw) / TILE), ty1 = Math.floor((cam.y + vh) / TILE);
      for (var ty = ty0; ty <= ty1; ty++) {
        for (var tx = tx0; tx <= tx1; tx++) {
          if (tx < 0 || ty < 0 || tx * TILE >= AA.WORLD.w || ty * TILE >= AA.WORLD.h) continue;
          ctx.drawImage(getTile(tx, ty), tx * TILE, ty * TILE);
          stats.tilesDrawn++;
        }
      }
      /* decor joins depth sort below */
      /* material nodes */
      G.materialNodes.forEach(function (n) {
        if (n.taken || n.x < cam.x - 60 || n.y < cam.y - 60 || n.x > cam.x + vw + 60 || n.y > cam.y + vh + 60) return;
        var bob = Math.sin(t * 3 + n.seed * 7) * 4;
        ctx.fillStyle = 'rgba(24,38,30,.28)';
        ctx.beginPath(); ctx.ellipse(n.x, n.y + 13, 16, 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = AA.ITEMS[n.item].color;
        ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(n.x, n.y - 20 + bob); ctx.lineTo(n.x + 14, n.y + bob);
        ctx.lineTo(n.x, n.y + 16 + bob); ctx.lineTo(n.x - 14, n.y + bob);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      /* portal name labels + prompt */
      G.portals.forEach(function (p) {
        if (p.x < cam.x - 220 || p.y < cam.y - 220 || p.x > cam.x + vw + 220 || p.y > cam.y + vh + 220) return;
        ctx.font = '800 16px "Segoe UI",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var label = '◆ ' + p.name;
        var tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(10,22,28,.78)';
        rr(ctx, p.x - tw / 2 - 11, p.y - 152, tw + 22, 27, 13); ctx.fill();
        ctx.fillStyle = p.color; ctx.fillText(label, p.x, p.y - 138);
        var d = Math.hypot(state.player.x - p.x, state.player.y - (p.y + 30));
        if (d < 120 && state.mode === 'play') {
          ctx.fillStyle = '#ffd98a'; ctx.font = '900 17px "Segoe UI",sans-serif';
          ctx.fillText('Press E to enter', p.x, p.y + 52 + Math.sin(t * 4) * 3);
        }
      });
    }

    if (!state.dungeon) {
      if (AA.Worlds) AA.Worlds.drawPortals(ctx, state, t, cam, vw, vh);
      if (AA.Equip) AA.Equip.drawChests(ctx, state, t, cam, vw, vh);
    }
    if (AA.Story && (state.worldId || 'real') === 'real') AA.Story.drawWorld(ctx, state, t, cam, vw, vh);
    if (AA.Story) AA.Story.drawDungeon(ctx, state, t);

    /* y-sorted dynamic entities with view culling */
    var ents = [];
    if (!state.dungeon && (state.worldId || 'real') === 'real') {
      G.npcs.forEach(function (npc) {
        if (npc.x > cam.x - 90 && npc.y > cam.y - 140 && npc.x < cam.x + vw + 90 && npc.y < cam.y + vh + 90)
          ents.push({ y: npc.y, kind: 'npc', o: npc });
      });
    }
    state.enemies.forEach(function (e) {
      if (!e.dead && e.x > cam.x - 130 && e.y > cam.y - 160 && e.x < cam.x + vw + 130 && e.y < cam.y + vh + 130)
        ents.push({ y: e.y + e.r * 0.6, kind: 'enemy', o: e });
    });
    ents.push({ y: state.player.y + 10, kind: 'player', o: state.player });
    if (!state.dungeon && (state.worldId || 'real') === 'real') {
      visibleProps(cam, vw, vh).forEach(function (pr) {
        ents.push({ y: pr.y, kind: 'prop', o: pr });
      });
      G.plazaDecor.forEach(function (dec) {
        if (state.decorations.indexOf(dec.kind) < 0) return;
        if (dec.x > cam.x - 160 && dec.y > cam.y - 160 && dec.x < cam.x + vw + 160 && dec.y < cam.y + vh + 160)
          ents.push({ y: dec.y + 30, kind: 'decor', o: dec });
      });
    }
    if (state.dungeon) {
      var dd = state.dungeon.def;
      dd.furniture.forEach(function (f) {
        if (f.x + f.w > cam.x - 80 && f.y + f.h > cam.y - 120 && f.x < cam.x + vw + 80 && f.y < cam.y + vh + 80)
          ents.push({ y: f.y + f.h, kind: 'furn', o: f });
      });
      var wallList = [{ x: 40, y: 40, w: dd.w - 80, h: 22 }, { x: 40, y: dd.h - 62, w: dd.w - 80, h: 22 },
                      { x: 40, y: 40, w: 22, h: dd.h - 80 }, { x: dd.w - 62, y: 40, w: 22, h: dd.h - 80 }]
        .concat(dd.walls);
      wallList.forEach(function (w) {
        if (w.x + w.w > cam.x - 80 && w.y + w.h > cam.y - 120 && w.x < cam.x + vw + 80 && w.y - 60 < cam.y + vh)
          ents.push({ y: w.y + w.h, kind: 'wall', o: w });
      });
    }
    var activePet = (!state.dungeon && AA.Pets) ? AA.Pets.activePet(state) : null;
    if (activePet && state.petPos)
      ents.push({ y: state.petPos.y + 12, kind: 'pet', o: activePet });
    ents.sort(function (a, b) { return a.y - b.y; });
    ents.forEach(function (en) {
      stats.entitiesDrawn++;
      if (en.kind === 'npc') AA.drawNPC(ctx, en.o, t, AA.questMarker(state, en.o.id));
      else if (en.kind === 'enemy') AA.drawEnemy(ctx, en.o, t);
      else if (en.kind === 'prop') {
        var sp = propSprite(en.o.kind, en.o.o);
        /* occlusion: fade tall props hiding the player */
        var pl = state.player, bd2 = propBounds(en.o.kind, en.o.o);
        var occl = (en.o.kind === 'b' || en.o.kind === 't' || en.o.kind === 'l') &&
          pl.y + 10 < en.y && pl.y > en.y - 300 &&
          pl.x > bd2.x + 20 && pl.x < bd2.x + bd2.w - 20;
        if (occl) ctx.globalAlpha = 0.52;
        ctx.drawImage(sp.img, sp.x, sp.y);
        ctx.globalAlpha = 1;
      }
      else if (en.kind === 'decor') drawDecorOne(ctx, state, en.o, t);
      else if (en.kind === 'furn') {
        /* extruded furniture: body lifted, front face below */
        var fu = en.o;
        if (fu.kind !== 'rug') {
          ctx.fillStyle = 'rgba(24,18,36,.45)';
          ctx.fillRect(fu.x + 4, fu.y + fu.h - 16, fu.w - 8, 20);
        }
        ctx.save(); ctx.translate(0, fu.kind === 'rug' ? 0 : -18);
        paintFurniture(ctx, fu);
        ctx.restore();
      }
      else if (en.kind === 'wall') {
        var dd2 = state.dungeon.def;
        if (dd2._wallRect) dd2._wallRect(ctx, en.o.x, en.o.y, en.o.w, en.o.h);
      }
      else if (en.kind === 'pet') {
        AA.Pets.drawOne(ctx, en.o.id, state.petPos.x, state.petPos.y,
          AA.Pets.stageOf ? AA.Pets.stageOf(en.o.data) : (en.o.data.level >= 10 ? 2 : en.o.data.level >= 5 ? 1 : 0),
          t, en.o.sp.evo[en.o.data.level >= 10 ? 2 : en.o.data.level >= 5 ? 1 : 0] + ' Lv' + en.o.data.level);
      }
      else AA.drawPlayer(ctx, en.o, t);
    });

    if (AA.Pets && !state.dungeon && AA.Pets.drawWild) AA.Pets.drawWild(ctx, state, t, cam, vw, vh);
    AA.drawFx(ctx, cam, vw, vh);
    ctx.restore();

    /* warm sunlight + vignette (cached gradient) */
    if (!vignette || vigW !== vw || vigH !== vh) {
      vignette = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.42, vw / 2, vh / 2, Math.max(vw, vh) * 0.78);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, state.dungeon ? 'rgba(4,10,16,.52)' : 'rgba(20,34,24,.34)');
      vigW = vw; vigH = vh;
    }
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, vw, vh);
    /* v7 day/night cycle (240s): dawn gold -> day -> dusk magenta -> night */
    if (!state.dungeon) {
      var cyc = (t % 240) / 240;
      var night = Math.max(0, Math.sin((cyc - 0.55) * Math.PI * 2)) * 0.20;
      var dawn = Math.max(0, 1 - Math.abs(cyc - 0.08) * 6) * 0.13;
      if (night > 0.01) { ctx.fillStyle = 'rgba(8,10,48,' + night + ')'; ctx.fillRect(0, 0, vw, vh); }
      if (dawn > 0.01) { ctx.fillStyle = 'rgba(255,170,80,' + dawn + ')'; ctx.fillRect(0, 0, vw, vh); }
    }
    if (!state.dungeon) {
      /* v6 cyber erosion: violet night tint + neon bloom + data rain */
      var tint = ctx.createLinearGradient(0, 0, 0, vh);
      tint.addColorStop(0, 'rgba(40,0,90,.34)');
      tint.addColorStop(0.55, 'rgba(90,0,110,.16)');
      tint.addColorStop(1, 'rgba(0,20,60,.26)');
      ctx.fillStyle = tint; ctx.fillRect(0, 0, vw, vh);
      var bloom = ctx.createRadialGradient(vw * 0.82, vh * 0.1, 10, vw * 0.82, vh * 0.1, vw * 0.5);
      bloom.addColorStop(0, 'rgba(255,46,166,.20)'); bloom.addColorStop(1, 'rgba(255,46,166,0)');
      ctx.fillStyle = bloom; ctx.fillRect(0, 0, vw, vh);
      var bloom2 = ctx.createRadialGradient(vw * 0.1, vh * 0.9, 10, vw * 0.1, vh * 0.9, vw * 0.45);
      bloom2.addColorStop(0, 'rgba(0,229,255,.16)'); bloom2.addColorStop(1, 'rgba(0,229,255,0)');
      ctx.fillStyle = bloom2; ctx.fillRect(0, 0, vw, vh);
      /* data rain: falling pixel columns */
      ctx.font = '700 13px monospace'; ctx.textAlign = 'left';
      for (var ri = 0; ri < 26; ri++) {
        var rx = ((ri * 173) % Math.max(1, vw));
        var ry = ((ri * 311 + t * (190 + (ri % 5) * 60)) % (vh + 160)) - 80;
        ctx.fillStyle = ri % 3 ? 'rgba(0,229,255,.30)' : 'rgba(255,46,166,.30)';
        ctx.fillText(ri % 2 ? '01' : '10', rx, ry);
        ctx.fillRect(rx + 3, ry + 6, 3, 26);
      }
      /* holo ads drifting at screen edges */
      if ((state.worldId || 'real') === 'real') {
        ctx.font = '900 15px monospace'; ctx.textAlign = 'center';
        var ads = ['DESIGN IN 4 SECONDS!', 'NO DOORS? NO PROBLEM', 'TASTE IS A BUG', 'PROMPT IT. SHIP IT.'];
        for (var ai = 0; ai < 2; ai++) {
          var ax = vw * (0.2 + ai * 0.6), ay = 64 + Math.sin(t * 1.7 + ai * 2) * 7;
          var ad = ads[Math.floor(t / 4 + ai * 2) % ads.length];
          var aw = ctx.measureText(ad).width + 30;
          ctx.fillStyle = 'rgba(10,2,36,.72)'; ctx.fillRect(ax - aw / 2, ay - 17, aw, 34);
          ctx.strokeStyle = ai ? '#00e5ff' : '#ff2ea6'; ctx.lineWidth = 2;
          ctx.strokeRect(ax - aw / 2, ay - 17, aw, 34);
          ctx.fillStyle = ai ? '#00e5ff' : '#ff5fa2';
          ctx.fillText(ad, ax, ay + 5);
        }
      }
    }
    if (state.story && state.story.revealed && !state.dungeon && !state.story.done) {
      var dusk = ctx.createLinearGradient(0, 0, 0, vh);
      dusk.addColorStop(0, 'rgba(120,20,70,.20)'); dusk.addColorStop(0.6, 'rgba(120,20,70,.05)');
      dusk.addColorStop(1, 'rgba(20,6,30,.16)');
      ctx.fillStyle = dusk; ctx.fillRect(0, 0, vw, vh);
    }
    if (state.story && state.story.glitch > 0) {
      var ga = Math.min(0.5, state.story.glitch * 0.3);
      for (var gi = 0; gi < 14; gi++) {
        var gy = ((Math.sin(t * 47 + gi * 91) * 0.5 + 0.5) * vh) | 0;
        ctx.fillStyle = gi % 3 ? 'rgba(255,77,109,' + ga + ')' : 'rgba(127,212,232,' + ga + ')';
        ctx.fillRect(((gi * 197 + t * 900) % (vw + 240)) - 120, gy, 130 + (gi % 4) * 70, 3 + (gi % 3) * 3);
      }
      ctx.fillStyle = 'rgba(255,255,255,' + ga * 0.35 + ')';
      ctx.fillRect(0, (t * 620) % vh, vw, 2);
    }
    if (state.flash > 0) {
      ctx.fillStyle = 'rgba(255,250,240,' + Math.min(0.92, state.flash) + ')';
      ctx.fillRect(0, 0, vw, vh);
    }
    if (state.player.hurtT > 0) {
      ctx.fillStyle = 'rgba(255,70,60,' + (state.player.hurtT * 0.35) + ')';
      ctx.fillRect(0, 0, vw, vh);
    }
  };
  AA.clearRenderCaches = function () { tileCache.clear(); dungeonCache = {}; spriteCache.clear(); };
  AA.propSpriteCount = function () { return spriteCache.size; };
})();
