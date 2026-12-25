/* Atelier Continent — combat.js
   Enemies are fictional sigil-badge monsters: original procedurally drawn
   geometric emblems (node triad, ember crystal, twin moons, crescent eye,
   square spiral, chevrons) with name labels. No image files, no real-world
   brands or marks. Different districts spawn different sigils. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.SIGILS = {
    nodulix:     { name: 'Nodulix',      glyph: 'triad',    c1: '#7c3aed', c2: '#4c1d95', hp: 46,  speed: 92,  dmg: 8,  r: 27, xp: 16, drop: 'marble' },
    emberbyte:      { name: "Emberbyte",        glyph: 'ember',    c1: '#e11d48', c2: '#881337', hp: 58,  speed: 104, dmg: 10, r: 28, xp: 20, drop: 'oak' },
    duolume:   { name: 'Duolume',      glyph: 'orbit',    c1: '#0891b2', c2: '#164e63', hp: 50,  speed: 118, dmg: 9,  r: 26, xp: 20, drop: 'neon' },
    abyssalune:  { name: 'Abyssalune',     glyph: 'crescent', c1: '#312e81', c2: '#1e1b4b', hp: 96,  speed: 74,  dmg: 14, r: 34, xp: 30, drop: 'brass' },
    loopbyte:    { name: 'Loopbyte',  glyph: 'spiral',   c1: '#db2777', c2: '#831843', hp: 54,  speed: 112, dmg: 10, r: 27, xp: 22, drop: 'velvet' },
    vantix:       { name: 'Vantix',       glyph: 'chevron',  c1: '#65a30d', c2: '#365314', hp: 66,  speed: 126, dmg: 12, r: 27, xp: 26, drop: 'fern' },
    omnimind: { name: 'OMNIMIND-9',         glyph: 'omni',     c1: '#b45309', c2: '#451a03', hp: 620, speed: 82,  dmg: 20, r: 56, xp: 220, drop: 'velvet' },
    mainframe:  { name: 'THE MAINFRAME', glyph: 'core',     c1: '#4a1030', c2: '#ff4d6d', hp: 1500, speed: 64, dmg: 24, r: 64, xp: 600, drop: 'brass' }
  };

  /* Overworld spawn table: sigil by district, so each region has its own. */
  AA.SPAWNS = [
    ['nodulix', 1180, 700], ['nodulix', 640, 1020], ['loopbyte', 1080, 430], ['loopbyte', 520, 760],
    ['emberbyte', 3300, 620], ['emberbyte', 3820, 880], ['abyssalune', 3420, 1120],
    ['duolume', 620, 2280], ['duolume', 1080, 2620], ['loopbyte', 820, 2780],
    ['vantix', 3380, 2320], ['vantix', 3860, 2620], ['emberbyte', 3600, 2820],
    ['nodulix', 1960, 1240], ['duolume', 2480, 1960], ['vantix', 2200, 2620],
    ['abyssalune', 2760, 1180], ['loopbyte', 1620, 1960], ['emberbyte', 2620, 900],
    ['nodulix', 1500, 1500], ['vantix', 2960, 1960], ['abyssalune', 2200, 520],
    /* ---- v5 new lands: sigil per region ---- */
    ['loopbyte', 6050, 820], ['duolume', 6750, 900], ['loopbyte', 6400, 1450],
    ['duolume', 5900, 1250], ['nodulix', 7050, 700], ['loopbyte', 6650, 480],
    ['vantix', 7450, 2150], ['abyssalune', 7650, 2750], ['vantix', 7300, 3050],
    ['emberbyte', 8550, 2050], ['vantix', 8450, 2950], ['abyssalune', 7150, 2450],
    ['abyssalune', 7450, 5150], ['nodulix', 7950, 5300], ['abyssalune', 7250, 5750],
    ['loopbyte', 7900, 5850], ['vantix', 7050, 5450], ['nodulix', 7600, 4750],
    ['vantix', 3050, 4650], ['emberbyte', 3750, 4900], ['duolume', 3400, 5550],
    ['vantix', 2850, 5350], ['emberbyte', 4050, 5350],
    ['emberbyte', 1250, 5250], ['duolume', 1850, 5450], ['nodulix', 1500, 6000],
    ['emberbyte', 950, 5750], ['duolume', 2100, 5900],
    ['nodulix', 5450, 4150], ['loopbyte', 6000, 4300], ['emberbyte', 5700, 4850],
    ['nodulix', 5150, 4650], ['loopbyte', 6250, 4750],
    ['duolume', 5200, 1400], ['vantix', 6300, 3000], ['nodulix', 4800, 3300],
    ['abyssalune', 6700, 3900], ['loopbyte', 4500, 5400], ['duolume', 5600, 5900],
    ['emberbyte', 2600, 3750], ['vantix', 1300, 4200], ['nodulix', 700, 3600],
    ['abyssalune', 7750, 3900], ['loopbyte', 6900, 2050], ['duolume', 5850, 2650],
    ['emberbyte', 4150, 4300], ['vantix', 6500, 5200], ['nodulix', 3300, 6100]
  ];

  AA.makeEnemy = function (sigil, x, y, bossHp) {
    var b = AA.SIGILS[sigil];
    return {
      sigil: sigil, x: x, y: y, homeX: x, homeY: y, vx: 0, vy: 0,
      hp: bossHp || b.hp, maxHp: bossHp || b.hp, r: b.r * (bossHp ? 1.35 : 1),
      speed: b.speed, dmg: b.dmg, xp: b.xp, drop: b.drop,
      boss: !!bossHp, dead: false, slow: 0, flash: 0, touchCd: 0,
      phase: Math.random() * Math.PI * 2, wanderT: Math.random() * 3, wx: x, wy: y
    };
  };

  AA.updateEnemy = function (e, dt, state, walkable) {
    if (e.dead) return;
    if (e.sigil === 'mainframe' && AA.Story) { AA.Story.bossUpdate(e, dt, state, walkable); return; }
    e.flash = Math.max(0, e.flash - dt * 6);
    e.touchCd = Math.max(0, e.touchCd - dt);
    e.slow = Math.max(0, e.slow - dt);
    var p = state.player;
    var dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
    var aggro = e.boss ? 560 : 400;
    var tx, ty, sp = e.speed * (e.slow > 0 ? 0.42 : 1);
    if (dist < aggro && dist > e.r + 20) { tx = dx / dist; ty = dy / dist; }
    else if (dist <= e.r + 20) { tx = 0; ty = 0; }
    else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = 2 + Math.random() * 3;
        e.wx = e.homeX + (Math.random() - 0.5) * 300;
        e.wy = e.homeY + (Math.random() - 0.5) * 300;
      }
      var wx = e.wx - e.x, wy = e.wy - e.y, wd = Math.hypot(wx, wy) || 1;
      tx = wx / wd * 0.45; ty = wy / wd * 0.45;
    }
    /* knockback decay + steering, axis separated so walls slide nicely */
    e.vx *= Math.pow(0.0018, dt); e.vy *= Math.pow(0.0018, dt);
    var mx = (tx * sp + e.vx) * dt, my = (ty * sp + e.vy) * dt;
    if (walkable(e.x + mx, e.y, e.r * 0.72)) e.x += mx;
    if (walkable(e.x, e.y + my, e.r * 0.72)) e.y += my;

    if (dist < e.r + 26 && e.touchCd <= 0 && state.player.iframes <= 0 && !state.dialogue) {
      e.touchCd = 0.85;
      AA.hurtPlayer(state, e.dmg, e.x, e.y);
    }
  };

  /* ---------- original sigil glyph drawing (all procedural) ---------- */
  function glyph(ctx, kind, r, c1, c2, t) {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (kind === 'triad') {            /* three nodes linked in a triangle */
      var pts = [];
      for (var i = 0; i < 3; i++) {
        var a = -Math.PI / 2 + i * Math.PI * 2 / 3 + Math.sin(t * 1.4) * 0.12;
        pts.push([Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58]);
      }
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath(); ctx.stroke();
      for (var n = 0; n < 3; n++) {
        ctx.fillStyle = n === 0 ? '#fde68a' : '#ffffff';
        ctx.beginPath(); ctx.arc(pts[n][0], pts[n][1], r * 0.24, 0, 7); ctx.fill();
        ctx.fillStyle = c2;
        ctx.beginPath(); ctx.arc(pts[n][0], pts[n][1], r * 0.11, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#ffffff';       /* centre diamond */
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.2); ctx.lineTo(r * 0.16, 0); ctx.lineTo(0, r * 0.2); ctx.lineTo(-r * 0.16, 0);
      ctx.closePath(); ctx.fill();
    } else if (kind === 'ember') {     /* jagged ember crystal */
      var fl = 1 + Math.sin(t * 6) * 0.06;
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95 * fl); ctx.lineTo(r * 0.34, -r * 0.3); ctx.lineTo(r * 0.72, -r * 0.42);
      ctx.lineTo(r * 0.44, r * 0.08); ctx.lineTo(r * 0.6, r * 0.62); ctx.lineTo(r * 0.14, r * 0.42);
      ctx.lineTo(0, r * 0.88); ctx.lineTo(-r * 0.2, r * 0.4); ctx.lineTo(-r * 0.62, r * 0.58);
      ctx.lineTo(-r * 0.4, r * 0.02); ctx.lineTo(-r * 0.74, -r * 0.34); ctx.lineTo(-r * 0.3, -r * 0.28);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55 * fl); ctx.lineTo(r * 0.24, -r * 0.05); ctx.lineTo(r * 0.1, r * 0.45);
      ctx.lineTo(-r * 0.14, r * 0.4); ctx.lineTo(-r * 0.26, -r * 0.08);
      ctx.closePath(); ctx.fill();
    } else if (kind === 'orbit') {     /* twin moons on an orbit ring */
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = r * 0.11;
      ctx.save(); ctx.rotate(-0.42);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.88, r * 0.4, 0, 0, 7); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, 7); ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.08, r * 0.09, 0, 7); ctx.arc(r * 0.14, r * 0.12, r * 0.07, 0, 7); ctx.fill();
      var oa = t * 1.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(Math.cos(oa) * r * 0.82, Math.sin(oa) * r * 0.36 - Math.cos(oa) * r * 0.3, r * 0.17, 0, 7); ctx.fill();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath(); ctx.arc(Math.cos(oa + Math.PI) * r * 0.82, Math.sin(oa + Math.PI) * r * 0.36 - Math.cos(oa + Math.PI) * r * 0.3, r * 0.13, 0, 7); ctx.fill();
    } else if (kind === 'crescent') {  /* crescent moon with a watching eye */
      ctx.fillStyle = '#e0e7ff';
      ctx.beginPath(); ctx.arc(-r * 0.12, 0, r * 0.78, Math.PI * 0.32, Math.PI * 1.68); ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(r * 0.28, -r * 0.06, r * 0.66, 0, 7); ctx.fill();
      ctx.fillStyle = '#fde68a';       /* eye in the crescent's hollow */
      ctx.beginPath(); ctx.ellipse(r * 0.3, 0, r * 0.3, r * 0.18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath(); ctx.arc(r * 0.3, 0, r * 0.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-r * 0.52, -r * 0.62, r * 0.07, 0, 7); ctx.arc(-r * 0.66, r * 0.5, r * 0.06, 0, 7); ctx.fill();
    } else if (kind === 'spiral') {    /* square circuit spiral */
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.17;
      ctx.beginPath();
      var u = r * 0.24, x = -u * 3, y = u * 3;
      ctx.moveTo(x, y);
      var steps = [[6,0],[0,-6],[-5,0],[0,5],[4,0],[0,-4],[-3,0],[0,3],[2,0],[0,-2],[-1,0]];
      for (var si = 0; si < steps.length; si++) { x += steps[si][0] * u; y += steps[si][1] * u; ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(-u * 3, u * 3, r * 0.14, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r * 0.11, y - r * 0.11, r * 0.22, r * 0.22);
    } else if (kind === 'chevron') {   /* triple stacked chevrons */
      var cols = ['#ecfccb', '#bef264', '#84cc16'];
      for (var cv = 0; cv < 3; cv++) {
        var cy = -r * 0.52 + cv * r * 0.52 + Math.sin(t * 3 + cv) * r * 0.03;
        ctx.strokeStyle = cols[cv]; ctx.lineWidth = r * 0.24;
        ctx.beginPath();
        ctx.moveTo(-r * 0.66, cy + r * 0.3); ctx.lineTo(0, cy - r * 0.28); ctx.lineTo(r * 0.66, cy + r * 0.3);
        ctx.stroke();
      }
    } else if (kind === 'omni') {      /* concentric hexagons around a core */
      for (var hx = 0; hx < 3; hx++) {
        var hr = r * (0.9 - hx * 0.26);
        ctx.strokeStyle = hx === 1 ? '#fde68a' : 'rgba(255,255,255,.92)';
        ctx.lineWidth = r * 0.12;
        ctx.beginPath();
        for (var hp = 0; hp < 6; hp++) {
          var ha = hp * Math.PI / 3 + t * (hx % 2 ? -0.35 : 0.35);
          var hxp = Math.cos(ha) * hr, hyp = Math.sin(ha) * hr;
          if (hp === 0) ctx.moveTo(hxp, hyp); else ctx.lineTo(hxp, hyp);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, 7); ctx.fill();
    } else {                            /* core: mastermind eye + circuit ring */
      ctx.strokeStyle = 'rgba(255,143,165,.95)'; ctx.lineWidth = r * 0.10;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.82, t * 0.8, t * 0.8 + 4.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, -t * 1.2, -t * 1.2 + 3.6); ctx.stroke();
      for (var ci = 0; ci < 8; ci++) {
        var ca = ci * Math.PI / 4 + t * 0.4;
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.arc(Math.cos(ca) * r * 0.82, Math.sin(ca) * r * 0.82, r * 0.09, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,217,138,.75)'; ctx.lineWidth = r * 0.05;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ca) * r * 0.82, Math.sin(ca) * r * 0.82);
        ctx.lineTo(Math.cos(ca) * r * 0.44, Math.sin(ca) * r * 0.44);
        ctx.stroke();
      }
      var eg = ctx.createRadialGradient(0, 0, r * 0.05, 0, 0, r * 0.46);
      eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.45, '#ff8fa5'); eg.addColorStop(1, '#c9184a');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.44, 0, 7); ctx.fill();
      ctx.fillStyle = '#30060f';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.19, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-r * 0.13, -r * 0.15, r * 0.07, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  AA.drawGlyph = glyph;

  AA.drawEnemy = function (ctx, e, t) {
    var b = AA.SIGILS[e.sigil];
    var bob = Math.sin(t * 3.2 + e.phase) * 4;
    var y = e.y + bob;
    /* ground shadow + aura */
    ctx.fillStyle = 'rgba(20,30,26,.30)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.92, e.r * 0.86, e.r * 0.30, 0, 0, 7); ctx.fill();
    var aura = ctx.createRadialGradient(e.x, y, e.r * 0.3, e.x, y, e.r * 1.75);
    aura.addColorStop(0, 'rgba(255,255,255,.20)'); aura.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(e.x, y, e.r * 1.75, 0, 7); ctx.fill();
    /* badge body: rounded-square app icon with gradient + gloss */
    var r = e.r, x0 = e.x - r, y0 = y - r;
    /* v7 pixel badge: extruded side face + stepped corners + feet */
    ctx.fillStyle = 'rgba(10,8,30,.55)';
    ctx.fillRect(x0 + 10, y0 + 12, r * 2, r * 2);            /* depth face */
    var g = ctx.createLinearGradient(x0, y0, x0 + r * 2, y0 + r * 2);
    g.addColorStop(0, b.c1); g.addColorStop(1, b.c2);
    ctx.fillStyle = e.flash > 0.4 ? '#ffffff' : g;
    var cut = r * 0.34;                                       /* pixel corner cut */
    ctx.beginPath();
    ctx.moveTo(x0 + cut, y0); ctx.lineTo(x0 + r * 2 - cut, y0);
    ctx.lineTo(x0 + r * 2, y0 + cut); ctx.lineTo(x0 + r * 2, y0 + r * 2 - cut);
    ctx.lineTo(x0 + r * 2 - cut, y0 + r * 2); ctx.lineTo(x0 + cut, y0 + r * 2);
    ctx.lineTo(x0, y0 + r * 2 - cut); ctx.lineTo(x0, y0 + cut);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = e.boss ? 4 : 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.30)';                  /* pixel gloss */
    ctx.fillRect(x0 + r * 0.22, y0 + r * 0.16, r * 0.8, r * 0.22);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(x0 + r * 0.2, y0 + r * 1.62, r * 1.6, r * 0.2);
    /* stubby pixel feet + arms (walk bob) */
    var ft = Math.sin(t * 9 + e.phase) * r * 0.16;
    ctx.fillStyle = '#1c1428';
    ctx.fillRect(e.x - r * 0.62 + ft, y + r * 0.94, r * 0.42, r * 0.24);
    ctx.fillRect(e.x + r * 0.2 - ft, y + r * 0.94, r * 0.42, r * 0.24);
    ctx.fillStyle = b.c2;
    ctx.fillRect(x0 - r * 0.24, y - r * 0.1 + ft, r * 0.26, r * 0.62);
    ctx.fillRect(x0 + r * 1.98, y - r * 0.1 - ft, r * 0.26, r * 0.62);
    if (e.boss) { /* orbiting shards for the boss */
      for (var i = 0; i < 5; i++) {
        var a = t * 1.6 + i * Math.PI * 2 / 5;
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * r * 1.42, y + Math.sin(a) * r * 0.62, 6, 0, 7); ctx.fill();
      }
    }
    if (e.shielded || e.shieldHp > 0) { /* mainframe shield bubble */
      ctx.strokeStyle = 'rgba(127,212,232,' + (0.55 + Math.sin(t * 6) * 0.3) + ')';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(e.x, y, r * 1.34, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, y, r * 1.34, t * 2, t * 2 + 1.8); ctx.stroke();
    }
    ctx.save(); ctx.translate(e.x, y);
    glyph(ctx, b.glyph, r * 0.78, b.c1, b.c2, t + e.phase);
    ctx.restore();
    /* angry eyes under the glyph */
    ctx.fillStyle = 'rgba(16,24,30,.88)';
    ctx.beginPath(); ctx.arc(e.x - r * 0.34, y + r * 0.58, r * 0.10, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + r * 0.34, y + r * 0.58, r * 0.10, 0, 7); ctx.fill();
    /* name label pill */
    ctx.font = '700 ' + (e.boss ? 17 : 13) + 'px monospace';
    var label = b.name, tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(8,10,30,.88)';
    ctx.fillRect(e.x - tw / 2 - 8, y - r - 32, tw + 16, 21);
    ctx.strokeStyle = b.c1; ctx.lineWidth = 2;
    ctx.strokeRect(e.x - tw / 2 - 8, y - r - 32, tw + 16, 21);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, e.x, y - r - 19);
    if (e.sigil === 'mainframe' && e.ai) {
      for (var pi = 0; pi < 3; pi++) {
        ctx.fillStyle = pi < e.ai.phase ? '#ff4d6d' : 'rgba(255,255,255,.35)';
        ctx.beginPath(); ctx.arc(e.x - 22 + pi * 22, y - r - 44, 7, 0, 7); ctx.fill();
      }
    }
    if (e.hp < e.maxHp && !e.boss) {
      ctx.fillStyle = 'rgba(10,22,28,.65)'; ctx.fillRect(e.x - r, y + r + 8, r * 2, 6);
      ctx.fillStyle = '#ff7a6b'; ctx.fillRect(e.x - r, y + r + 8, r * 2 * Math.max(0, e.hp / e.maxHp), 6);
    }
  };
})();
