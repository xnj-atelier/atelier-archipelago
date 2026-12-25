/* Atelier Continent v6 — equip.js
   Equipment system: weapons / armour / charms, rarity tiers, drops,
   treasure chests and a material-exchange shop at Atelier Plaza.
   Stats are real: attack, defence, speed and crit feed combat. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.RARITY = [
    { name: 'Common', color: '#cfd8dc' }, { name: 'Fine', color: '#69f0ae' },
    { name: 'Rare', color: '#40c4ff' }, { name: 'Epic', color: '#e040fb' },
    { name: 'Legendary', color: '#ffd740' }
  ];

  /* slot: weapon | armor | charm. atk/def/spd(%) /crit(%) /hp */
  AA.EQUIP = {
    tape:      { slot: 'weapon', name: 'Trusty Tape Measure', icon: '📏', rar: 0, atk: 0,  desc: 'It has measured a thousand rooms.' },
    laserTape: { slot: 'weapon', name: 'Laser Tape Measure',  icon: '🔴', rar: 1, atk: 8,  crit: 4,  price: 60,  desc: 'Red dot. Zero doubt.' },
    neonRuler: { slot: 'weapon', name: 'Neon Ruler Blade',    icon: '🗡️', rar: 2, atk: 16, crit: 8,  price: 160, desc: 'Straight lines, glowing consequences.' },
    lightPen:  { slot: 'weapon', name: 'Light-Drawing Pen',   icon: '🖊️', rar: 3, atk: 26, crit: 14, spd: 4, desc: 'Draws walls. Erases badges.' },
    mainframeKey:{ slot: 'weapon', name: 'MAINFRAME Root Key',icon: '🗝️', rar: 4, atk: 40, crit: 20, spd: 6, desc: 'sudo uninstall mastermind.' },
    apron:     { slot: 'armor', name: 'Canvas Apron',         icon: '🧵', rar: 0, def: 0,  desc: 'Pockets full of swatches.' },
    denimCoat: { slot: 'armor', name: 'Denim Work Coat',      icon: '🧥', rar: 1, def: 3,  hp: 15, price: 55, desc: 'Smells faintly of sawdust.' },
    nanoCoat:  { slot: 'armor', name: 'Nano-Fibre Trench',    icon: '🥼', rar: 2, def: 6,  hp: 30, spd: 3, price: 150, desc: 'Self-cleaning. Self-ironing. Smug.' },
    holoCloak: { slot: 'armor', name: 'Hologram Cloak',       icon: '🌌', rar: 3, def: 10, hp: 50, spd: 6, desc: 'You are now 40% more render.' },
    badge:     { slot: 'charm', name: 'Inspiration Badge',    icon: '🏅', rar: 1, crit: 5,  price: 45, desc: '+5% crit. Clients can feel it.' },
    swatchRing:{ slot: 'charm', name: 'Swatch Ring',          icon: '💍', rar: 2, atk: 6, def: 2, price: 120, desc: 'Every colour, one finger.' },
    dreamLocket:{ slot: 'charm', name: 'Dream Locket',        icon: '🔮', rar: 3, atk: 10, crit: 10, hp: 40, desc: 'Hums with remembered rooms.' },
    pixelHeart:{ slot: 'charm', name: 'Pixel Heart Core',     icon: '💖', rar: 4, atk: 14, def: 6, crit: 12, hp: 80, desc: '8-bit. Full-hearted.' }
  };

  /* treasure chests scattered across the three worlds */
  AA.CHESTS = [
    { id: 'c1', world: 'real', x: 1180, y: 560, item: 'laserTape' },
    { id: 'c2', world: 'real', x: 3720, y: 2680, item: 'denimCoat' },
    { id: 'c3', world: 'real', x: 6480, y: 820, item: 'badge' },
    { id: 'c4', world: 'real', x: 7780, y: 5200, item: 'neonRuler' },
    { id: 'c5', world: 'real', x: 1620, y: 5780, item: 'swatchRing' },
    { id: 'c6', world: 'cyber', x: 3200, y: 420, item: 'nanoCoat' },
    { id: 'c7', world: 'cyber', x: 420, y: 2200, item: 'lightPen' },
    { id: 'c8', world: 'dream', x: 2820, y: 380, item: 'dreamLocket' },
    { id: 'c9', world: 'dream', x: 420, y: 2050, item: 'holoCloak' }
  ];

  AA.Equip = {
    fresh: function () {
      return { bag: [], worn: { weapon: 'tape', armor: 'apron', charm: null }, chests: {} };
    },
    normalize: function (d) {
      var e = AA.Equip.fresh();
      if (!d) return e;
      if (Array.isArray(d.bag)) e.bag = d.bag.filter(function (id) { return AA.EQUIP[id]; });
      if (d.worn) ['weapon', 'armor', 'charm'].forEach(function (s) {
        if (d.worn[s] && AA.EQUIP[d.worn[s]] && AA.EQUIP[d.worn[s]].slot === s) e.worn[s] = d.worn[s];
      });
      if (d.chests) e.chests = d.chests;
      return e;
    },
    stats: function (state) {
      var st = { atk: 0, def: 0, spd: 0, crit: 0, hp: 0 };
      if (!state.equip) return st;
      ['weapon', 'armor', 'charm'].forEach(function (s) {
        var it = AA.EQUIP[state.equip.worn[s]];
        if (!it) return;
        st.atk += it.atk || 0; st.def += it.def || 0; st.spd += it.spd || 0;
        st.crit += it.crit || 0; st.hp += it.hp || 0;
      });
      return st;
    },
    grant: function (state, id, source) {
      if (!AA.EQUIP[id]) return false;
      var it = AA.EQUIP[id];
      if (state.equip.worn[it.slot] === id || state.equip.bag.indexOf(id) >= 0) {
        state.pixels = (state.pixels || 0) + 25;
        AA.toast(state, 'Duplicate ' + it.name + ' → +25 pixels');
        return false;
      }
      state.equip.bag.push(id);
      AA.toast(state, '✦ Got [' + AA.RARITY[it.rar].name + '] ' + it.icon + ' ' + it.name + ' — press B to equip');
      if (AA.Audio) AA.Audio.levelup();
      return true;
    },
    wear: function (state, id) {
      var it = AA.EQUIP[id];
      if (!it) return false;
      var idx = state.equip.bag.indexOf(id);
      if (idx < 0) return false;
      var old = state.equip.worn[it.slot];
      state.equip.bag.splice(idx, 1);
      if (old) state.equip.bag.push(old);
      state.equip.worn[it.slot] = id;
      AA.Equip.syncHp(state);
      return true;
    },
    syncHp: function (state) {
      var bonus = AA.Equip.stats(state).hp;
      var base = 100 + (state.level - 1) * 6;
      var ratio = state.player.hp / Math.max(1, state.player.maxHp);
      state.player.maxHp = base + bonus;
      state.player.hp = Math.max(1, Math.min(state.player.maxHp, Math.round(state.player.maxHp * ratio)));
    },
    /* drop roll on kill: bosses guarantee, elites/worlds boost odds */
    rollDrop: function (state, e) {
      state.pixels = (state.pixels || 0) + (e.boss ? 80 : 4 + Math.floor(Math.random() * 7));
      var pool = Object.keys(AA.EQUIP).filter(function (id) {
        return AA.EQUIP[id].rar >= 1 && AA.EQUIP[id].rar <= (e.boss ? 4 : 2);
      });
      var chance = e.boss ? 1 : (state.worldId === 'cyber' ? 0.10 : 0.045);
      if (e.sigil === 'mainframe') { AA.Equip.grant(state, 'mainframeKey'); return 'mainframeKey'; }
      if (Math.random() < chance && pool.length) {
        var id = pool[Math.floor(Math.random() * pool.length)];
        AA.Equip.grant(state, id);
        return id;
      }
      return null;
    },
    shopItems: function () {
      return Object.keys(AA.EQUIP).filter(function (id) { return AA.EQUIP[id].price; });
    },
    buy: function (state, id) {
      var it = AA.EQUIP[id];
      if (!it || !it.price) return false;
      if ((state.pixels || 0) < it.price) { AA.toast(state, 'Need ' + it.price + ' pixels (you have ' + (state.pixels || 0) + ')'); return false; }
      state.pixels -= it.price;
      return AA.Equip.grant(state, id, 'shop');
    },
    chestAt: function (state) {
      for (var i = 0; i < AA.CHESTS.length; i++) {
        var c = AA.CHESTS[i];
        if (c.world === (state.worldId || 'real') && !state.equip.chests[c.id] &&
            Math.hypot(state.player.x - c.x, state.player.y - c.y) < 100) return c;
      }
      return null;
    },
    openChest: function (state, c) {
      state.equip.chests[c.id] = true;
      AA.fxBurst(c.x, c.y - 20, 36, ['#ffd740', '#40c4ff', '#e040fb', '#ffffff'], 320, 5);
      AA.Equip.grant(state, c.item, 'chest');
    },
    drawChests: function (ctx, state, t, cam, vw, vh) {
      AA.CHESTS.forEach(function (c) {
        if (c.world !== (state.worldId || 'real')) return;
        if (c.x < cam.x - 80 || c.y < cam.y - 80 || c.x > cam.x + vw + 80 || c.y > cam.y + vh + 80) return;
        var open = state.equip && state.equip.chests[c.id];
        var bob = open ? 0 : Math.sin(t * 3 + c.x) * 3;
        ctx.fillStyle = 'rgba(10,8,30,.4)'; ctx.fillRect(c.x - 20, c.y + 16, 62, 10);
        /* extruded side + lid top face */
        ctx.fillStyle = open ? '#33264a' : '#5a1480';
        ctx.beginPath();
        ctx.moveTo(c.x + 26, c.y - 14 + bob); ctx.lineTo(c.x + 40, c.y - 26 + bob);
        ctx.lineTo(c.x + 40, c.y + 4 + bob); ctx.lineTo(c.x + 26, c.y + 16 + bob);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = open ? '#4a3a5a' : '#7b1fa2'; ctx.fillRect(c.x - 26, c.y - 14 + bob, 52, 30);
        ctx.fillStyle = open ? '#5a4a72' : '#9c27c9';
        ctx.beginPath();
        ctx.moveTo(c.x - 26, c.y - 14 + bob); ctx.lineTo(c.x - 12, c.y - 26 + bob);
        ctx.lineTo(c.x + 40, c.y - 26 + bob); ctx.lineTo(c.x + 26, c.y - 14 + bob);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = open ? '#372a44' : '#e040fb'; ctx.fillRect(c.x - 26, c.y - 24 + bob, 52, 12);
        ctx.fillStyle = '#ffd740'; ctx.fillRect(c.x - 5, c.y - 16 + bob, 10, 16);
        ctx.fillStyle = '#fff8e1'; ctx.fillRect(c.x - 2, c.y - 12 + bob, 4, 5);
        if (!open) {
          ctx.fillStyle = '#fff'; ctx.font = '900 15px monospace'; ctx.textAlign = 'center';
          ctx.fillText('✦', c.x, c.y - 40 + bob);
        }
      });
    },
    panelHtml: function (state) {
      var st = AA.Equip.stats(state);
      function line(id, tag) {
        var it = AA.EQUIP[id], r = AA.RARITY[it.rar];
        var bits = [];
        if (it.atk) bits.push('ATK+' + it.atk);
        if (it.def) bits.push('DEF+' + it.def);
        if (it.hp) bits.push('HP+' + it.hp);
        if (it.spd) bits.push('SPD+' + it.spd + '%');
        if (it.crit) bits.push('CRIT+' + it.crit + '%');
        return '<div class="sysRow"><span>' + tag + ' ' + it.icon + ' <b style="color:' + r.color + '">' +
          it.name + '</b> <small>' + bits.join(' ') + ' — ' + it.desc + '</small></span></div>';
      }
      var h = '<h2>🎒 EQUIPMENT <small>pixels: ' + (state.pixels || 0) + ' ◆</small></h2>' +
        '<div class="sysStats">ATK +' + st.atk + ' · DEF ' + st.def + ' · SPD +' + st.spd +
        '% · CRIT ' + st.crit + '% · HP +' + st.hp + '</div><h3>WORN</h3>';
      ['weapon', 'armor', 'charm'].forEach(function (s) {
        h += state.equip.worn[s] ? line(state.equip.worn[s], '▸') :
          '<div class="sysRow"><span>▸ <small>empty ' + s + ' slot</small></span></div>';
      });
      h += '<h3>BAG — press number to equip</h3>';
      if (!state.equip.bag.length) h += '<div class="sysRow"><small>Empty. Kill badges, open ✦ chests, or shop below.</small></div>';
      state.equip.bag.forEach(function (id, i) { h += line(id, '[' + (i + 1) + ']'); });
      h += '<h3>SHOP — keys A–' + String.fromCharCode(64 + AA.Equip.shopItems().length) + ' to buy (pixels from kills)</h3>';
      AA.Equip.shopItems().forEach(function (id, i) {
        var it = AA.EQUIP[id];
        h += line(id, '[' + String.fromCharCode(65 + i) + ' ◆' + it.price + ']');
      });
      h += '<p class="sysHint">B / Esc close</p>';
      return h;
    },
    panelKey: function (state, k) {
      if (/^[1-9]$/.test(k)) {
        var id = state.equip.bag[parseInt(k, 10) - 1];
        if (id && AA.Equip.wear(state, id)) AA.toast(state, 'Equipped ' + AA.EQUIP[id].name);
        return true;
      }
      var shop = AA.Equip.shopItems(), idx = k.toUpperCase().charCodeAt(0) - 65;
      if (idx >= 0 && idx < shop.length && /^[a-z]$/.test(k)) { AA.Equip.buy(state, shop[idx]); return true; }
      return false;
    }
  };
})();
