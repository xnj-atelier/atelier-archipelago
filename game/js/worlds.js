/* Atelier Continent v6 — worlds.js
   Three worlds: the cyber-eroded Real Continent, Cyberspace (the
   MAINFRAME's domain: circuit grid, data rivers, firewall maze) and
   Memory Dream (soft pixel dream, inspiration motes, pet habitat).
   Portal gates + glitch transition; each world has its own enemies,
   pickups, zone names and minimap. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.WORLDS = {
    real:  { name: 'Real Continent', w: 9000, h: 6500 },
    cyber: { name: 'Cyberspace', w: 3600, h: 2600, spawn: { x: 400, y: 1300 } },
    dream: { name: 'Memory Dream', w: 3200, h: 2400, spawn: { x: 1600, y: 2000 } }
  };

  /* portal gates: in real world + return gates in each other world */
  AA.WORLD_PORTALS = [
    { id: 'toCyber', from: 'real', to: 'cyber', x: 2200, y: 1080, name: '⬡ CYBERSPACE GATE', color: '#00e5ff' },
    { id: 'toDream', from: 'real', to: 'dream', x: 3600, y: 2050, name: '☾ MEMORY DREAM GATE', color: '#e040fb' },
    { id: 'cyberBack', from: 'cyber', to: 'real', x: 400, y: 1140, name: '⬡ RETURN TO REALITY', color: '#00e5ff' },
    { id: 'dreamBack', from: 'dream', to: 'real', x: 1600, y: 1860, name: '☾ WAKE UP', color: '#e040fb' }
  ];

  /* firewall maze walls (cyber) — rects with gaps */
  var FIREWALLS = [
    { x: 900, y: 0, w: 46, h: 980 }, { x: 900, y: 1240, w: 46, h: 1360 },
    { x: 1750, y: 420, w: 46, h: 1500 }, { x: 1750, y: 2180, w: 46, h: 420 },
    { x: 2600, y: 0, w: 46, h: 760 }, { x: 2600, y: 1020, w: 46, h: 1580 },
    { x: 946, y: 820, w: 804, h: 46 }, { x: 1796, y: 1700, w: 804, h: 46 }
  ];
  var DREAM_PONDS = [
    { x: 800, y: 700, rx: 330, ry: 200 }, { x: 2450, y: 650, rx: 380, ry: 220 },
    { x: 1600, y: 1250, rx: 300, ry: 180 }, { x: 700, y: 1850, rx: 280, ry: 170 },
    { x: 2600, y: 1750, rx: 320, ry: 190 }
  ];

  var SPAWNS = {
    cyber: [
      ['vantix', 700, 600], ['nodulix', 1200, 500], ['abyssalune', 1400, 1100],
      ['duolume', 1300, 1900], ['loopbyte', 2100, 700], ['emberbyte', 2250, 1300],
      ['abyssalune', 2300, 2200], ['vantix', 3000, 600], ['nodulix', 3150, 1300],
      ['duolume', 3050, 2100], ['loopbyte', 700, 2100], ['emberbyte', 1200, 2350]
    ],
    dream: [
      ['loopbyte', 1100, 500], ['duolume', 2100, 450], ['nodulix', 500, 1300],
      ['emberbyte', 2750, 1250], ['loopbyte', 1600, 800], ['duolume', 2350, 2050]
    ]
  };

  /* pickups: cyber = data shards (pixels), dream = inspiration motes */
  function makePickups() {
    var list = [], i;
    for (i = 0; i < 26; i++) list.push({ world: 'cyber', kind: 'shard',
      x: 300 + (i * 613) % 3100, y: 260 + (i * 389) % 2100, taken: false });
    for (i = 0; i < 30; i++) list.push({ world: 'dream', kind: 'mote',
      x: 260 + (i * 521) % 2750, y: 240 + (i * 337) % 1950, taken: false });
    return list;
  }

  AA.Worlds = {
    pickups: makePickups(),
    size: function (state) {
      if (state.dungeon) return state.dungeon.def;
      return AA.WORLDS[state.worldId || 'real'];
    },
    walkable: function (state, x, y, rad) {
      var w = AA.WORLDS[state.worldId];
      if (!w) return false;
      rad = rad || 16;
      if (x < rad + 8 || y < rad + 8 || x > w.w - rad - 8 || y > w.h - rad - 8) return false;
      if (state.worldId === 'cyber') {
        for (var i = 0; i < FIREWALLS.length; i++) {
          var f = FIREWALLS[i];
          var fnx = Math.max(f.x, Math.min(x, f.x + f.w));
          var fny = Math.max(f.y, Math.min(y, f.y + f.h));
          var fdx = x - fnx, fdy = y - fny;
          if (fdx * fdx + fdy * fdy < rad * rad) return false;
        }
      } else if (state.worldId === 'dream') {
        for (var j = 0; j < DREAM_PONDS.length; j++) {
          var pd = DREAM_PONDS[j];
          var dx = (x - pd.x) / (pd.rx + rad * 0.4), dy = (y - pd.y) / (pd.ry + rad * 0.4);
          if (dx * dx + dy * dy < 1) return false;
        }
      }
      return true;
    },
    snap: function (state, x, y) {
      if (AA.Worlds.walkable(state, x, y, 16)) return { x: x, y: y };
      for (var r = 60; r <= 720; r += 60) {
        for (var a = 0; a < 12; a++) {
          var nx = x + Math.cos(a * Math.PI / 6) * r, ny = y + Math.sin(a * Math.PI / 6) * r;
          if (AA.Worlds.walkable(state, nx, ny, 16)) return { x: nx, y: ny };
        }
      }
      var sp = AA.WORLDS[state.worldId].spawn;
      return { x: sp.x, y: sp.y };
    },
    zoneName: function (state) {
      if (state.worldId === 'cyber') {
        var x = state.player.x;
        return x < 900 ? 'Cyberspace · Login Fields' : x < 1750 ? 'Cyberspace · Firewall Maze'
          : x < 2600 ? 'Cyberspace · Data Rivers' : 'Cyberspace · Core Approach';
      }
      if (state.worldId === 'dream') {
        return state.player.y < 1000 ? 'Memory Dream · Childhood Rooms'
          : state.player.y < 1700 ? 'Memory Dream · First Sketches' : 'Memory Dream · Inspiration Shore';
      }
      return AA.zoneAt(state.player.x, state.player.y).name;
    },
    portalAt: function (state) {
      if (state.dungeon) return null;
      for (var i = 0; i < AA.WORLD_PORTALS.length; i++) {
        var p = AA.WORLD_PORTALS[i];
        if (p.from === (state.worldId || 'real') &&
            Math.hypot(state.player.x - p.x, state.player.y - (p.y + 40)) < 125) return p;
      }
      return null;
    },
    spawnEnemies: function (state, worldId) {
      if (worldId === 'real') {
        return AA.SPAWNS.map(function (sp) {
          var sn = AA.snapWalkable(sp[1], sp[2], 20);
          return AA.makeEnemy(sp[0], sn.x, sn.y);
        });
      }
      var boost = worldId === 'cyber' ? 1.7 : 0.8;
      return (SPAWNS[worldId] || []).map(function (sp) {
        var e = AA.makeEnemy(sp[0], sp[1], sp[2]);
        e.hp = e.maxHp = Math.round(e.hp * boost);
        e.dmg = Math.round(e.dmg * (worldId === 'cyber' ? 1.5 : 0.8));
        e.xp = Math.round(e.xp * (worldId === 'cyber' ? 2.2 : 1.2));
        return e;
      });
    },
    /* travel: swap enemy sets, remember positions, glitch transition */
    travel: function (state, portal, snapCamera) {
      var from = state.worldId || 'real', to = portal.to;
      state.worldPos = state.worldPos || {};
      state.worldPos[from] = { x: state.player.x, y: state.player.y + 130 };
      state.worldId = to;
      state.enemies = AA.Worlds.spawnEnemies(state, to);
      state.projectiles = []; state.lasers = [];
      state.player.riding = false;
      state.petPos = null;
      var dest;
      if (to === 'real') {
        dest = state.worldPos.real || { x: 2200, y: 1300 };
        var sn = AA.snapWalkable(dest.x, dest.y, 16);
        state.player.x = sn.x; state.player.y = sn.y;
      } else {
        dest = state.worldPos[to] || AA.WORLDS[to].spawn;
        var sn2 = AA.Worlds.snap(state, dest.x, dest.y);
        state.player.x = sn2.x; state.player.y = sn2.y;
      }
      state.player.vx = state.player.vy = 0;
      state.glitchT = 0.85;
      if (state.story) state.story.glitch = Math.max(state.story.glitch || 0, 0.8);
      if (snapCamera) snapCamera();
      AA.Audio.quest();
      AA.toast(state, to === 'cyber' ? '⬡ CYBERSPACE — the MAINFRAME\'s domain. Stronger badges, richer drops.'
        : to === 'dream' ? '☾ MEMORY DREAM — where Aria\'s ideas are born. Gather inspiration motes.'
        : '🌍 Back in the Real Continent.');
      if (AA.Codex) AA.Codex.unlock(state, to === 'cyber' ? 'cyberspace' : to === 'dream' ? 'dream' : 'realworld');
      if (AA.Save) AA.Save.save(state);
    },
    updatePickups: function (state, dt) {
      if (state.dungeon || (state.worldId || 'real') === 'real') return;
      var p = state.player;
      AA.Worlds.pickups.forEach(function (pk) {
        if (pk.taken || pk.world !== state.worldId) return;
        if (Math.hypot(p.x - pk.x, p.y - pk.y) < 48) {
          pk.taken = true;
          if (pk.kind === 'shard') {
            state.pixels = (state.pixels || 0) + 12;
            AA.fxText(state, pk.x, pk.y - 34, '+12 pixels ◆', '#00e5ff');
          } else {
            AA.gainInspiration(14);
            AA.fxText(state, pk.x, pk.y - 34, '+14 inspiration ☾', '#e040fb');
          }
          AA.Audio.pickup();
          AA.fxBurst(pk.x, pk.y, 12, pk.kind === 'shard' ? '#00e5ff' : '#e040fb', 170, 4);
          setTimeout(function () { pk.taken = false; }, 60000);
        }
      });
    },
    /* ---- rendering: cyber circuit ground / dream pastel ground ---- */
    drawGround: function (ctx, state, cam, vw, vh, t) {
      var cyber = state.worldId === 'cyber';
      ctx.fillStyle = cyber ? '#07031c' : '#241536';
      ctx.fillRect(cam.x - 20, cam.y - 20, vw + 40, vh + 40);
      var grid = 128;
      var gx0 = Math.floor(cam.x / grid) * grid, gy0 = Math.floor(cam.y / grid) * grid;
      ctx.lineWidth = 2;
      for (var gx = gx0; gx < cam.x + vw + grid; gx += grid) {
        ctx.strokeStyle = cyber ? 'rgba(0,229,255,.20)' : 'rgba(224,64,251,.14)';
        ctx.beginPath(); ctx.moveTo(gx, cam.y - 20); ctx.lineTo(gx, cam.y + vh + 20); ctx.stroke();
      }
      for (var gy = gy0; gy < cam.y + vh + grid; gy += grid) {
        ctx.strokeStyle = cyber ? 'rgba(255,46,166,.16)' : 'rgba(0,229,255,.10)';
        ctx.beginPath(); ctx.moveTo(cam.x - 20, gy); ctx.lineTo(cam.x + vw + 20, gy); ctx.stroke();
      }
      /* circuit nodes / dream stars, deterministic per cell */
      for (var cx = gx0; cx < cam.x + vw + grid; cx += grid) {
        for (var cy = gy0; cy < cam.y + vh + grid; cy += grid) {
          var hsh = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453) % 1;
          if (hsh < 0.55) continue;
          var nx = cx + hsh * 90, ny = cy + ((hsh * 7) % 1) * 90;
          var pulse = 0.5 + Math.sin(t * 3 + hsh * 20) * 0.5;
          ctx.fillStyle = cyber ? 'rgba(0,229,255,' + (0.35 + pulse * 0.5) + ')'
                                : 'rgba(255,215,64,' + (0.3 + pulse * 0.55) + ')';
          ctx.fillRect(nx, ny, cyber ? 8 : 6, cyber ? 8 : 6);
          if (cyber) { ctx.fillRect(nx + 3, ny - 26, 2, 26); ctx.fillRect(nx + 3, ny + 8, 30, 2); }
        }
      }
      if (cyber) {
        /* data rivers: flowing neon bands */
        [640, 1500, 2350].forEach(function (ry, i) {
          ctx.fillStyle = i % 2 ? 'rgba(124,77,255,.30)' : 'rgba(0,229,255,.24)';
          ctx.fillRect(cam.x - 20, ry, vw + 40, 54);
          ctx.fillStyle = 'rgba(255,255,255,.75)';
          for (var dx = 0; dx < vw + 160; dx += 160) {
            var fx = cam.x - 80 + ((dx + t * (140 + i * 50)) % (vw + 160));
            ctx.fillRect(fx, ry + 12 + (i * 13) % 28, 34, 5);
          }
        });
        /* firewall walls */
        FIREWALLS.forEach(function (f) {
          if (f.x > cam.x + vw || f.y > cam.y + vh || f.x + f.w < cam.x || f.y + f.h < cam.y) return;
          /* v7 extruded firewall block */
          ctx.fillStyle = '#180424'; ctx.fillRect(f.x + 14, f.y - 26, f.w, f.h);
          ctx.fillStyle = '#2a0a3a'; ctx.fillRect(f.x, f.y - 26, f.w, f.h + 26);
          ctx.fillStyle = '#4a1060'; ctx.fillRect(f.x, f.y - 26, f.w, 14);
          ctx.fillStyle = '#ff2ea6'; ctx.fillRect(f.x, f.y - 26, f.w, 5);
          ctx.strokeStyle = '#ff2ea6'; ctx.lineWidth = 3;
          ctx.strokeRect(f.x + 2, f.y - 24, f.w - 4, f.h + 22);
          ctx.fillStyle = 'rgba(255,46,166,.8)';
          var stepY = f.h > f.w;
          for (var s = 18; s < (stepY ? f.h : f.w) - 10; s += 64) {
            if (stepY) ctx.fillRect(f.x + 8, f.y + s - 20, f.w - 16, 5);
            else ctx.fillRect(f.x + s, f.y - 12, 5, f.h - 2);
          }
        });
      } else {
        /* dream ponds + floating islands of light */
        DREAM_PONDS.forEach(function (pd) {
          /* floating island underside */
          ctx.fillStyle = 'rgba(60,36,96,.85)';
          ctx.beginPath();
          ctx.moveTo(pd.x - pd.rx * 0.92, pd.y + 6);
          ctx.lineTo(pd.x + pd.rx * 0.92, pd.y + 6);
          ctx.lineTo(pd.x + pd.rx * 0.3, pd.y + pd.ry + 92);
          ctx.lineTo(pd.x - pd.rx * 0.18, pd.y + pd.ry + 60);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(224,64,251,.5)';
          ctx.fillRect(pd.x - 8, pd.y + pd.ry + 30, 16, 16);
          ctx.fillStyle = 'rgba(64,196,255,.4)';
          ctx.beginPath(); ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(224,64,251,.65)'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, 7); ctx.stroke();
        });
        for (var fi = 0; fi < 26; fi++) {
          var fx2 = cam.x + ((fi * 379 + t * 26) % (vw + 80)) - 40;
          var fy2 = cam.y + ((fi * 211) % (vh + 60)) + Math.sin(t * 1.6 + fi) * 12;
          ctx.fillStyle = fi % 3 ? 'rgba(255,128,171,.8)' : 'rgba(0,229,255,.8)';
          ctx.fillRect(fx2, fy2, 6, 6);
        }
      }
      /* pickups */
      AA.Worlds.pickups.forEach(function (pk) {
        if (pk.taken || pk.world !== state.worldId) return;
        if (pk.x < cam.x - 50 || pk.y < cam.y - 50 || pk.x > cam.x + vw + 50 || pk.y > cam.y + vh + 50) return;
        var bob = Math.sin(t * 3.6 + pk.x) * 5;
        ctx.fillStyle = pk.kind === 'shard' ? '#00e5ff' : '#e040fb';
        ctx.save(); ctx.translate(pk.x, pk.y + bob); ctx.rotate(Math.PI / 4);
        ctx.fillRect(-10, -10, 20, 20);
        ctx.fillStyle = '#fff'; ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      });
    },
    drawPortals: function (ctx, state, t, cam, vw, vh) {
      AA.WORLD_PORTALS.forEach(function (p) {
        if (p.from !== (state.worldId || 'real')) return;
        if (p.x < cam.x - 240 || p.y < cam.y - 260 || p.x > cam.x + vw + 240 || p.y > cam.y + vh + 240) return;
        var pulse = 1 + Math.sin(t * 3.2) * 0.06;
        /* 2.5D stone pillars + base */
        ctx.fillStyle = 'rgba(10,8,30,.4)'; ctx.fillRect(p.x - 84, p.y + 78, 190, 16);
        ctx.fillStyle = '#2c2444'; ctx.fillRect(p.x - 86, p.y - 96, 26, 178); ctx.fillRect(p.x + 60, p.y - 96, 26, 178);
        ctx.fillStyle = '#453a66'; ctx.fillRect(p.x - 86, p.y - 96, 9, 178); ctx.fillRect(p.x + 60, p.y - 96, 9, 178);
        ctx.fillStyle = p.color; ctx.fillRect(p.x - 92, p.y - 112, 38, 18); ctx.fillRect(p.x + 54, p.y - 112, 38, 18);
        ctx.fillStyle = '#241c3a'; ctx.fillRect(p.x - 70, p.y + 74, 140, 14);
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(pulse, pulse);
        ctx.strokeStyle = p.color; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.ellipse(0, 0, 58, 86, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 0, 44, 72, 0, t * 1.4, t * 1.4 + 4.4); ctx.stroke();
        ctx.fillStyle = p.color; ctx.globalAlpha = 0.20;
        ctx.beginPath(); ctx.ellipse(0, 0, 52, 80, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        for (var i = 0; i < 8; i++) {
          var a = t * 2 + i * Math.PI / 4;
          ctx.fillStyle = i % 2 ? p.color : '#fff';
          ctx.fillRect(Math.cos(a) * 62 - 4, Math.sin(a) * 90 - 4, 8, 8);
        }
        ctx.restore();
        ctx.font = '900 16px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var tw = ctx.measureText(p.name).width;
        ctx.fillStyle = 'rgba(6,10,26,.85)';
        ctx.fillRect(p.x - tw / 2 - 11, p.y - 138, tw + 22, 28);
        ctx.strokeStyle = p.color; ctx.lineWidth = 2;
        ctx.strokeRect(p.x - tw / 2 - 11, p.y - 138, tw + 22, 28);
        ctx.fillStyle = p.color; ctx.fillText(p.name, p.x, p.y - 123);
        if (Math.hypot(state.player.x - p.x, state.player.y - (p.y + 40)) < 125 && state.mode === 'play') {
          ctx.fillStyle = '#fff'; ctx.font = '900 17px monospace';
          ctx.fillText('Press E to travel', p.x, p.y + 116 + Math.sin(t * 4) * 3);
        }
      });
    },
    drawMinimap: function (canvas, state) {
      var ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
      var world = AA.WORLDS[state.worldId], sx = w / world.w, sy = h / world.h;
      ctx.fillStyle = state.worldId === 'cyber' ? '#0a0524' : '#2c1a44';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = state.worldId === 'cyber' ? 'rgba(0,229,255,.35)' : 'rgba(224,64,251,.35)';
      ctx.lineWidth = 1;
      for (var gx = 0; gx < w; gx += 18) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
      for (var gy = 0; gy < h; gy += 18) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
      if (state.worldId === 'cyber') {
        ctx.fillStyle = '#ff2ea6';
        FIREWALLS.forEach(function (f) {
          ctx.fillRect(f.x * sx, f.y * sy, Math.max(2, f.w * sx), Math.max(2, f.h * sy));
        });
      } else {
        ctx.fillStyle = 'rgba(64,196,255,.75)';
        DREAM_PONDS.forEach(function (pd) {
          ctx.beginPath(); ctx.ellipse(pd.x * sx, pd.y * sy, pd.rx * sx, pd.ry * sy, 0, 0, 7); ctx.fill();
        });
      }
      AA.WORLD_PORTALS.forEach(function (p) {
        if (p.from !== state.worldId) return;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, 6, 0, 7); ctx.fill();
      });
      state.enemies.forEach(function (e) {
        if (e.dead) return;
        ctx.fillStyle = '#ffb199';
        ctx.beginPath(); ctx.arc(e.x * sx, e.y * sy, 3.4, 0, 7); ctx.fill();
      });
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(state.player.x * sx, state.player.y * sy, 5.5, 0, 7); ctx.fill(); ctx.stroke();
    }
  };
})();
