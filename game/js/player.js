/* Atelier Continent — player.js : Aria, interior designer, tape-measure hero. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.newPlayer = function () {
    return {
      x: AA.WORLD.spawn.x, y: AA.WORLD.spawn.y, vx: 0, vy: 0,
      hp: 100, maxHp: 100, face: 1, angle: 0, walkPhase: 0, moving: false,
      attackT: 0, attackCd: 0, iframes: 0, dashT: 0, hurtT: 0
    };
  };

  AA.hurtPlayer = function (state, dmg, fromX, fromY) {
    var p = state.player;
    if (p.iframes > 0 || state.mode !== 'play') return;
    if (AA.Equip) dmg = Math.max(1, dmg - AA.Equip.stats(state).def);
    p.hp -= dmg; p.iframes = 0.7; p.hurtT = 0.35;
    var dx = p.x - fromX, dy = p.y - fromY, d = Math.hypot(dx, dy) || 1;
    p.vx += dx / d * 260; p.vy += dy / d * 260;
    AA.Audio.hurt();
    AA.fxText(state, p.x, p.y - 54, '-' + dmg, '#ff9a8a');
    if (p.hp <= 0) AA.onPlayerDown(state);
  };

  /* v7 pixel RPG sprite: chunky rects on a 4px grid, walk-cycle legs,
     4-way facing (down/up/side flip), outline + rim light. */
  function px(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function drawHero(ctx, x, y, t, o) {
    /* o: {face, angle, moving, walkPhase, coat, apron, hair, skin, attackT} */
    var bob = o.moving ? Math.abs(Math.sin(o.walkPhase)) * 4 : Math.sin(t * 2.4 + x) * 1.5;
    var yy = y - bob;
    var dir = Math.abs(Math.sin(o.angle || 0)) > 0.72 ? (Math.sin(o.angle) < 0 ? 'up' : 'down') : 'side';
    var f = o.face || 1;
    /* shadow */
    ctx.fillStyle = 'rgba(16,24,44,.34)';
    ctx.beginPath(); ctx.ellipse(x + 6, y + 26, 24, 8, 0, 0, 7); ctx.fill();
    /* legs: 2-frame walk */
    var step = o.moving ? Math.sin(o.walkPhase) * 10 : 0;
    px(ctx, x - 12 + step * 0.6, yy + 12, 9, 14, '#2e3d52');
    px(ctx, x + 3 - step * 0.6, yy + 12, 9, 14, '#243145');
    px(ctx, x - 13 + step * 0.6, yy + 24, 12, 5, '#1c1428'); /* boots */
    px(ctx, x + 2 - step * 0.6, yy + 24, 12, 5, '#1c1428');
    /* coat / dress body with side shade + belt */
    px(ctx, x - 16, yy - 22, 32, 36, o.coat);
    px(ctx, x + 8, yy - 22, 8, 36, 'rgba(0,0,0,.22)');
    px(ctx, x - 16, yy - 22, 6, 36, 'rgba(255,255,255,.20)');
    px(ctx, x - 19, yy + 8, 38, 8, o.coat);           /* skirt flare */
    if (o.apron) {
      px(ctx, x - 10, yy - 14, 20, 26, '#fdf6e9');
      px(ctx, x - 10, yy - 2, 20, 5, '#c65d7b');
      px(ctx, x - 6, yy + 4, 12, 7, '#f0e2c8');        /* pocket */
    }
    /* arms */
    var armSwing = o.moving ? Math.sin(o.walkPhase) * 6 : 0;
    px(ctx, x - 22, yy - 18 + armSwing * 0.5, 8, 20, o.coat);
    px(ctx, x - 22, yy + 0 + armSwing * 0.5, 8, 7, o.skin);
    /* head */
    px(ctx, x - 13, yy - 48, 26, 26, o.skin);
    px(ctx, x + 7, yy - 48, 6, 26, 'rgba(0,0,0,.14)');
    /* hair: cap + bun + side locks */
    px(ctx, x - 15, yy - 54, 30, 14, o.hair);
    px(ctx, x - 15, yy - 42, 6, 18, o.hair);
    px(ctx, x + 9, yy - 42, 6, 14, o.hair);
    px(ctx, x - f * 16 - 6, yy - 64, 14, 13, o.hair);  /* bun */
    px(ctx, x - f * 16 - 2, yy - 61, 5, 5, '#ffd23e'); /* hair pin */
    if (dir !== 'up') {
      var ex = dir === 'side' ? f * 5 : 0;
      px(ctx, x - 8 + ex, yy - 36, 5, 7, '#1c1428');
      px(ctx, x + 4 + ex, yy - 36, 5, 7, '#1c1428');
      px(ctx, x - 7 + ex, yy - 35, 2, 2, '#fff');
      px(ctx, x + 5 + ex, yy - 35, 2, 2, '#fff');
      px(ctx, x - 3 + ex, yy - 27, 7, 3, '#c65d7b');   /* mouth */
      px(ctx, x - 12 + ex, yy - 30, 5, 4, 'rgba(255,140,160,.7)'); /* blush */
      px(ctx, x + 8 + ex, yy - 30, 5, 4, 'rgba(255,140,160,.7)');
    } else {
      px(ctx, x - 13, yy - 44, 26, 20, o.hair);        /* back of head */
    }
    /* outline accents */
    ctx.strokeStyle = 'rgba(20,14,36,.65)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(x - 16, yy - 22, 32, 36);
    ctx.strokeRect(x - 13, yy - 48, 26, 26);
    return yy;
  }

  AA.drawPlayer = function (ctx, p, t) {
    if (p.riding && AA.Mounts) AA.Mounts.draw(ctx, AA.state || { player: p, mounts: null }, t);
    if (p.iframes > 0 && Math.floor(t * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    var lift = p.riding ? -26 : 0;
    var yy = drawHero(ctx, p.x, p.y + lift, t, {
      face: p.face, angle: p.angle, moving: p.moving && !p.riding,
      walkPhase: p.walkPhase, coat: '#e8a13c', apron: true,
      hair: '#4a2f22', skin: '#f6cfa8'
    });
    /* tape-measure arm + blade (attack swing) */
    var swing = p.attackT > 0 ? Math.sin((0.28 - p.attackT) / 0.28 * Math.PI) : 0;
    var armA = p.angle + (p.attackT > 0 ? -1.5 + swing * 2.6 : 0.55);
    var hx = p.x + Math.cos(armA) * 32, hy = yy - 12 + Math.sin(armA) * 32;
    ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = 8; ctx.lineCap = 'square';
    ctx.beginPath(); ctx.moveTo(p.x + p.face * 13, yy - 16); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(armA) * (28 + swing * 36), hy + Math.sin(armA) * (28 + swing * 36)); ctx.stroke();
    px(ctx, hx - 7, hy - 7, 14, 14, '#2b2f36');
    px(ctx, hx - 3, hy - 3, 6, 6, '#ffd23e');
    if (p.attackT > 0) {
      ctx.strokeStyle = 'rgba(255,217,138,' + (0.55 * swing) + ')'; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.arc(p.x, yy - 8, 64, p.angle - 1.15 + swing * 2.1, p.angle - 0.35 + swing * 2.1); ctx.stroke();
    }
    if (p.hurtT > 0) {
      ctx.strokeStyle = 'rgba(255,90,80,.85)'; ctx.lineWidth = 3;
      ctx.strokeRect(p.x - 24, yy - 58, 48, 88);
    }
    ctx.globalAlpha = 1;
  };

  AA.drawNPC = function (ctx, npc, t, marker) {
    var yy = drawHero(ctx, npc.x, npc.y, t, {
      face: 1, angle: Math.PI / 2, moving: false, walkPhase: 0,
      coat: npc.color, apron: false, hair: '#5a4030', skin: '#f6cfa8'
    });
    ctx.font = '700 13px monospace'; ctx.textAlign = 'center';
    var tw = ctx.measureText(npc.name).width;
    ctx.fillStyle = 'rgba(8,10,30,.85)';
    ctx.fillRect(npc.x - tw / 2 - 8, yy - 88, tw + 16, 20);
    ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2;
    ctx.strokeRect(npc.x - tw / 2 - 8, yy - 88, tw + 16, 20);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    ctx.fillText(npc.name, npc.x, yy - 77);
    if (marker) {
      ctx.font = '900 30px monospace';
      ctx.fillStyle = marker === '!' ? '#ffd23e' : '#9fe3ff';
      ctx.strokeStyle = 'rgba(10,22,28,.85)'; ctx.lineWidth = 4;
      var my = yy - 108 + Math.sin(t * 4) * 3;
      ctx.strokeText(marker, npc.x, my); ctx.fillText(marker, npc.x, my);
    }
  };
})();
