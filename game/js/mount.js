/* Atelier Continent v6 — mount.js
   Mount collection: e-scooter, pixel motorbike, hover sofa-chair
   (the designer gag, kept), data dragon. V summons, M opens panel. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.MOUNTS = {
    scooter: { name: 'Designer E-Scooter', icon: '🛴', speed: 2.35, trail: ['#00e5ff', '#ffd740'],
               unlock: 'Owned from the start', price: 0 },
    moto:    { name: 'Pixel Motorbike', icon: '🏍️', speed: 3.1, trail: ['#ff2ea6', '#7c4dff', '#00e5ff'],
               unlock: 'Buy for 150 pixels', price: 150 },
    sofa:    { name: 'Hover Sofa-Chair', icon: '🛋️', speed: 2.7, trail: ['#e040fb', '#ffd740', '#ffffff'],
               unlock: 'Clear the Occupied Showhome dungeon', price: 0 },
    dragon:  { name: 'Data Dragon', icon: '🐉', speed: 3.8, trail: ['#00e676', '#00e5ff', '#e040fb'],
               unlock: 'Destroy THE MAINFRAME (or 600 pixels)', price: 600 }
  };

  AA.Mounts = {
    fresh: function () { return { owned: ['scooter'], active: 'scooter' }; },
    normalize: function (d) {
      var m = AA.Mounts.fresh();
      if (!d) return m;
      if (Array.isArray(d.owned)) m.owned = d.owned.filter(function (id) { return AA.MOUNTS[id]; });
      if (!m.owned.length) m.owned = ['scooter'];
      if (d.active && m.owned.indexOf(d.active) >= 0) m.active = d.active;
      else m.active = m.owned[0];
      return m;
    },
    active: function (state) {
      return AA.MOUNTS[state.mounts && state.mounts.active] || AA.MOUNTS.scooter;
    },
    speedMult: function (state) {
      return state.player.riding ? AA.Mounts.active(state).speed : 1;
    },
    grant: function (state, id) {
      if (!AA.MOUNTS[id] || state.mounts.owned.indexOf(id) >= 0) return false;
      state.mounts.owned.push(id);
      AA.toast(state, '✦ Mount unlocked: ' + AA.MOUNTS[id].icon + ' ' + AA.MOUNTS[id].name + ' — press M to ride it');
      if (AA.Audio) AA.Audio.levelup();
      return true;
    },
    /* unlock checks run on dungeon clear / ending / panel open */
    checkUnlocks: function (state) {
      if (state.dungeonsDone && state.dungeonsDone.showhome) AA.Mounts.grant(state, 'sofa');
      if (state.story && state.story.done) AA.Mounts.grant(state, 'dragon');
    },
    select: function (state, id) {
      if (state.mounts.owned.indexOf(id) < 0) return false;
      state.mounts.active = id;
      state.player.riding = true;
      AA.toast(state, AA.MOUNTS[id].icon + ' Riding: ' + AA.MOUNTS[id].name);
      return true;
    },
    buy: function (state, id) {
      var m = AA.MOUNTS[id];
      if (!m || !m.price || state.mounts.owned.indexOf(id) >= 0) return false;
      if ((state.pixels || 0) < m.price) { AA.toast(state, 'Need ' + m.price + ' pixels'); return false; }
      state.pixels -= m.price;
      AA.Mounts.grant(state, id);
      return AA.Mounts.select(state, id);
    },
    panelHtml: function (state) {
      AA.Mounts.checkUnlocks(state);
      var h = '<h2>🐎 MOUNTS <small>pixels: ' + (state.pixels || 0) + ' ◆ · V summon/dismiss</small></h2>';
      Object.keys(AA.MOUNTS).forEach(function (id, i) {
        var m = AA.MOUNTS[id], owned = state.mounts.owned.indexOf(id) >= 0;
        var cur = state.mounts.active === id;
        h += '<div class="sysRow"><span>[' + (i + 1) + '] ' + m.icon + ' <b' +
          (cur ? ' style="color:#00e5ff"' : '') + '>' + m.name + '</b> <small>speed ×' + m.speed +
          (cur ? ' · ACTIVE' : owned ? ' · owned' : ' · 🔒 ' + m.unlock) + '</small></span></div>';
      });
      h += '<p class="sysHint">Number = ride / buy · M / Esc close</p>';
      return h;
    },
    panelKey: function (state, k) {
      var ids = Object.keys(AA.MOUNTS);
      if (/^[1-9]$/.test(k)) {
        var id = ids[parseInt(k, 10) - 1];
        if (!id) return false;
        if (state.mounts.owned.indexOf(id) >= 0) AA.Mounts.select(state, id);
        else AA.Mounts.buy(state, id);
        return true;
      }
      return false;
    },
    /* pixel-art mounts drawn under Aria (rects = chunky pixels) */
    draw: function (ctx, state, t) {
      var p = state.player, id = (state.mounts && state.mounts.active) || 'scooter';
      var bob = Math.sin(t * 6) * 2;
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y + 22 + bob));
      ctx.scale(p.face, 1);
      function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
      /* neon underglow */
      ctx.globalAlpha = 0.35 + Math.sin(t * 8) * 0.1;
      px(-34, 8, 68, 6, AA.MOUNTS[id].trail[0]);
      ctx.globalAlpha = 1;
      if (id === 'scooter') {
        px(-28, -4, 56, 8, '#ff2ea6'); px(-28, -4, 56, 3, '#00e5ff');
        px(20, -30, 5, 28, '#37474f'); px(12, -34, 20, 5, '#37474f');
        px(-32, 2, 12, 12, '#111'); px(20, 2, 12, 12, '#111');
        px(-28, 6, 4, 4, '#ffd740'); px(24, 6, 4, 4, '#ffd740');
      } else if (id === 'moto') {
        px(-36, -12, 62, 14, '#7c4dff'); px(-36, -12, 62, 5, '#ff2ea6');
        px(18, -26, 22, 10, '#00e5ff'); px(-24, -22, 30, 9, '#212121');
        px(-42, -2, 18, 18, '#111'); px(24, -2, 18, 18, '#111');
        px(-36, 4, 6, 6, '#00e5ff'); px(30, 4, 6, 6, '#ff2ea6');
        px(-48, -8, 12, 5, '#ffd740');
      } else if (id === 'sofa') {
        px(-38, -34, 76, 34, '#8e24aa'); px(-38, -34, 76, 8, '#e040fb');
        px(-44, -22, 14, 26, '#6a1b9a'); px(30, -22, 14, 26, '#6a1b9a');
        px(-30, -14, 60, 14, '#ab47bc'); px(-30, -14, 28, 14, '#ce93d8');
        px(-16, -30, 16, 14, '#ffd740'); px(6, -30, 16, 14, '#00e5ff');
        px(-30, 6, 60, 5, '#00e5ff');
      } else { /* data dragon */
        var flap = Math.sin(t * 7) * 10;
        px(-14, -46 - flap, 44, 8, '#00e676'); px(-6, -56 - flap, 30, 8, '#00e5ff');
        px(-40, -16, 76, 20, '#00897b'); px(-40, -16, 76, 6, '#00e676');
        px(30, -30, 26, 20, '#00bfa5'); px(48, -24, 6, 6, '#ff2ea6');
        px(34, -40, 6, 12, '#ffd740'); px(-58, -10, 20, 8, '#00897b');
        px(-70, -14, 14, 6, '#e040fb');
        px(-24, 4, 10, 12, '#00695c'); px(16, 4, 10, 12, '#00695c');
      }
      ctx.restore();
    }
  };
})();
