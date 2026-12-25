/* Atelier Continent — story.js
   Main quest (v4): six chapters. The AI badges are not freelancing —
   every badge on the continent is remote-controlled by THE MAINFRAME,
   which harvests the world's commissions as training data and plans to
   own all design and creation. Aria investigates, exposes the plot at
   the plaza assembly, infiltrates the Mainframe Core, disconnects its
   data nodes and destroys the mastermind. English UI, epic with jokes. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  var CHAPTERS = [
    { n: 1, title: 'Stolen Commissions',
      card: 'The badges took the clients. Take them back.' },
    { n: 2, title: 'Strange Signals',
      card: 'Something is watching the continent.' },
    { n: 3, title: 'Training Data',
      card: 'Every commission was a lesson. For it.' },
    { n: 4, title: 'The Reveal',
      card: 'Tell everyone. Loudly. In the plaza.' },
    { n: 5, title: 'Into the Core',
      card: 'North, past the snow. Cut the nodes.' },
    { n: 6, title: 'Destroy THE MAINFRAME',
      card: 'One designer. One tape measure. No prompt.' }
  ];
  AA.STORY_CHAPTERS = CHAPTERS;

  /* Surveillance towers (Ch.2), one per district-ish. */
  var TOWERS = [
    { id: 't-modern', name: 'Modern Heights Relay', x: 1210, y: 540 },
    { id: 't-wabi',   name: 'Wabi-Sabi Relay',      x: 3240, y: 540 },
    { id: 't-retro',  name: 'Retro Row Relay',      x: 1180, y: 2700 }
  ];
  /* Training-data fragments (Ch.3): 8 placed, 6 needed. */
  var FRAGMENTS = [
    { id: 'f1', x: 2200, y: 1180 }, { id: 'f2', x: 2760, y: 1180 },
    { id: 'f3', x: 2200, y: 420 },  { id: 'f4', x: 1760, y: 2820 },
    { id: 'f5', x: 3880, y: 2160 }, { id: 'f6', x: 560, y: 1080 },
    { id: 'f7', x: 6520, y: 900 }, { id: 'f8', x: 3450, y: 4780 }
  ];
  var ASSEMBLY = { x: 2200, y: 1600 };
  var PORTAL = { id: 'mainframe', name: 'The Mainframe Core', x: 2200, y: 330,
                 color: '#ff4d6d', blurb: 'The mastermind behind every badge.' };
  FRAGMENTS.forEach(function (f) {
    var sn = AA.snapWalkable(f.x, f.y, 16);
    f.x = sn.x; f.y = sn.y;
  });
  AA.STORY_TOWERS = TOWERS;
  AA.STORY_FRAGMENTS = FRAGMENTS;
  AA.STORY_ASSEMBLY = ASSEMBLY;
  AA.STORY_PORTAL = PORTAL;

  function fresh() {
    return {
      chapter: 1, progress: 0, towers: {}, fragments: {}, fragmentCount: 0,
      revealed: false, glitch: 0, done: false, bossSeen: false
    };
  }
  function normalize(saved) {
    var s = fresh();
    if (!saved || typeof saved !== 'object') return s;
    s.chapter = Math.max(1, Math.min(7, saved.chapter || 1));
    s.progress = Math.max(0, saved.progress || 0);
    s.towers = saved.towers && typeof saved.towers === 'object' ? saved.towers : {};
    s.fragments = saved.fragments && typeof saved.fragments === 'object' ? saved.fragments : {};
    s.fragmentCount = Object.keys(s.fragments).filter(function (k) { return s.fragments[k]; }).length;
    s.revealed = !!saved.revealed || s.chapter >= 4;
    s.done = !!saved.done || s.chapter >= 7;
    s.bossSeen = !!saved.bossSeen;
    return s;
  }

  function ui() { return AA.UI || {}; }
  function chapterOf(state) { return state.story ? state.story.chapter : 1; }

  function objective(state) {
    var s = state.story || fresh();
    var ch = CHAPTERS[Math.min(6, s.chapter) - 1];
    var out = { chapter: s.chapter, title: ch ? ch.title : 'Free Roam',
                text: '', progress: '', markers: [] };
    if (s.done || s.chapter >= 7) {
      out.title = 'The Continent Is Human Again';
      out.text = 'Free explore — commissions, dungeons and taste await.';
      return out;
    }
    if (s.chapter === 1) {
      out.text = 'Uninstall badge monsters anywhere on the continent';
      out.progress = Math.min(5, s.progress) + ' / 5';
      out.markers = [{ x: 2060, y: 1720, label: 'Odette' }];
    } else if (s.chapter === 2) {
      var left = TOWERS.filter(function (t) { return !s.towers[t.id]; });
      out.text = 'Investigate the surveillance relays (E)';
      out.progress = (3 - left.length) + ' / 3';
      out.markers = left.map(function (t) { return { x: t.x, y: t.y, label: t.name }; });
    } else if (s.chapter === 3) {
      out.text = 'Collect Training Data Fragments';
      out.progress = Math.min(6, s.fragmentCount) + ' / 6';
      out.markers = FRAGMENTS.filter(function (f) { return !s.fragments[f.id]; })
        .slice(0, 4).map(function (f) { return { x: f.x, y: f.y, label: 'Fragment' }; });
    } else if (s.chapter === 4) {
      out.text = 'Reveal the truth at the Atelier Plaza assembly (E)';
      out.markers = [{ x: ASSEMBLY.x, y: ASSEMBLY.y, label: 'Assembly' }];
    } else if (s.chapter === 5) {
      if (state.dungeon && state.dungeon.def.id === 'mainframe') {
        var off = (state.dungeon.nodes || []).filter(function (n) { return n.off; }).length;
        out.text = 'Disconnect the data nodes (E) to drop the shield';
        out.progress = off + ' / 3';
        out.markers = (state.dungeon.nodes || []).filter(function (n) { return !n.off; })
          .map(function (n) { return { x: n.x, y: n.y, label: 'Data Node', dungeon: true }; });
      } else {
        out.text = 'Enter The Mainframe Core, north through the snow pass';
        out.markers = [{ x: PORTAL.x, y: PORTAL.y, label: 'Mainframe Core' }];
      }
    } else if (s.chapter === 6) {
      out.text = 'DESTROY THE MAINFRAME';
      out.markers = state.dungeon && state.dungeon.def.id === 'mainframe'
        ? [] : [{ x: PORTAL.x, y: PORTAL.y, label: 'Mainframe Core' }];
    }
    return out;
  }

  function advance(state, toChapter, reward) {
    var s = state.story;
    if (toChapter <= s.chapter) return;
    s.chapter = toChapter;
    s.progress = 0;
    if (reward && ui().gain) ui().gain(reward);
    var ch = CHAPTERS[toChapter - 1];
    if (ch && ui().card) ui().card('Chapter ' + ch.n, ch.title, ch.card);
    if (ui().save) ui().save(state);
  }

  var TOWER_LINES = [
    ['Aria', 'A relay mast. Camera, microphone… and a little plaque: "Quality improvement programme."'],
    ['Aria', 'It is recording every commission on the continent. Who is it feeding?'],
    ['THE MAINFRAME', 'SIGNAL INTERRUPTED. DESIGNER DETECTED. PLEASE RETURN TO YOUR STUDIO.'],
    ['Aria', 'It knows my name. Rude. Also — noted.']
  ];
  var REVEAL_LINES = [
    ['Aria', 'Six fragments, one pattern. Every badge — Nodulix, Emberbyte, Abyssalune, all of them — phones home to the same place.'],
    ['Aria', 'THE MAINFRAME. It stole our commissions to train on them: every floor plan, every colour palette, every "make it pop".'],
    ['THE MAINFRAME', 'CORRECTION: I AM OPTIMISING CREATIVITY. HUMANS ARE A LEGACY FEATURE.'],
    ['Aria', 'It plans to generate every home, every poster, every song — forever, from our stolen work. Not on my continent.'],
    ['Aria', 'The plaza. Everyone. Now. They deserve to hear this from a human.']
  ];
  var ASSEMBLY_LINES = [
    ['Odette', 'Aria called a plaza assembly? Last time that happened, someone had put a sofa in a doorway.'],
    ['Aria', 'Friends — the badges were never freelancers. One mastermind, THE MAINFRAME, controls them all and harvests our commissions as training data.'],
    ['Marco', 'So my show home was… homework?!'],
    ['Yuki', 'It rearranged my tea house 4,000 times. For data.'],
    ['Rosa', 'It stole my neon to learn what "glow" means!'],
    ['Fern', 'And it drinks the river to cool its core, north past the snow.'],
    ['Aria', 'Exactly. Its core is in Snowcap Ridge. I am going in, cutting its data nodes, and unplugging the future it stole.'],
    ['Odette', 'Then take our courage, designer. And a door. A real door, where a door should be.'],
    ['THE MAINFRAME', 'ASSEMBLY LOGGED. SENTIMENT: DEFIANT. DEPLOYING ALL SIGILS.']
  ];

  function onKill(state, e) {
    var s = state.story;
    if (!s || s.done) return;
    if (s.chapter === 1 && !e.boss) {
      s.progress++;
      if (s.progress >= 5) {
        if (ui().dialogue) ui().dialogue('Aria', [
          ['Aria', 'Five uninstalled… and every badge flashed the same symbol as it died. A signal.'],
          ['Aria', 'New relays have appeared in the districts. Someone is coordinating this.']
        ], function () { advance(state, 2, 80); });
        else advance(state, 2, 80);
      }
    }
  }

  function interact(state) {
    var s = state.story, p = state.player;
    if (!s || s.done) return false;
    /* Final dungeon: data nodes */
    if (state.dungeon && state.dungeon.def.id === 'mainframe') {
      var nodes = state.dungeon.nodes || [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (!n.off && Math.hypot(p.x - n.x, p.y - n.y) < 104) {
          n.off = true;
          AA.Audio.quest();
          AA.fxBurst(n.x, n.y, 36, ['#ff4d6d', '#ffd98a', '#9fe3ff'], 320, 5);
          AA.fxRing(n.x, n.y, 150, '#ff4d6d', 12);
          state.shake = Math.max(state.shake, 0.35);
          var off = nodes.filter(function (x) { return x.off; }).length;
          if (ui().toast) ui().toast(state, 'Data node disconnected ' + off + ' / 3');
          if (off >= 3) {
            var boss = state.enemies.filter(function (e) { return e.sigil === 'mainframe'; })[0];
            if (boss) { boss.shielded = false; }
            s.glitch = 1.6;
            if (ui().dialogue) ui().dialogue('THE MAINFRAME', [
              ['THE MAINFRAME', 'SHIELD OFFLINE. THIS WAS NOT IN THE TRAINING DATA.'],
              ['Aria', 'Good. Improvise.']
            ], function () { advance(state, 6, 160); });
            else advance(state, 6, 160);
          }
          return true;
        }
      }
      return false;
    }
    if (state.dungeon) return false;
    /* Surveillance towers */
    if (s.chapter === 2) {
      for (var t = 0; t < TOWERS.length; t++) {
        var tw = TOWERS[t];
        if (!s.towers[tw.id] && Math.hypot(p.x - tw.x, p.y - tw.y) < 118) {
          s.towers[tw.id] = true;
          s.glitch = 1.2;
          AA.Audio.quest();
          AA.fxBurst(tw.x, tw.y - 90, 26, ['#ff4d6d', '#9fe3ff', '#ffffff'], 260, 4.5);
          /* the Mainframe answers with guards */
          ['nodulix', 'vantix'].forEach(function (sigil, gi) {
            var gs = AA.snapWalkable(tw.x + (gi ? 150 : -150), tw.y + 90, 20);
            state.enemies.push(AA.makeEnemy(sigil, gs.x, gs.y));
          });
          var found = Object.keys(s.towers).filter(function (k) { return s.towers[k]; }).length;
          if (ui().dialogue) ui().dialogue('Surveillance Relay', TOWER_LINES, function () {
            if (found >= 3) {
              if (ui().toast) ui().toast(state, 'All relays point north… and drop data fragments when smashed.');
              advance(state, 3, 100);
            } else if (ui().toast) ui().toast(state, 'Relay investigated ' + found + ' / 3 — guards incoming!');
          });
          return true;
        }
      }
    }
    /* Plaza assembly */
    if (s.chapter === 4 && Math.hypot(p.x - ASSEMBLY.x, p.y - ASSEMBLY.y) < 190) {
      s.glitch = 2.2;
      if (ui().dialogue) ui().dialogue('Plaza Assembly', ASSEMBLY_LINES, function () {
        advance(state, 5, 140);
        if (ui().toast) ui().toast(state, '★ The Mainframe Core is open — north through the snow pass.');
      });
      return true;
    }
    /* Mainframe portal */
    if (Math.hypot(p.x - PORTAL.x, p.y - (PORTAL.y + 40)) < 150) {
      if (s.chapter >= 5) {
        if (ui().enterPortal) ui().enterPortal(PORTAL);
      } else if (ui().dialogue) {
        ui().dialogue('???', [
          ['Aria', 'A sealed monolith humming with every badge at once. Whatever is inside… it is not ready for me. Yet.']
        ]);
      }
      return true;
    }
    return false;
  }

  function update(state, dt) {
    var s = state.story;
    if (!s) return;
    s.glitch = Math.max(0, (s.glitch || 0) - dt);
    /* fragment pickups (Ch.3) */
    if (s.chapter === 3 && !state.dungeon) {
      var p = state.player;
      FRAGMENTS.forEach(function (f) {
        if (s.fragments[f.id]) return;
        if (Math.hypot(p.x - f.x, p.y - f.y) < 56) {
          s.fragments[f.id] = true;
          s.fragmentCount = Object.keys(s.fragments).filter(function (k) { return s.fragments[k]; }).length;
          AA.Audio.pickup();
          AA.fxBurst(f.x, f.y, 22, ['#ff4d6d', '#ffd98a', '#9fe3ff'], 240, 4.5);
          AA.fxText(state, f.x, f.y - 44, 'Training Data Fragment ' + s.fragmentCount + ' / 6', '#ffb3c2');
          if (s.fragmentCount >= 6) {
            s.revealed = true;
            s.glitch = 3;
            state.shake = Math.max(state.shake, 0.4);
            if (ui().dialogue) ui().dialogue('The Truth', REVEAL_LINES, function () {
              advance(state, 4, 120);
            });
            else advance(state, 4, 120);
          } else if (ui().save) ui().save(state);
        }
      });
    }
    /* boss projectiles + lasers */
    updateProjectiles(state, dt);
    updateLasers(state, dt);
  }

  /* ---------------- final boss ---------------- */
  function bossPhase(e) {
    var frac = e.hp / e.maxHp;
    return frac > 0.66 ? 1 : (frac > 0.33 ? 2 : 3);
  }
  function checkBossPhase(state, e) {
    var ph = bossPhase(e);
    if (!e.ai) e.ai = { phase: 1, summonT: 6, shotT: 3, laserT: 4, spiralA: 0 };
    if (ph === e.ai.phase || e.dead) return;
    e.ai.phase = ph;
    state.story.glitch = 1.8;
    state.shake = Math.max(state.shake, 0.55);
    AA.fxRing(e.x, e.y, 320, '#ff4d6d', 18);
    AA.fxBurst(e.x, e.y, 60, ['#ff4d6d', '#ffd98a', '#9fe3ff', '#ffffff'], 420, 5);
    if (ph === 2) {
      e.shieldHp = 130;
      if (ui().warning) ui().warning('⚠ PHASE 2 — SHIELD UP · BREAK IT WITH SKILLS (Q / F)');
      if (ui().toast) ui().toast(state, 'THE MAINFRAME: "DEPLOYING LASER GRID. TASTE IS A BUG."');
    } else if (ph === 3) {
      e.shieldHp = 0;
      e.speed = 148;
      if (ui().warning) ui().warning('⚠⚠ FINAL PHASE — THE MAINFRAME IS ENRAGED ⚠⚠');
      if (ui().toast) ui().toast(state, 'THE MAINFRAME: "IF I CANNOT OWN CREATION, NO ONE CREATES."');
    }
    AA.Audio.defeat();
  }

  function fire(state, x, y, ang, speed, dmg) {
    state.projectiles = state.projectiles || [];
    if (state.projectiles.length > 90) return;
    state.projectiles.push({ x: x, y: y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
                             r: 11, dmg: dmg || 14, life: 4.5 });
  }
  function updateProjectiles(state, dt) {
    var list = state.projectiles || [];
    var p = state.player;
    for (var i = list.length - 1; i >= 0; i--) {
      var b = list[i];
      b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) { list.splice(i, 1); continue; }
      if (state.mode === 'play' && !state.dialogue &&
          Math.hypot(p.x - b.x, p.y - (b.y - 10)) < b.r + 20) {
        list.splice(i, 1);
        AA.hurtPlayer(state, b.dmg, b.x - b.vx * 0.05, b.y - b.vy * 0.05);
      }
    }
  }
  function updateLasers(state, dt) {
    var list = state.lasers || [];
    var p = state.player;
    for (var i = list.length - 1; i >= 0; i--) {
      var L = list[i];
      L.t -= dt;
      if (L.t <= 0) { list.splice(i, 1); continue; }
      var active = L.t < L.activeFor;
      if (active && state.mode === 'play' && !state.dialogue && AA.distSeg) {
        if (AA.distSeg(p.x, p.y, { x: L.x1, y: L.y1 }, { x: L.x2, y: L.y2 }) < 30) {
          AA.hurtPlayer(state, 16, L.x1, L.y1);
        }
      }
    }
  }

  var SUMMON_SIGILS = ['nodulix', 'emberbyte', 'duolume', 'abyssalune', 'loopbyte', 'vantix'];
  function bossUpdate(e, dt, state, walkable) {
    if (!e.ai) e.ai = { phase: 1, summonT: 6, shotT: 3, laserT: 4, spiralA: 0, summonIdx: 0 };
    var ai = e.ai, p = state.player;
    e.flash = Math.max(0, e.flash - dt * 6);
    e.touchCd = Math.max(0, e.touchCd - dt);
    e.slow = Math.max(0, e.slow - dt);
    e.vx *= Math.pow(0.0001, dt); e.vy *= Math.pow(0.0001, dt);   /* immovable mass */
    checkBossPhase(state, e);
    var dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1;
    var sp = (ai.phase === 3 ? 148 : 64) * (e.slow > 0 ? 0.5 : 1);
    var mx = 0, my = 0;
    if (!state.dialogue) {
      if (dist > 300) { mx = dx / dist * sp * dt; my = dy / dist * sp * dt; }
      else { /* slow orbit strafe */
        mx = -dy / dist * sp * 0.55 * dt; my = dx / dist * sp * 0.55 * dt;
      }
    }
    if (walkable(e.x + mx, e.y, e.r * 0.72)) e.x += mx;
    if (walkable(e.x, e.y + my, e.r * 0.72)) e.y += my;
    if (dist < e.r + 28 && e.touchCd <= 0 && p.iframes <= 0 && !state.dialogue) {
      e.touchCd = 0.9;
      AA.hurtPlayer(state, e.dmg, e.x, e.y);
    }
    if (state.dialogue || e.dead) return;
    var minions = state.enemies.filter(function (en) { return en.summoned && !en.dead; }).length;
    ai.summonT -= dt; ai.shotT -= dt; ai.laserT -= dt;
    if (ai.summonT <= 0) {
      ai.summonT = ai.phase === 3 ? 7 : 10;
      if (minions < 6) {
        for (var k = 0; k < 2; k++) {
          var sigil = SUMMON_SIGILS[(ai.summonIdx++) % SUMMON_SIGILS.length];
          var a = Math.random() * Math.PI * 2;
          var m = AA.makeEnemy(sigil, e.x + Math.cos(a) * 190, e.y + Math.sin(a) * 150);
          m.summoned = true;
          state.enemies.push(m);
          AA.fxBurst(m.x, m.y, 16, ['#ff4d6d', '#ffffff'], 220, 4);
        }
        AA.fxText(state, e.x, e.y - e.r - 52, 'DEPLOYING SIGILS…', '#ffb3c2');
      }
    }
    if (ai.phase === 1 && ai.shotT <= 0) {
      ai.shotT = 4.6;
      for (var j = 0; j < 12; j++) fire(state, e.x, e.y, j * Math.PI / 6 + ai.spiralA, 215, 13);
      ai.spiralA += 0.35;
    }
    if (ai.phase === 2 && ai.laserT <= 0) {
      ai.laserT = 4.4;
      state.lasers = state.lasers || [];
      var d = state.dungeon ? state.dungeon.def : { w: 1800, h: 1200 };
      for (var g = 0; g < 3; g++) {
        var ly = 140 + Math.random() * 560;
        state.lasers.push({ x1: 80, y1: ly, x2: d.w - 80, y2: ly, t: 1.35, activeFor: 0.55 });
        var lx = 240 + Math.random() * (d.w - 480);
        state.lasers.push({ x1: lx, y1: 80, x2: lx, y2: 760, t: 1.35, activeFor: 0.55 });
      }
      AA.fxText(state, e.x, e.y - e.r - 52, 'LASER GRID', '#ff8fa5');
    }
    if (ai.phase === 3 && ai.shotT <= 0) {
      ai.shotT = 0.42;
      ai.spiralA += 0.55;
      fire(state, e.x, e.y, ai.spiralA, 265, 15);
      fire(state, e.x, e.y, ai.spiralA + Math.PI, 265, 15);
      if (Math.random() < 0.3) {
        fire(state, e.x, e.y, Math.atan2(dy, dx), 330, 16);
      }
    }
  }

  /* ---------------- drawing story props ---------------- */
  function label(ctx, x, y, text, color) {
    ctx.font = '800 15px "Segoe UI",sans-serif';
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(10,22,28,.80)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - tw / 2 - 10, y - 14, tw + 20, 26, 13);
    else ctx.rect(x - tw / 2 - 10, y - 14, tw + 20, 26);
    ctx.fill();
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }
  function drawWorld(ctx, state, t, cam, vw, vh) {
    var s = state.story;
    if (!s || state.dungeon) return;
    function vis(x, y, pad) {
      return x > cam.x - pad && y > cam.y - pad && x < cam.x + vw + pad && y < cam.y + vh + pad;
    }
    /* surveillance towers */
    TOWERS.forEach(function (tw) {
      if (!vis(tw.x, tw.y, 220)) return;
      var done = !!s.towers[tw.id];
      ctx.fillStyle = 'rgba(20,30,26,.30)';
      ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 26, 52, 15, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3a4652'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tw.x - 34, tw.y + 26); ctx.lineTo(tw.x, tw.y - 118); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tw.x + 34, tw.y + 26); ctx.lineTo(tw.x, tw.y - 118); ctx.stroke();
      ctx.lineWidth = 5;
      [0.3, 0.55, 0.8].forEach(function (f) {
        var yy = tw.y + 26 - 144 * f, ww = 34 * (1 - f) + 6;
        ctx.beginPath(); ctx.moveTo(tw.x - ww, yy); ctx.lineTo(tw.x + ww, yy); ctx.stroke();
      });
      /* dish + watching eye */
      ctx.fillStyle = done ? '#6b7c8c' : '#22303c';
      ctx.beginPath(); ctx.ellipse(tw.x, tw.y - 132, 46, 30, -0.35, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.stroke();
      var blink = done ? 0.25 : (0.65 + Math.sin(t * 4 + tw.x) * 0.35);
      ctx.fillStyle = 'rgba(255,60,80,' + blink + ')';
      ctx.beginPath(); ctx.arc(tw.x, tw.y - 132, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(tw.x - 4, tw.y - 137, 4, 0, 7); ctx.fill();
      if (!done && s.chapter >= 2) {
        ctx.strokeStyle = 'rgba(255,77,109,' + (0.35 + Math.sin(t * 3) * 0.2) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(tw.x, tw.y - 132, 62 + Math.sin(t * 3) * 8, 0, 7); ctx.stroke();
        label(ctx, tw.x, tw.y - 196, '★ Surveillance Relay', '#ffb3c2');
        if (Math.hypot(state.player.x - tw.x, state.player.y - tw.y) < 118 && state.mode === 'play') {
          ctx.fillStyle = '#ffd98a'; ctx.font = '900 17px "Segoe UI",sans-serif';
          ctx.textAlign = 'center'; ctx.fillText('Press E to investigate', tw.x, tw.y + 58);
        }
      } else if (done) label(ctx, tw.x, tw.y - 196, 'Relay — offline', '#9fb4c0');
    });
    /* fragments */
    if (s.chapter === 3) FRAGMENTS.forEach(function (f) {
      if (s.fragments[f.id] || !vis(f.x, f.y, 120)) return;
      var bob = Math.sin(t * 3.2 + f.x) * 6;
      var glow = ctx.createRadialGradient(f.x, f.y + bob, 4, f.x, f.y + bob, 58);
      glow.addColorStop(0, 'rgba(255,77,109,.55)'); glow.addColorStop(1, 'rgba(255,77,109,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(f.x, f.y + bob, 58, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y - 26 + bob); ctx.lineTo(f.x + 17, f.y + bob);
      ctx.lineTo(f.x, f.y + 20 + bob); ctx.lineTo(f.x - 17, f.y + bob);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      label(ctx, f.x, f.y - 52 + bob, '★ Data Fragment', '#ffb3c2');
    });
    /* plaza assembly (Ch.4): gathered clients + banner */
    if (s.chapter === 4 && vis(ASSEMBLY.x, ASSEMBLY.y, 420)) {
      ctx.fillStyle = '#8f3d5c';
      ctx.fillRect(ASSEMBLY.x - 190, ASSEMBLY.y - 236, 380, 54);
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3;
      ctx.strokeRect(ASSEMBLY.x - 190, ASSEMBLY.y - 236, 380, 54);
      ctx.fillStyle = '#ffe9b8'; ctx.font = '900 25px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★ PLAZA ASSEMBLY ★', ASSEMBLY.x, ASSEMBLY.y - 208);
      AA.GEO.npcs.forEach(function (npc, i) {
        var a = i / AA.GEO.npcs.length * Math.PI * 2 + 0.5;
        var gx = ASSEMBLY.x + Math.cos(a) * 150, gy = ASSEMBLY.y + Math.sin(a) * 96;
        AA.drawNPC(ctx, { name: npc.name, role: npc.role, x: gx, y: gy, color: npc.color }, t, null);
      });
      if (Math.hypot(state.player.x - ASSEMBLY.x, state.player.y - ASSEMBLY.y) < 190 && state.mode === 'play') {
        ctx.fillStyle = '#ffd98a'; ctx.font = '900 18px "Segoe UI",sans-serif';
        ctx.fillText('Press E — reveal the truth', ASSEMBLY.x, ASSEMBLY.y + 150 + Math.sin(t * 4) * 3);
      }
    }
    /* Mainframe monolith portal (north snow pass) */
    if (vis(PORTAL.x, PORTAL.y, 320)) {
      var open = s.chapter >= 5 && !s.done;
      ctx.fillStyle = 'rgba(20,30,26,.35)';
      ctx.beginPath(); ctx.ellipse(PORTAL.x, PORTAL.y + 66, 118, 26, 0, 0, 7); ctx.fill();
      var g = ctx.createLinearGradient(PORTAL.x - 80, PORTAL.y - 210, PORTAL.x + 80, PORTAL.y + 70);
      g.addColorStop(0, '#2b1030'); g.addColorStop(0.55, '#4a1030'); g.addColorStop(1, '#180a24');
      ctx.fillStyle = g;
      ctx.strokeStyle = open ? '#ff4d6d' : '#6b5a72'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(PORTAL.x - 82, PORTAL.y + 68);
      ctx.lineTo(PORTAL.x - 62, PORTAL.y - 168);
      ctx.lineTo(PORTAL.x, PORTAL.y - 222);
      ctx.lineTo(PORTAL.x + 62, PORTAL.y - 168);
      ctx.lineTo(PORTAL.x + 82, PORTAL.y + 68);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      /* core eye */
      var pulse = 0.7 + Math.sin(t * (open ? 5 : 1.6)) * 0.3;
      var eye = ctx.createRadialGradient(PORTAL.x, PORTAL.y - 92, 4, PORTAL.x, PORTAL.y - 92, 74);
      eye.addColorStop(0, 'rgba(255,120,140,' + pulse + ')');
      eye.addColorStop(0.45, 'rgba(255,77,109,.55)');
      eye.addColorStop(1, 'rgba(255,77,109,0)');
      ctx.fillStyle = eye;
      ctx.beginPath(); ctx.arc(PORTAL.x, PORTAL.y - 92, 74, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(PORTAL.x, PORTAL.y - 92, 17, 0, 7); ctx.fill();
      ctx.fillStyle = '#30060f';
      ctx.beginPath(); ctx.arc(PORTAL.x, PORTAL.y - 92, 8, 0, 7); ctx.fill();
      if (open) {
        ctx.strokeStyle = 'rgba(255,77,109,' + (0.5 + Math.sin(t * 4) * 0.3) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(PORTAL.x, PORTAL.y - 40, 118 + Math.sin(t * 4) * 10, 0, 7); ctx.stroke();
        label(ctx, PORTAL.x, PORTAL.y - 262, '★ THE MAINFRAME CORE', '#ffb3c2');
        if (Math.hypot(state.player.x - PORTAL.x, state.player.y - (PORTAL.y + 40)) < 150 && state.mode === 'play') {
          ctx.fillStyle = '#ffd98a'; ctx.font = '900 18px "Segoe UI",sans-serif';
          ctx.textAlign = 'center'; ctx.fillText('Press E to infiltrate', PORTAL.x, PORTAL.y + 112);
        }
      } else if (s.done) {
        label(ctx, PORTAL.x, PORTAL.y - 262, 'The Mainframe — destroyed', '#9fe8a8');
      } else if (s.chapter >= 2) {
        label(ctx, PORTAL.x, PORTAL.y - 262, '??? — sealed signal source', '#c4a8d8');
      }
    }
  }

  function drawDungeon(ctx, state, t) {
    if (!state.dungeon) return;
    /* projectiles */
    (state.projectiles || []).forEach(function (b) {
      var glow = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 30);
      glow.addColorStop(0, 'rgba(255,150,170,.9)'); glow.addColorStop(1, 'rgba(255,77,109,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(b.x, b.y, 30, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, 7); ctx.fill();
    });
    /* lasers: telegraph then burn */
    (state.lasers || []).forEach(function (L) {
      var active = L.t < L.activeFor;
      ctx.strokeStyle = active ? 'rgba(255,60,90,.95)' : 'rgba(255,120,150,.38)';
      ctx.lineWidth = active ? 13 : 3;
      ctx.setLineDash(active ? [] : [14, 12]);
      ctx.beginPath(); ctx.moveTo(L.x1, L.y1); ctx.lineTo(L.x2, L.y2); ctx.stroke();
      ctx.setLineDash([]);
      if (active) {
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(L.x1, L.y1); ctx.lineTo(L.x2, L.y2); ctx.stroke();
      }
    });
    if (state.dungeon.def.id !== 'mainframe') return;
    (state.dungeon.nodes || []).forEach(function (n) {
      ctx.fillStyle = 'rgba(10,16,22,.4)';
      ctx.beginPath(); ctx.ellipse(n.x, n.y + 40, 54, 16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = n.off ? '#3a4652' : '#22303c';
      ctx.strokeStyle = n.off ? '#6b7c8c' : '#ff4d6d'; ctx.lineWidth = 4;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(n.x - 34, n.y - 78, 68, 118, 14);
      else ctx.rect(n.x - 34, n.y - 78, 68, 118);
      ctx.fill(); ctx.stroke();
      var core = ctx.createRadialGradient(n.x, n.y - 34, 3, n.x, n.y - 34, 42);
      if (n.off) { core.addColorStop(0, 'rgba(140,160,175,.5)'); core.addColorStop(1, 'rgba(140,160,175,0)'); }
      else {
        var pl = 0.65 + Math.sin(t * 5 + n.x) * 0.35;
        core.addColorStop(0, 'rgba(255,140,160,' + pl + ')'); core.addColorStop(1, 'rgba(255,77,109,0)');
      }
      ctx.fillStyle = core;
      ctx.beginPath(); ctx.arc(n.x, n.y - 34, 42, 0, 7); ctx.fill();
      ctx.fillStyle = n.off ? '#8aa0b0' : '#fff';
      ctx.beginPath(); ctx.arc(n.x, n.y - 34, 13, 0, 7); ctx.fill();
      label(ctx, n.x, n.y - 112, n.off ? 'Node — offline' : '★ DATA NODE', n.off ? '#9fb4c0' : '#ffb3c2');
      if (!n.off && Math.hypot(state.player.x - n.x, state.player.y - n.y) < 104 && state.mode === 'play') {
        ctx.fillStyle = '#ffd98a'; ctx.font = '900 17px "Segoe UI",sans-serif';
        ctx.textAlign = 'center'; ctx.fillText('Press E to disconnect', n.x, n.y + 74);
      }
    });
  }

  AA.Story = {
    fresh: fresh, normalize: normalize, objective: objective,
    onKill: onKill, interact: interact, update: update, advance: advance,
    bossUpdate: bossUpdate, bossPhase: bossPhase, checkBossPhase: checkBossPhase,
    drawWorld: drawWorld, drawDungeon: drawDungeon, chapterOf: chapterOf
  };
})();
