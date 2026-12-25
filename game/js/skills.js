/* Atelier Continent — skills.js
   Q Tape Cyclone · R Inspiration Dash · F Colour Shockwave.
   Pooled particles + floating text live here too (zero per-frame allocs
   in the hot path: fixed-size pools reused round-robin). */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.SKILLS = [
    { id: 'cyclone', key: 'Q', name: 'Tape Cyclone', unlock: 1, cd: 6,
      icon: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="none" stroke="#ffd98a" stroke-width="5" stroke-dasharray="9 6"/><circle cx="24" cy="24" r="7" fill="#ffd23e"/></svg>' },
    { id: 'dash', key: 'R', name: 'Inspiration Dash', unlock: 2, cd: 3.5,
      icon: '<svg viewBox="0 0 48 48"><path d="M6 16h20M10 24h24M6 32h18" stroke="#9fe3ff" stroke-width="5" stroke-linecap="round"/><path d="M34 12l10 12-10 12z" fill="#ffd98a"/></svg>' },
    { id: 'shock', key: 'F', name: 'Colour Shockwave', unlock: 3, cd: 10,
      icon: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="none" stroke="#ff5fa2" stroke-width="5"/><circle cx="24" cy="24" r="12" fill="none" stroke="#ffd23e" stroke-width="5"/><circle cx="24" cy="24" r="5" fill="#5dc6f6"/></svg>' }
  ];

  /* ---------- pooled FX ---------- */
  var PMAX = 240, particles = [], pCursor = 0, i;
  for (i = 0; i < PMAX; i++) particles.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff', grav: 0 });
  var TMAX = 28, texts = [], tCursor = 0;
  for (i = 0; i < TMAX; i++) texts.push({ alive: false, x: 0, y: 0, life: 0, str: '', color: '#fff' });
  var rings = [], ghosts = [];

  AA.fxBurst = function (x, y, n, color, speed, size) {
    for (var k = 0; k < n; k++) {
      var p = particles[pCursor]; pCursor = (pCursor + 1) % PMAX;
      var a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * (speed || 190);
      p.alive = true; p.x = x; p.y = y;
      p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - 46;
      p.max = p.life = 0.45 + Math.random() * 0.55;
      p.size = (size || 4) * (0.6 + Math.random() * 0.8);
      p.color = Array.isArray(color) ? color[k % color.length] : color;
      p.grav = 260;
    }
  };
  AA.fxText = function (state, x, y, str, color) {
    var t = texts[tCursor]; tCursor = (tCursor + 1) % TMAX;
    t.alive = true; t.x = x; t.y = y; t.life = 1.15; t.str = str; t.color = color || '#fff';
  };
  AA.fxRing = function (x, y, maxR, color, width) {
    rings.push({ x: x, y: y, r: 12, maxR: maxR, color: color, width: width || 10, life: 0.5 });
    if (rings.length > 14) rings.shift();
  };
  AA.fxGhost = function (x, y, face) {
    ghosts.push({ x: x, y: y, face: face, life: 0.34 });
    if (ghosts.length > 22) ghosts.shift();
  };

  AA.updateFx = function (dt) {
    var k, p;
    for (k = 0; k < PMAX; k++) {
      p = particles[k];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (k = 0; k < TMAX; k++) {
      var t = texts[k];
      if (!t.alive) continue;
      t.life -= dt; t.y -= 42 * dt;
      if (t.life <= 0) t.alive = false;
    }
    for (k = rings.length - 1; k >= 0; k--) {
      var r = rings[k];
      r.life -= dt; r.r += (r.maxR - r.r) * Math.min(1, dt * 9);
      if (r.life <= 0) rings.splice(k, 1);
    }
    for (k = ghosts.length - 1; k >= 0; k--) {
      ghosts[k].life -= dt;
      if (ghosts[k].life <= 0) ghosts.splice(k, 1);
    }
  };

  AA.drawFx = function (ctx, cam, vw, vh) {
    var k, p;
    for (k = ghosts.length - 1; k >= 0; k--) {
      var g = ghosts[k];
      ctx.globalAlpha = Math.max(0, g.life / 0.34) * 0.4;
      ctx.fillStyle = '#9fe3ff';
      ctx.beginPath(); ctx.ellipse(g.x, g.y - 16, 19, 34, 0, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (k = 0; k < rings.length; k++) {
      var r = rings[k];
      ctx.globalAlpha = Math.max(0, r.life / 0.5) * 0.85;
      ctx.strokeStyle = r.color; ctx.lineWidth = r.width * (r.life / 0.5) + 2;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (k = 0; k < PMAX; k++) {
      p = particles[k];
      if (!p.alive) continue;
      if (p.x < cam.x - 40 || p.y < cam.y - 40 || p.x > cam.x + vw + 40 || p.y > cam.y + vh + 40) continue;
      ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = '900 17px "Segoe UI",sans-serif'; ctx.textAlign = 'center';
    for (k = 0; k < TMAX; k++) {
      var t = texts[k];
      if (!t.alive) continue;
      ctx.globalAlpha = Math.min(1, t.life * 1.8);
      ctx.strokeStyle = 'rgba(10,22,28,.85)'; ctx.lineWidth = 4;
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  };
  AA.fxCounts = function () {
    var alive = 0, k;
    for (k = 0; k < PMAX; k++) if (particles[k].alive) alive++;
    return { particles: alive, particleCap: PMAX, rings: rings.length, texts: texts.filter(function (t) { return t.alive; }).length };
  };

  /* ---------- skill casting (damage routed through main) ---------- */
  AA.castSkill = function (state, idx) {
    var sk = AA.SKILLS[idx], p = state.player;
    if (!sk || state.mode !== 'play' || state.dialogue) return false;
    if (state.level < sk.unlock) { AA.toast(state, sk.name + ' unlocks at Lv ' + sk.unlock); return false; }
    if (state.skillCd[idx] > 0) return false;
    state.skillCd[idx] = sk.cd;
    var i2, e, dx, dy, d;
    if (sk.id === 'cyclone') {
      AA.Audio.swing(); AA.fxRing(p.x, p.y, 168, '#ffd98a', 16);
      AA.fxBurst(p.x, p.y, 26, ['#ffd98a', '#ffd23e', '#fff3c4'], 300, 4.5);
      state.enemies.forEach(function (en) {
        if (en.dead) return;
        dx = en.x - p.x; dy = en.y - p.y; d = Math.hypot(dx, dy);
        if (d < 178 + en.r) {
          en.vx += (dx / (d || 1)) * 560; en.vy += (dy / (d || 1)) * 560;
          AA.damageEnemy(state, en, 34 + state.level * 5, 'cyclone');
        }
      });
    } else if (sk.id === 'dash') {
      var ang = state.inputAngle !== null ? state.inputAngle : p.angle;
      p.dashT = 0.22; p.iframes = Math.max(p.iframes, 0.42);
      p.vx = Math.cos(ang) * 1050; p.vy = Math.sin(ang) * 1050;
      p.angle = ang; p.face = Math.cos(ang) >= 0 ? 1 : -1;
      AA.Audio.swing();
      AA.fxBurst(p.x, p.y, 14, '#9fe3ff', 170, 4);
    } else if (sk.id === 'shock') {
      AA.Audio.quest();
      AA.fxRing(p.x, p.y, 258, '#ff5fa2', 18);
      AA.fxRing(p.x, p.y, 196, '#ffd23e', 13);
      AA.fxRing(p.x, p.y, 138, '#5dc6f6', 10);
      AA.fxBurst(p.x, p.y, 40, ['#ff5fa2', '#ffd23e', '#5dc6f6', '#7fc46b', '#c65df6'], 360, 5);
      state.shake = Math.max(state.shake, 0.22);
      p.hp = Math.min(p.maxHp, p.hp + 10);
      AA.fxText(state, p.x, p.y - 62, '+10 HP', '#9fe8a8');
      for (i2 = 0; i2 < state.enemies.length; i2++) {
        e = state.enemies[i2];
        if (e.dead) continue;
        dx = e.x - p.x; dy = e.y - p.y; d = Math.hypot(dx, dy);
        if (d < 262 + e.r) {
          e.slow = 2.6;
          AA.fxText(state, e.x, e.y - e.r - 44, 'lagging…', '#9fe3ff');
          AA.damageEnemy(state, e, 26 + state.level * 5, 'shock');
        }
      }
    }
    return true;
  };
})();
