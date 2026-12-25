/* Atelier Continent — map.js
   Pre-rendered minimap + Tab big map: terrain, river, lake, roads,
   district names, dungeon entrances, commission markers, player arrow.
   Inside a dungeon the minimap switches to rooms / enemies / boss / exit. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};
  var G = AA.GEO;
  var baseCache = {};

  function baseMap(w, h) {
    var key = w + 'x' + h;
    if (baseCache[key]) return baseCache[key];
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    var sx = w / AA.WORLD.w, sy = h / AA.WORLD.h;
    function X(v) { return v * sx; } function Y(v) { return v * sy; }
    /* terrain blocks */
    ctx.fillStyle = '#74a85c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#eef4fa'; ctx.fillRect(0, 0, w, Y(500));
    ctx.fillStyle = '#4a8a4e';
    ctx.beginPath(); ctx.ellipse(X(3600), Y(2460), X(820), Y(640), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e2c48a';
    ctx.beginPath(); ctx.ellipse(X(2200), Y(2900), X(1180), Y(430), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c4b69e';
    ctx.beginPath(); ctx.arc(X(2200), Y(1600), X(430), 0, 7); ctx.fill();
    /* district tints */
    [['#b8c8d4', 880, 740], ['#d8c49c', 3560, 690], ['#e8b8c8', 820, 2460]].forEach(function (d) {
      ctx.fillStyle = d[0];
      ctx.beginPath(); ctx.ellipse(X(d[1]), Y(d[2]), X(560), Y(470), 0, 0, 7); ctx.fill();
    });
    /* buildings as dots */
    ctx.fillStyle = 'rgba(90,70,50,.55)';
    G.buildings.forEach(function (b) {
      ctx.fillRect(X(b.x), Y(b.y), Math.max(2, X(b.w)), Math.max(2, Y(b.h)));
    });
    /* v5 biomes */
    ctx.fillStyle = '#e8b8cc';
    ctx.beginPath(); ctx.ellipse(X(6400), Y(1050), X(900), Y(700), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b5a52';
    ctx.beginPath(); ctx.ellipse(X(8050), Y(2450), X(780), Y(680), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff7a3d';
    ctx.beginPath(); ctx.arc(X(8050), Y(2450), Math.max(3, X(120)), 0, 7); ctx.fill();
    ctx.fillStyle = '#7ab890';
    ctx.beginPath(); ctx.ellipse(X(3400), Y(5150), X(1050), Y(760), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e2c48a';
    ctx.beginPath(); ctx.ellipse(X(1500), Y(5550), X(1050), Y(720), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#a8c8a0';
    ctx.beginPath(); ctx.ellipse(X(5700), Y(4400), X(760), Y(620), 0, 0, 7); ctx.fill();
    /* sea + ponds */
    ctx.fillStyle = '#4aa8c8';
    ctx.beginPath(); ctx.ellipse(X(G.sea.x), Y(G.sea.y), X(G.sea.rx), Y(G.sea.ry), 0, 0, 7); ctx.fill();
    G.ponds.forEach(function (pd) {
      ctx.beginPath(); ctx.ellipse(X(pd.x), Y(pd.y), X(pd.rx), Y(pd.ry), 0, 0, 7); ctx.fill();
    });
    /* lake + river */
    ctx.fillStyle = '#4aa8c8';
    ctx.beginPath(); ctx.ellipse(X(G.lake.x), Y(G.lake.y), X(G.lake.rx), Y(G.lake.ry), 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4aa8c8'; ctx.lineWidth = Math.max(3, X(105)); ctx.lineCap = 'round';
    ctx.beginPath();
    G.river.forEach(function (p, i) { if (i === 0) ctx.moveTo(X(p.x), Y(p.y)); else ctx.lineTo(X(p.x), Y(p.y)); });
    ctx.stroke();
    /* roads */
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(2, X(58));
    G.roads.forEach(function (line) {
      ctx.beginPath();
      line.forEach(function (p, i) { if (i === 0) ctx.moveTo(X(p.x), Y(p.y)); else ctx.lineTo(X(p.x), Y(p.y)); });
      ctx.stroke();
    });
    /* bridges */
    ctx.fillStyle = '#96754e';
    G.bridges.forEach(function (by) {
      var bx = 2180 + Math.sin(by / 520) * 190 + Math.sin(by / 211) * 55;
      ctx.fillRect(X(bx - 150), Y(by - 46), X(300), Math.max(3, Y(92)));
    });
    baseCache[key] = c;
    return c;
  }

  function drawMarkers(ctx, state, w, h, big) {
    var sx = w / AA.WORLD.w, sy = h / AA.WORLD.h;
    function X(v) { return v * sx; } function Y(v) { return v * sy; }
    /* dungeon entrances */
    G.portals.forEach(function (p) {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(10,22,28,.85)'; ctx.lineWidth = 2;
      var r = big ? 11 : 7, cx = X(p.x), cy = Y(p.y);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (big) {
        ctx.font = '800 15px "Segoe UI",sans-serif'; ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(10,22,28,.8)'; ctx.lineWidth = 4;
        ctx.strokeText(p.name, cx, cy - 18);
        ctx.fillStyle = '#fff'; ctx.fillText(p.name, cx, cy - 18);
      }
    });
    /* commission markers */
    G.npcs.forEach(function (npc) {
      var m = AA.questMarker(state, npc.id);
      if (!m) return;
      ctx.font = '900 ' + (big ? 24 : 16) + 'px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(10,22,28,.85)'; ctx.lineWidth = 4;
      ctx.strokeText(m, X(npc.x), Y(npc.y));
      ctx.fillStyle = m === '!' ? '#ffd23e' : '#9fe3ff';
      ctx.fillText(m, X(npc.x), Y(npc.y));
    });
    /* district names on the big map */
    if (big) {
      ctx.font = '900 19px "Segoe UI",sans-serif'; ctx.textAlign = 'center';
      G.zones.forEach(function (z) {
        ctx.strokeStyle = 'rgba(10,22,28,.75)'; ctx.lineWidth = 5;
        ctx.strokeText(z.name.toUpperCase(), X(z.x), Y(z.y - z.r * 0.55));
        ctx.fillStyle = 'rgba(255,255,255,.94)';
        ctx.fillText(z.name.toUpperCase(), X(z.x), Y(z.y - z.r * 0.55));
      });
    }
    /* main-quest star markers */
    if (AA.Story && state.story && !state.story.done) {
      var obj = AA.Story.objective(state);
      var pulse = 1 + Math.sin(Date.now() / 280) * 0.22;
      (obj.markers || []).forEach(function (m) {
        if (m.dungeon) return;
        var mx = X(m.x), my = Y(m.y), mr = (big ? 17 : 12) * pulse;
        ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = 'rgba(10,22,28,.9)'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (var sp = 0; sp < 10; sp++) {
          var sa = -Math.PI / 2 + sp * Math.PI / 5, sr = sp % 2 ? mr * 0.45 : mr;
          var sx2 = mx + Math.cos(sa) * sr, sy2 = my + Math.sin(sa) * sr;
          if (sp === 0) ctx.moveTo(sx2, sy2); else ctx.lineTo(sx2, sy2);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (big && m.label) {
          ctx.font = '800 14px "Segoe UI",sans-serif'; ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(10,22,28,.85)'; ctx.lineWidth = 4;
          ctx.strokeText('★ ' + m.label, mx, my - mr - 8);
          ctx.fillStyle = '#ffe9b8'; ctx.fillText('★ ' + m.label, mx, my - mr - 8);
        }
      });
      if (state.story.chapter >= 5) {
        ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(X(AA.STORY_PORTAL.x), Y(AA.STORY_PORTAL.y), big ? 12 : 8, 0, 7);
        ctx.fill(); ctx.stroke();
      }
    }
    /* fast-travel signposts */
    (G.fastTravel || []).forEach(function (ft) {
      var known = state.discovered && state.discovered[ft.id];
      ctx.fillStyle = known ? '#ffd98a' : 'rgba(255,255,255,.45)';
      ctx.strokeStyle = 'rgba(10,22,28,.85)'; ctx.lineWidth = 1.6;
      var fr = big ? 8 : 5.5;
      ctx.beginPath(); ctx.arc(X(ft.x), Y(ft.y), fr, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a4a35';
      ctx.font = '900 ' + (big ? 13 : 9) + 'px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✦', X(ft.x), Y(ft.y) + 0.5);
    });
    /* player arrow */
    var p = state.player, px = X(p.x), py = Y(p.y);
    ctx.save(); ctx.translate(px, py); ctx.rotate(p.angle + Math.PI / 2);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(10,22,28,.9)'; ctx.lineWidth = 2;
    var r2 = big ? 13 : 9;
    ctx.beginPath();
    ctx.moveTo(0, -r2); ctx.lineTo(r2 * 0.72, r2 * 0.8); ctx.lineTo(0, r2 * 0.38); ctx.lineTo(-r2 * 0.72, r2 * 0.8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  AA.drawMinimap = function (canvas, state) {
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    if (state.dungeon) {
      var d = state.dungeon.def;
      var sx = w / d.w, sy = h / d.h;
      ctx.fillStyle = d.style === 'mainframe' ? '#180a24' : d.style === 'datacenter' ? '#22303c' : '#8a6a48';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = d.style === 'mainframe' ? '#2c1430' : d.style === 'datacenter' ? '#2c3e4c' : '#c9a06c';
      d.rooms.forEach(function (room) {
        ctx.fillRect(room.x * sx, room.y * sy, room.w * sx, room.h * sy);
      });
      ctx.fillStyle = 'rgba(240,226,200,.9)';
      d.walls.forEach(function (wall) {
        ctx.fillRect(wall.x * sx, wall.y * sy, Math.max(2, wall.w * sx), Math.max(2, wall.h * sy));
      });
      ctx.fillStyle = '#3d8a4e';
      ctx.fillRect((d.exit.x - 40) * sx, (d.exit.y - 24) * sy, 80 * sx, 48 * sy);
      (state.dungeon.nodes || []).forEach(function (n) {
        ctx.fillStyle = n.off ? '#6b7c8c' : '#ffd23e';
        ctx.beginPath(); ctx.arc(n.x * sx, n.y * sy, 5, 0, 7); ctx.fill();
      });
      state.enemies.forEach(function (e) {
        if (e.dead) return;
        ctx.fillStyle = e.boss ? '#ff4d6d' : '#ffb199';
        ctx.beginPath(); ctx.arc(e.x * sx, e.y * sy, e.boss ? 6 : 3.6, 0, 7); ctx.fill();
      });
      ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(10,22,28,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(state.player.x * sx, state.player.y * sy, 5.5, 0, 7); ctx.fill(); ctx.stroke();
      return;
    }
    ctx.drawImage(baseMap(w, h), 0, 0);
    drawMarkers(ctx, state, w, h, false);
  };

  AA.drawBigMap = function (canvas, state) {
    var ctx = canvas.getContext('2d');
    ctx.drawImage(baseMap(canvas.width, canvas.height), 0, 0);
    drawMarkers(ctx, state, canvas.width, canvas.height, true);
  };
})();
