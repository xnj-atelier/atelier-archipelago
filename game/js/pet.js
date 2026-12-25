/* Atelier Continent v6 — pet.js
   Pet raising: 4 species in the wild → feed to befriend → follows and
   fights/picks up → feed materials to level & evolve (2 evolutions).
   Pixel sprites, drawn with chunky rects. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.PETS = {
    pixelcat: { name: 'Pixel Cat', icon: '🐱', role: 'attacker', c1: '#ffab40', c2: '#ff2ea6',
                evo: ['Pixel Cat', 'Neon Lynx', 'Cyber Tiger'], desc: 'Zaps badges with static purrs.' },
    datasprite:{ name: 'Data Sprite', icon: '🧚', role: 'healer', c1: '#00e5ff', c2: '#69f0ae',
                evo: ['Data Sprite', 'Cache Fairy', 'Cloud Seraph'], desc: 'Mends Aria with cached kindness.' },
    minibot:  { name: 'Mini Sigil-Bot', icon: '🤖', role: 'picker', c1: '#b0bec5', c2: '#00e5ff',
                evo: ['Mini Sigil-Bot', 'Query Pup', 'Core Hound'], desc: 'A reformed badge monster. Fetches materials.' },
    mechbird: { name: 'Mech Bird', icon: '🦜', role: 'attacker', c1: '#e040fb', c2: '#ffd740',
                evo: ['Mech Bird', 'Drone Parrot', 'Satellite Phoenix'], desc: 'Repeats only compliments now.' }
  };

  /* wild pet spawn points per world (neutral wanderers until befriended) */
  var WILD = [
    { species: 'pixelcat', world: 'real', x: 2380, y: 1420 },
    { species: 'minibot', world: 'real', x: 1060, y: 880 },
    { species: 'mechbird', world: 'real', x: 6550, y: 1180 },
    { species: 'datasprite', world: 'dream', x: 1750, y: 1150 },
    { species: 'pixelcat', world: 'dream', x: 900, y: 1700 },
    { species: 'minibot', world: 'cyber', x: 900, y: 700 },
    { species: 'mechbird', world: 'cyber', x: 2600, y: 1900 }
  ];

  function stageOf(pet) { return pet.level >= 10 ? 2 : pet.level >= 5 ? 1 : 0; }

  AA.Pets = {
    fresh: function () {
      return { owned: {}, active: null, wildFed: {} };
    },
    normalize: function (d) {
      var p = AA.Pets.fresh();
      if (!d) return p;
      if (d.owned) Object.keys(d.owned).forEach(function (id) {
        if (AA.PETS[id]) p.owned[id] = {
          level: Math.max(1, d.owned[id].level || 1),
          xp: Math.max(0, d.owned[id].xp || 0),
          bond: Math.max(0, d.owned[id].bond || 0)
        };
      });
      if (d.active && p.owned[d.active]) p.active = d.active;
      if (d.wildFed) p.wildFed = d.wildFed;
      return p;
    },
    wildList: function (state) {
      return WILD.filter(function (w) {
        return w.world === (state.worldId || 'real') && !state.pets.owned[w.species];
      });
    },
    wildAt: function (state) {
      var list = AA.Pets.wildList(state);
      for (var i = 0; i < list.length; i++) {
        if (Math.hypot(state.player.x - list[i].x, state.player.y - list[i].y) < 110) return list[i];
      }
      return null;
    },
    /* E near a wild pet: feed 1 material; 2 feeds = befriended */
    interactWild: function (state) {
      var w = AA.Pets.wildAt(state);
      if (!w) return false;
      var sp = AA.PETS[w.species];
      var food = Object.keys(AA.ITEMS).filter(function (k) { return state.inventory[k] > 0; })[0];
      if (!food) {
        AA.toast(state, sp.icon + ' A wild ' + sp.name + '! Feed it a material (collect some first).');
        return true;
      }
      state.inventory[food]--;
      var fed = (state.pets.wildFed[w.species] || 0) + 1;
      state.pets.wildFed[w.species] = fed;
      AA.fxBurst(w.x, w.y - 20, 18, ['#ff80ab', '#ffd740', '#ffffff'], 200, 4);
      if (fed >= 2) {
        state.pets.owned[w.species] = { level: 1, xp: 0, bond: 20 };
        if (!state.pets.active) state.pets.active = w.species;
        AA.toast(state, '💖 ' + sp.name + ' joined you! Press T for pet panel.');
        if (AA.Audio) AA.Audio.levelup();
        if (AA.Codex) AA.Codex.unlock(state, 'pets');
      } else {
        AA.toast(state, sp.icon + ' ' + sp.name + ' munches the ' + AA.ITEMS[food].name + '… one more snack?');
        if (AA.Audio) AA.Audio.pickup();
      }
      return true;
    },
    activePet: function (state) {
      if (!state.pets.active) return null;
      return { id: state.pets.active, data: state.pets.owned[state.pets.active],
               sp: AA.PETS[state.pets.active] };
    },
    gainXp: function (state, n) {
      var a = AA.Pets.activePet(state);
      if (!a) return;
      a.data.xp += n; a.data.bond = Math.min(100, a.data.bond + 1);
      var need = a.data.level * 25;
      while (a.data.xp >= need && a.data.level < 15) {
        a.data.xp -= need; a.data.level++;
        need = a.data.level * 25;
        var st = stageOf(a.data);
        AA.toast(state, a.sp.icon + ' ' + a.sp.evo[st] + ' reached Lv ' + a.data.level +
          (a.data.level === 5 || a.data.level === 10 ? ' — EVOLVED into ' + a.sp.evo[st] + '!' : ''));
        AA.fxBurst(state.player.x, state.player.y - 40, 34, [a.sp.c1, a.sp.c2, '#ffffff'], 300, 5);
        if (AA.Audio) AA.Audio.levelup();
      }
    },
    /* feed owned pet from panel: 1 material = 50 xp */
    feed: function (state, id) {
      var pet = state.pets.owned[id];
      if (!pet) return false;
      var food = Object.keys(AA.ITEMS).filter(function (k) { return state.inventory[k] > 0; })[0];
      if (!food) { AA.toast(state, 'No materials to feed. Collect some diamonds first.'); return false; }
      state.inventory[food]--;
      var keep = state.pets.active;
      state.pets.active = id;
      AA.Pets.gainXp(state, 50);
      pet.bond = Math.min(100, pet.bond + 6);
      state.pets.active = keep;
      AA.toast(state, AA.PETS[id].icon + ' Fed ' + AA.ITEMS[food].name + ' → +25 XP, bond ' + pet.bond);
      return true;
    },
    /* per-frame: follower movement + role behaviour */
    update: function (state, dt) {
      var a = AA.Pets.activePet(state);
      if (!a) return;
      if (!state.petPos) state.petPos = { x: state.player.x - 50, y: state.player.y + 30, atkCd: 0, healCd: 0 };
      var pp = state.petPos, p = state.player;
      var tx = p.x - Math.cos(p.angle) * 64, ty = p.y - Math.sin(p.angle) * 40 + 26;
      var dx = tx - pp.x, dy = ty - pp.y, d = Math.hypot(dx, dy);
      if (d > 520) { pp.x = tx; pp.y = ty; }
      else if (d > 8) {
        var sp = Math.min(d * 4.2, 460);
        pp.x += dx / d * sp * dt; pp.y += dy / d * sp * dt;
      }
      pp.atkCd -= dt; pp.healCd -= dt;
      var dmg = 6 + a.data.level * 2.4;
      if (a.sp.role === 'attacker' && pp.atkCd <= 0) {
        var best = null, bd = 300;
        state.enemies.forEach(function (e) {
          if (e.dead) return;
          var ed = Math.hypot(e.x - pp.x, e.y - pp.y);
          if (ed < bd) { bd = ed; best = e; }
        });
        if (best) {
          pp.atkCd = 0.85;
          AA.fxBurst(best.x, best.y - 16, 10, [a.sp.c1, a.sp.c2], 220, 4);
          AA.damageEnemy(state, best, dmg, 'pet');
        }
      } else if (a.sp.role === 'healer' && pp.healCd <= 0 && p.hp < p.maxHp - 4) {
        pp.healCd = 4;
        p.hp = Math.min(p.maxHp, p.hp + 3 + a.data.level);
        AA.fxText(state, p.x, p.y - 66, '+' + (3 + a.data.level) + ' HP 🧚', '#69f0ae');
      } else if (a.sp.role === 'picker' && !state.dungeon && (state.worldId || 'real') === 'real') {
        /* magnet: nearby material nodes fly to Aria */
        AA.GEO.materialNodes.forEach(function (n) {
          if (!n.taken && Math.hypot(n.x - p.x, n.y - p.y) < 240 &&
              Math.hypot(n.x - p.x, n.y - p.y) > 46) {
            n.x += (p.x - n.x) * dt * 2.2;
            n.y += (p.y - n.y) * dt * 2.2;
          }
        });
      }
    },
    drawOne: function (ctx, species, x, y, stage, t, label) {
      var sp = AA.PETS[species], s = 1 + stage * 0.45;
      var bob = Math.sin(t * 5 + x) * 4;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y + bob));
      ctx.scale(s, s);
      ctx.globalAlpha = 0.4; ctx.fillStyle = sp.c2;
      ctx.fillRect(-20, 12, 40, 6); ctx.globalAlpha = 1;
      function px(pxx, pyy, w, h, c) { ctx.fillStyle = c; ctx.fillRect(pxx, pyy, w, h); }
      if (species === 'pixelcat') {
        px(-16, -14, 32, 26, sp.c1); px(-16, -26, 10, 12, sp.c1); px(6, -26, 10, 12, sp.c1);
        px(-13, -23, 4, 6, sp.c2); px(9, -23, 4, 6, sp.c2);
        px(-10, -8, 6, 6, '#111'); px(4, -8, 6, 6, '#111');
        px(-3, 0, 6, 4, sp.c2); px(16, -6, 14, 5, sp.c1);
        if (stage > 0) { px(-18, -34, 36, 5, sp.c2); }
        if (stage > 1) { px(-24, -18, 8, 20, sp.c2); px(16, -18, 8, 20, sp.c2); }
      } else if (species === 'datasprite') {
        var flap = Math.sin(t * 14) * 6;
        px(-30, -22 - flap, 20, 8, sp.c2); px(10, -22 - flap, 20, 8, sp.c2);
        px(-11, -16, 22, 28, sp.c1); px(-7, -28, 14, 14, '#e0f7fa');
        px(-5, -23, 4, 4, '#111'); px(2, -23, 4, 4, '#111');
        px(-4, -34, 8, 6, '#ffd740');
        if (stage > 0) px(-14, 12, 28, 5, sp.c2);
        if (stage > 1) { px(-20, -40, 40, 5, '#ffd740'); }
      } else if (species === 'minibot') {
        px(-17, -20, 34, 30, sp.c1); px(-17, -20, 34, 7, sp.c2);
        px(-11, -9, 7, 7, '#00e5ff'); px(4, -9, 7, 7, '#00e5ff');
        px(-7, 2, 14, 4, '#37474f'); px(-3, -32, 6, 12, '#78909c');
        px(-5, -38, 10, 8, '#ff2ea6');
        px(-24, -8, 7, 18, '#90a4ae'); px(17, -8, 7, 18, '#90a4ae');
        if (stage > 1) { px(-26, -30, 10, 10, sp.c2); px(16, -30, 10, 10, sp.c2); }
      } else { /* mechbird */
        var fl = Math.sin(t * 11) * 8;
        px(-34, -14 - fl, 24, 8, sp.c2); px(10, -14 - fl, 24, 8, sp.c2);
        px(-13, -16, 26, 26, sp.c1); px(-8, -27, 16, 13, sp.c2);
        px(8, -23, 12, 6, '#ffd740'); px(0, -23, 5, 5, '#111');
        px(-22, 6, 16, 6, sp.c2);
        if (stage > 0) px(-4, -38, 8, 12, '#ff2ea6');
        if (stage > 1) { px(-30, -30, 60, 5, '#ffd740'); }
      }
      ctx.restore();
      if (label) {
        ctx.font = '700 13px monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(6,10,26,.8)';
        var tw = ctx.measureText(label).width;
        ctx.fillRect(x - tw / 2 - 7, y - 62 * s, tw + 14, 19);
        ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y - 62 * s + 10);
      }
    },
    drawWild: function (ctx, state, t, cam, vw, vh) {
      AA.Pets.wildList(state).forEach(function (w) {
        if (w.x < cam.x - 90 || w.y < cam.y - 90 || w.x > cam.x + vw + 90 || w.y > cam.y + vh + 90) return;
        AA.Pets.drawOne(ctx, w.species, w.x, w.y, 0, t,
          AA.PETS[w.species].icon + ' wild ' + AA.PETS[w.species].name + ' — E feed');
      });
      /* active pet is depth-sorted in render.js (v7) */
    },
    stageOf: stageOf,
    panelHtml: function (state) {
      var h = '<h2>🐾 PETS <small>feed wild pets in the world (E) to befriend them</small></h2>';
      Object.keys(AA.PETS).forEach(function (id, i) {
        var sp = AA.PETS[id], pet = state.pets.owned[id];
        if (!pet) {
          h += '<div class="sysRow"><span>[' + (i + 1) + '] ' + sp.icon + ' <b>???</b> <small>' +
            sp.desc + ' (not befriended yet)</small></span></div>';
        } else {
          var st = stageOf(pet);
          h += '<div class="sysRow"><span>[' + (i + 1) + '] ' + sp.icon + ' <b style="color:' + sp.c1 + '">' +
            sp.evo[st] + '</b> <small>Lv ' + pet.level + ' · XP ' + pet.xp + '/' + (pet.level * 25) +
            ' · bond ' + pet.bond + ' · ' + sp.role +
            (state.pets.active === id ? ' · ACTIVE' : '') + ' — ' + sp.desc + '</small></span></div>';
        }
      });
      h += '<p class="sysHint">Number = set active · Shift+number = feed 1 material (+50 XP) · evolutions at Lv5 / Lv10 · T / Esc close</p>';
      return h;
    },
    panelKey: function (state, k, shift) {
      var ids = Object.keys(AA.PETS);
      if (/^[1-9]$/.test(k)) {
        var id = ids[parseInt(k, 10) - 1];
        if (!id || !state.pets.owned[id]) return false;
        if (shift) AA.Pets.feed(state, id);
        else {
          state.pets.active = id;
          state.petPos = null;
          AA.toast(state, AA.PETS[id].icon + ' Active pet: ' + AA.PETS[id].evo[stageOf(state.pets.owned[id])]);
        }
        return true;
      }
      return false;
    }
  };
})();
