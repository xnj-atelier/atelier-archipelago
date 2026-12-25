/* Atelier Continent — main.js
   Game state, input, fixed-step loop, smooth camera, dungeon flow,
   quests, HUD. Rendering lives in render.js (tile-cached static layer). */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};
  var G = AA.GEO;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var vw = 0, vh = 0, DPR = 1;

  function resize() {
    DPR = Math.min(1.5, window.devicePixelRatio || 1);   /* perf: clamp DPR */
    vw = window.innerWidth; vh = window.innerHeight;
    canvas.width = Math.round(vw * DPR);
    canvas.height = Math.round(vh * DPR);
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------------- state ---------------- */
  function freshState() {
    var s = {
      mode: 'title', player: AA.newPlayer(), camera: { x: 0, y: 0 },
      enemies: [], inventory: {}, inspiration: 0, level: 1,
      kills: {}, quests: {}, decorations: [], dungeonsDone: {},
      skillCd: [0, 0, 0], dialogue: null, dungeon: null,
      story: AA.Story ? AA.Story.fresh() : null, projectiles: [], lasers: [],
      slowmo: 0, flash: 0, endingT: 0,
      shake: 0, playSeconds: 0, inputAngle: null, bigmap: false, paused: false,
      discovered: { plaza: true }, travelMenu: null, trailT: 0,
      worldId: 'real', worldPos: {}, glitchT: 0, pixels: 0, panel: null, petPos: null,
      equip: AA.Equip.fresh(), mounts: AA.Mounts.fresh(),
      pets: AA.Pets.fresh(), codex: AA.Codex.fresh(), codexT: 0,
      saveT: 0, hudT: 0, mapT: 0, toastUntil: 0
    };
    Object.keys(AA.ITEMS).forEach(function (k) { s.inventory[k] = 0; });
    AA.QUESTS.forEach(function (q) { s.quests[q.id] = { status: 'new', progress: 0 }; });
    AA.SPAWNS.forEach(function (sp) {
      var sn = AA.snapWalkable(sp[1], sp[2], 20);
      s.enemies.push(AA.makeEnemy(sp[0], sn.x, sn.y));
    });
    return s;
  }
  var state = freshState();
  AA.state = state;

  function walkable(x, y, rad) {
    if (state.dungeon) return AA.dungeonWalkable(state.dungeon.def, x, y, rad);
    if (state.worldId && state.worldId !== 'real') return AA.Worlds.walkable(state, x, y, rad);
    return AA.isWalkable(x, y, rad);
  }
  AA.currentWalkable = walkable;

  /* ---------------- toast / dialogue ---------------- */
  var toastEl = document.getElementById('toast');
  AA.toast = function (st, msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    st.toastUntil = performance.now() + 3400;
  };
  var dlgEl = document.getElementById('dialogue');
  function dialogueLine(d) {
    var line = d.lines[d.i];
    if (Array.isArray(line)) {           /* [speaker, text] main-quest lines */
      dlgEl.querySelector('.who').textContent = line[0];
      dlgEl.querySelector('.text').textContent = line[1];
    } else {
      dlgEl.querySelector('.who').textContent = d.who;
      dlgEl.querySelector('.text').textContent = line;
    }
  }
  function showDialogue(who, lines, onDone) {
    state.dialogue = { who: who, lines: lines, i: 0, onDone: onDone || null };
    dialogueLine(state.dialogue);
    dlgEl.classList.add('show');
    AA.Audio.talk();
  }
  function advanceDialogue() {
    var d = state.dialogue;
    if (!d) return;
    d.i++;
    if (d.i >= d.lines.length) {
      state.dialogue = null;
      dlgEl.classList.remove('show');
      if (d.onDone) d.onDone();
    } else {
      dialogueLine(d);
      AA.Audio.talk();
    }
  }
  /* chapter title card + warning banner + ending screen */
  var cardEl = document.getElementById('chapterCard'), cardTimer = null;
  function showChapterCard(ch, title, sub) {
    cardEl.querySelector('.ch').textContent = '★ ' + ch + ' ★';
    cardEl.querySelector('.ct').textContent = title;
    cardEl.querySelector('.cs').textContent = sub || '';
    cardEl.classList.add('show');
    AA.Audio.quest();
    clearTimeout(cardTimer);
    cardTimer = setTimeout(function () { cardEl.classList.remove('show'); }, 3400);
  }
  var warnEl = document.getElementById('warning'), warnTimer = null;
  function showWarning(msg) {
    warnEl.textContent = msg;
    warnEl.classList.add('show');
    clearTimeout(warnTimer);
    warnTimer = setTimeout(function () { warnEl.classList.remove('show'); }, 3600);
  }
  function fmtTime(sec) {
    var m = Math.floor(sec / 60), ss = Math.floor(sec % 60);
    return m + ':' + (ss < 10 ? '0' : '') + ss;
  }
  function showEnding() {
    var totalKills = Object.keys(state.kills).reduce(function (a, k) { return a + state.kills[k]; }, 0);
    var doneQ = AA.QUESTS.filter(function (q) { return state.quests[q.id].status === 'done'; }).length;
    var stats = [
      [fmtTime(state.playSeconds), 'Time to save the world'],
      [doneQ + ' / ' + AA.QUESTS.length, 'Commissions done'],
      [totalKills, 'Badges uninstalled'],
      ['Lv ' + state.level, 'Designer level']
    ];
    document.getElementById('endingStats').innerHTML = stats.map(function (st) {
      return '<div class="stat panel"><div class="v">' + st[0] + '</div><div class="k">' + st[1] + '</div></div>';
    }).join('');
    document.getElementById('endingScreen').classList.add('show');
    document.getElementById('hud').classList.remove('on');
    state.mode = 'ending';
    AA.Audio.levelup();
  }
  document.getElementById('endingContinue').addEventListener('click', function () {
    document.getElementById('endingScreen').classList.remove('show');
    document.getElementById('hud').classList.add('on');
    state.mode = 'play';
    snapCamera();
    AA.toast(state, 'Free explore — the continent is yours, designer.');
    AA.Save.save(state);
  });

  /* ---------------- progression ---------------- */
  function gainInspiration(n) {
    var before = state.level;
    state.inspiration += n;
    state.level = AA.levelFor(state.inspiration);
    if (state.level > before) {
      AA.Audio.levelup();
      AA.fxRing(state.player.x, state.player.y, 130, '#ffd98a', 12);
      AA.fxBurst(state.player.x, state.player.y - 30, 34, ['#ffd98a', '#fff3c4', '#9fe3ff'], 260, 4.5);
      var unlocked = AA.SKILLS.filter(function (s) { return s.unlock === state.level; })[0];
      AA.toast(state, 'Designer Lv ' + state.level + (unlocked ? ' — ' + unlocked.name + ' unlocked [' + unlocked.key + ']' : ''));
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 30);
    }
  }
  AA.gainInspiration = gainInspiration;

  AA.UI = {
    dialogue: showDialogue, card: showChapterCard, warning: showWarning,
    toast: AA.toast, gain: gainInspiration,
    save: function (st) { AA.Save.save(st); },
    enterPortal: function (portal) { enterDungeon(portal); }
  };
  AA.damageEnemy = function (st, e, dmg, source) {
    if (e.dead) return;
    if (e.sigil === 'mainframe') {
      if (e.shielded) {
        e.flash = 0.6; AA.Audio.hit();
        AA.fxText(st, e.x, e.y - e.r - 52, 'IMMUNE — DISCONNECT THE 3 NODES', '#9fe3ff');
        return;
      }
      if (e.shieldHp > 0) {
        if (source === 'cyclone' || source === 'shock') {
          e.shieldHp -= dmg; e.flash = 1; AA.Audio.hit();
          AA.fxText(st, e.x, e.y - e.r - 52,
            e.shieldHp > 0 ? 'SHIELD ' + Math.ceil(e.shieldHp) : 'SHIELD BROKEN!', '#9fe3ff');
          AA.fxBurst(e.x, e.y, 14, ['#7fd4e8', '#ffffff'], 280, 4.5);
          if (e.shieldHp <= 0) {
            e.shieldHp = 0; st.shake = Math.max(st.shake, 0.4);
            AA.fxRing(e.x, e.y, 300, '#7fd4e8', 16);
          }
        } else {
          AA.Audio.hit();
          AA.fxText(st, e.x, e.y - e.r - 52, 'SHIELDED — BREAK IT WITH SKILLS (Q/F)', '#9fe3ff');
        }
        return;
      }
    }
    e.hp -= dmg; e.flash = 1;
    if (e.sigil === 'mainframe' && e.hp > 0 && AA.Story) AA.Story.checkBossPhase(st, e);
    AA.Audio.hit();
    AA.fxText(st, e.x, e.y - e.r - 40, String(Math.round(dmg)), '#ffe9b8');
    AA.fxBurst(e.x, e.y, 7, [AA.SIGILS[e.sigil].c1, '#ffffff'], 210, 4);
    if (e.hp > 0) return;
    e.dead = true;
    st.kills[e.sigil] = (st.kills[e.sigil] || 0) + 1;
    AA.Audio.defeat();
    AA.fxBurst(e.x, e.y, e.boss ? 70 : 26,
      [AA.SIGILS[e.sigil].c1, AA.SIGILS[e.sigil].c2, '#ffffff', '#ffd98a'], e.boss ? 420 : 280, 5);
    AA.fxRing(e.x, e.y, e.boss ? 220 : 90, AA.SIGILS[e.sigil].c1, 10);
    AA.fxText(st, e.x, e.y - 56, e.boss ? 'BOSS UNINSTALLED!' : 'uninstalled!', '#9fe8a8');
    gainInspiration(e.xp);
    if (AA.Pets) AA.Pets.gainXp(st, Math.round(e.xp * 0.6));
    if (AA.Equip) AA.Equip.rollDrop(st, e);
    if (AA.Codex) AA.Codex.unlock(st, e.sigil);
    if (e.drop) {
      st.inventory[e.drop] = (st.inventory[e.drop] || 0) + 1;
      AA.fxText(st, e.x, e.y - 30, '+1 ' + AA.ITEMS[e.drop].name, AA.ITEMS[e.drop].color);
    }
    AA.QUESTS.forEach(function (q) {
      var s = st.quests[q.id];
      if (q.type === 'kill' && q.sigil === e.sigil && s && s.status === 'active') s.progress++;
    });
    AA.refreshQuestStates(st);
    if (AA.Story) AA.Story.onKill(st, e);
    if (e.sigil === 'mainframe') { startEndingSequence(e); return; }
    if (st.dungeon) checkDungeonClear();
  };
  function startEndingSequence(boss) {
    state.story.chapter = 7;
    state.story.done = true;
    state.story.glitch = 2.4;
    state.slowmo = 1.5;
    state.flash = 0.95;
    state.shake = 1;
    state.endingT = 1.15;
    state.projectiles = []; state.lasers = [];
    /* every summoned badge powers down with its master */
    state.enemies.forEach(function (en) {
      if (!en.dead && en !== boss) {
        en.dead = true;
        AA.fxBurst(en.x, en.y, 22, [AA.SIGILS[en.sigil].c1, '#ffffff'], 300, 4.5);
      }
    });
    for (var i = 0; i < 5; i++) {
      AA.fxBurst(boss.x + (Math.random() - 0.5) * 240, boss.y + (Math.random() - 0.5) * 200,
        60, ['#ff4d6d', '#ffd98a', '#9fe3ff', '#ffffff'], 520, 6);
      AA.fxRing(boss.x, boss.y, 260 + i * 110, i % 2 ? '#ffd98a' : '#ff4d6d', 14);
    }
    showWarning('★ THE MAINFRAME HAS BEEN UNINSTALLED ★');
    if (AA.Mounts) AA.Mounts.checkUnlocks(state);
    AA.Audio.levelup();
  }

  AA.onPlayerDown = function (st) {
    AA.Audio.defeat();
    if (st.dungeon) {
      var def = st.dungeon.def;
      exitDungeon(false);
      st.player.hp = st.player.maxHp;
      AA.toast(st, def.id === 'mainframe'
        ? 'THE MAINFRAME reboots you outside its core. The nodes reset — retry, designer.'
        : 'Out-generated! You wake up outside ' + def.name + '. Retry anytime.');
    } else if (st.worldId && st.worldId !== 'real') {
      var wsp = AA.WORLDS[st.worldId].spawn;
      st.player.x = wsp.x; st.player.y = wsp.y;
      st.player.hp = st.player.maxHp;
      AA.toast(st, 'Out-generated! You reboot at the ' + AA.WORLDS[st.worldId].name + ' gate.');
    } else {
      st.player.x = AA.WORLD.spawn.x; st.player.y = AA.WORLD.spawn.y;
      st.player.hp = st.player.maxHp;
      AA.toast(st, 'Out-generated! You wake up at Atelier Plaza.');
    }
    st.player.vx = st.player.vy = 0;
    snapCamera();
  };

  /* ---------------- dungeons ---------------- */
  function enterDungeon(portal) {
    var def = AA.DUNGEONS[portal.id];
    state.dungeon = {
      def: def, portal: portal, timeLeft: def.timer || 0,
      collectibles: (def.collectibles || []).map(function (c) {
        return { item: c.item, x: c.x, y: c.y, taken: false };
      }),
      nodes: (def.nodes || []).map(function (n) { return { x: n.x, y: n.y, off: false }; }),
      cleared: false
    };
    state.projectiles = []; state.lasers = [];
    state.enemies = def.spawns.map(function (s) {
      var en = AA.makeEnemy(s.sigil, s.x, s.y, s.hp || 0);
      if (s.hp) en.boss = false;              /* elite, not a boss */
      return en;
    });
    var bossEnemy = AA.makeEnemy(def.boss.sigil, def.boss.x, def.boss.y, def.boss.hp);
    if (def.id === 'mainframe') {
      bossEnemy.shielded = true;
      bossEnemy.shieldHp = 0;
      bossEnemy.ai = { phase: 1, summonT: 7, shotT: 3.5, laserT: 4, spiralA: 0, summonIdx: 0 };
      state.story.bossSeen = true;
    }
    state.enemies.push(bossEnemy);
    state.player.riding = false;
    state.player.x = def.spawn.x; state.player.y = def.spawn.y;
    state.player.vx = state.player.vy = 0;
    snapCamera();
    AA.Audio.quest();
    AA.toast(state, def.id === 'mainframe'
      ? '★ THE MAINFRAME CORE — disconnect 3 data nodes, then destroy the mastermind!'
      : def.name + (def.timer ? ' — clear it in ' + def.timer + 's!' : ' — defeat the boss!'));
    updateDungeonHud();
  }
  function exitDungeon(completed) {
    var portal = state.dungeon.portal;
    state.dungeon = null;
    state.projectiles = []; state.lasers = [];
    state.enemies = [];
    AA.SPAWNS.forEach(function (sp) {
      var sn = AA.snapWalkable(sp[1], sp[2], 20);
      state.enemies.push(AA.makeEnemy(sp[0], sn.x, sn.y));
    });
    var land = AA.snapWalkable(portal.x, portal.y + 86, 16);
    state.player.x = land.x; state.player.y = land.y;
    state.player.vx = state.player.vy = 0;
    snapCamera();
    updateDungeonHud();
    if (completed) AA.Save.save(state);
  }
  function dungeonProgress() {
    var total = state.enemies.length;
    var dead = state.enemies.filter(function (e) { return e.dead; }).length;
    var boss = state.enemies[state.enemies.length - 1];
    return { dead: dead, total: total, boss: boss };
  }
  function checkDungeonClear() {
    if (!state.dungeon || state.dungeon.cleared) return;
    if (state.dungeon.def.id === 'mainframe') { updateDungeonHud(); return; }
    var p = dungeonProgress();
    var collectLeft = state.dungeon.collectibles.filter(function (c) { return !c.taken; }).length;
    if (p.boss.dead && p.dead >= p.total - 2 && collectLeft === 0) {
      state.dungeon.cleared = true;
      var def = state.dungeon.def;
      var first = !state.dungeonsDone[def.id];
      state.dungeonsDone[def.id] = true;
      gainInspiration(def.reward.inspiration);
      Object.keys(def.reward.items).forEach(function (k) {
        state.inventory[k] = (state.inventory[k] || 0) + def.reward.items[k];
      });
      AA.QUESTS.forEach(function (q) {
        var s = state.quests[q.id];
        if (q.type === 'dungeon' && q.dungeon === def.id && s && s.status === 'active') s.progress = q.need;
      });
      AA.refreshQuestStates(state);
      AA.Audio.levelup();
      AA.toast(state, 'Dungeon cleared! Reward: ' + def.reward.label + (first ? '' : ' (repeat)'));
      if (AA.Mounts) AA.Mounts.checkUnlocks(state);
      setTimeout(function () { if (state.dungeon && state.dungeon.cleared) exitDungeon(true); }, 2600);
    }
    updateDungeonHud();
  }
  var bossBar = document.getElementById('bossBar');
  var bossName = document.getElementById('bossName');
  var bossFill = document.getElementById('bossFill');
  var dungeonInfo = document.getElementById('dungeonInfo');
  function updateDungeonHud() {
    if (!state.dungeon) {
      bossBar.classList.remove('show');
      dungeonInfo.classList.remove('show');
      return;
    }
    var def = state.dungeon.def, p = dungeonProgress();
    bossName.textContent = def.id === 'mainframe' && p.boss.ai
      ? def.boss.name + ' · Phase ' + p.boss.ai.phase + ' / 3' +
        (p.boss.shielded ? ' · SHIELDED' : p.boss.shieldHp > 0 ? ' · Shield ' + Math.ceil(p.boss.shieldHp) : '')
      : def.boss.name;
    bossFill.style.width = Math.max(0, p.boss.hp / p.boss.maxHp * 100) + '%';
    bossBar.classList.add('show');
    var collectLeft = state.dungeon.collectibles.filter(function (c) { return !c.taken; }).length;
    var nodesOff = (state.dungeon.nodes || []).filter(function (n) { return n.off; }).length;
    dungeonInfo.textContent = def.id === 'mainframe'
      ? '★ ' + def.name + ' · Data nodes ' + nodesOff + ' / 3' +
        (nodesOff < 3 ? ' · Boss shielded' : ' · DESTROY THE MAINFRAME') +
        ' · Exit at the green mat (E)'
      : def.name + ' · Badges uninstalled ' + p.dead + ' / ' + p.total +
      (collectLeft ? ' · Swatches left ' + collectLeft : '') +
      (def.timer ? ' · ⏱ ' + Math.ceil(state.dungeon.timeLeft) + 's' : '') +
      ' · Exit at the green mat (E)';
    dungeonInfo.classList.add('show');
  }

  /* ---------------- interaction ---------------- */
  function nearestNPC() {
    if (state.dungeon) return null;
    var best = null, bd = 92;
    G.npcs.forEach(function (npc) {
      var d = Math.hypot(state.player.x - npc.x, state.player.y - npc.y);
      if (d < bd) { bd = d; best = npc; }
    });
    return best;
  }
  function interact() {
    if (state.dialogue) { advanceDialogue(); return; }
    if (AA.Story && AA.Story.interact(state)) return;
    if (state.dungeon) {
      var def = state.dungeon.def;
      if (Math.hypot(state.player.x - def.exit.x, state.player.y - def.exit.y) < 86) {
        exitDungeon(false);
        AA.toast(state, 'Left the dungeon. It resets — retry anytime.');
      }
      return;
    }
    var chest = AA.Equip.chestAt(state);
    if (chest) { AA.Equip.openChest(state, chest); AA.Save.save(state); return; }
    var wportal = AA.Worlds.portalAt(state);
    if (wportal) { AA.Worlds.travel(state, wportal, snapCamera); return; }
    if (AA.Pets.interactWild(state)) { AA.Save.save(state); return; }
    if ((state.worldId || 'real') !== 'real') return;
    for (var fi = 0; fi < (G.fastTravel || []).length; fi++) {
      var ft = G.fastTravel[fi];
      if (Math.hypot(state.player.x - ft.x, state.player.y - ft.y) < 110) {
        openTravelMenu(ft);
        return;
      }
    }
    for (var i = 0; i < G.portals.length; i++) {
      var p = G.portals[i];
      if (Math.hypot(state.player.x - p.x, state.player.y - (p.y + 30)) < 120) {
        enterDungeon(p);
        return;
      }
    }
    var npc = nearestNPC();
    if (!npc) return;
    var q = null;
    AA.QUESTS.forEach(function (cand) {
      if (cand.npc !== npc.id) return;
      var s = state.quests[cand.id];
      if (s.status === 'ready' || s.status === 'active' || s.status === 'new') q = q || cand;
      if (s.status === 'ready') q = cand;
    });
    if (!q) {
      showDialogue(npc.name + ' · ' + npc.role,
        ['The continent feels human again, thanks to you.']);
      return;
    }
    var s = state.quests[q.id];
    if (s.status === 'new') {
      showDialogue(npc.name + ' · ' + npc.role, q.intro, function () {
        s.status = 'active';
        AA.Audio.quest();
        AA.toast(state, 'Commission accepted: ' + q.title);
        AA.refreshQuestStates(state);
      });
    } else if (s.status === 'ready') {
      showDialogue(npc.name + ' · ' + npc.role, q.done, function () {
        s.status = 'done';
        if (q.type === 'collect') state.inventory[q.item] -= q.need;
        gainInspiration(q.reward.inspiration);
        Object.keys(q.reward.items || {}).forEach(function (k) {
          state.inventory[k] = (state.inventory[k] || 0) + q.reward.items[k];
        });
        if (q.decor && state.decorations.indexOf(q.decor) < 0) state.decorations.push(q.decor);
        AA.Audio.quest();
        AA.toast(state, 'Commission complete! New plaza furniture unlocked.');
        AA.Save.save(state);
      });
    } else {
      showDialogue(npc.name + ' · ' + npc.role,
        [q.title + ' — progress ' + AA.questProgressText(state, q) + ' (' + q.where + ').']);
    }
  }

  /* ---------------- fast travel ---------------- */
  function openTravelMenu(from) {
    var dests = (G.fastTravel || []).filter(function (ft) {
      return state.discovered[ft.id] && ft.id !== from.id;
    });
    if (!dests.length) {
      showDialogue('✦ Travel Signpost · ' + from.name,
        ['Fast travel unlocked here. Discover other signposts on foot (or by e-scooter, V) and they will appear in this menu.']);
      return;
    }
    state.travelMenu = dests;
    var lines = ['Where to, designer? Press a number key:'];
    dests.forEach(function (ft, i) {
      lines.push((i + 1) + '. ✦ ' + ft.name);
    });
    lines.push('Press E to stay here.');
    showDialogue('✦ Fast Travel · from ' + from.name, [lines.join('\n')]);
  }
  function doTravel(ft) {
    state.travelMenu = null;
    state.dialogue = null;
    dlgEl.classList.remove('show');
    AA.fxBurst(state.player.x, state.player.y - 20, 30, ['#ffd98a', '#9fe3ff', '#ffffff'], 300, 4.5);
    var land = AA.snapWalkable(ft.x, ft.y + 70, 16);
    state.player.x = land.x; state.player.y = land.y;
    state.player.vx = state.player.vy = 0;
    snapCamera();
    AA.fxRing(ft.x, ft.y + 40, 150, '#ffd98a', 12);
    AA.Audio.quest();
    AA.toast(state, '✦ Arrived: ' + ft.name);
    AA.Save.save(state);
  }

  /* ---------------- input ---------------- */
  var keys = {};
  window.addEventListener('keydown', function (ev) {
    var k = ev.key.toLowerCase();
    if (k === 'tab') {
      ev.preventDefault();
      if (state.mode === 'play' && !state.dungeon && !state.panel) toggleBigMap();
      return;
    }
    keys[k] = true;
    if (state.mode !== 'play') return;
    if (state.panel) {
      if (k === 'escape' || k === state.panelKey) { closePanel(); return; }
      var handled = false;
      if (state.panel === 'equip') handled = AA.Equip.panelKey(state, k);
      else if (state.panel === 'pets') handled = AA.Pets.panelKey(state, k, ev.shiftKey);
      else if (state.panel === 'mounts') handled = AA.Mounts.panelKey(state, k);
      if (handled) { refreshPanel(); AA.Save.save(state); }
      return;
    }
    if (k === 'b') { openPanel('equip', 'b'); return; }
    if (k === 't') { openPanel('pets', 't'); return; }
    if (k === 'm') { openPanel('mounts', 'm'); return; }
    if (k === 'l') { openPanel('codex', 'l'); return; }
    if (state.travelMenu && /^[1-9]$/.test(k)) {
      var dest = state.travelMenu[parseInt(k, 10) - 1];
      if (dest) { doTravel(dest); return; }
    }
    if (k === 'e') { if (state.travelMenu) state.travelMenu = null; interact(); }
    else if (k === 'v' && !state.dungeon && !state.dialogue) {
      state.player.riding = !state.player.riding;
      AA.Audio.click();
      var mnt = AA.Mounts.active(state);
      AA.toast(state, state.player.riding
        ? mnt.icon + ' ' + mnt.name + ' summoned — Shift to boost!'
        : mnt.icon + ' ' + mnt.name + ' dismissed.');
    }
    else if (k === ' ' || k === 'j') { ev.preventDefault(); attack(); }
    else if (k === 'q' || k === '1') AA.castSkill(state, 0);
    else if (k === 'r' || k === '2') AA.castSkill(state, 1);
    else if (k === 'f' || k === '3') AA.castSkill(state, 2);
    else if (k === 'n') AA.toast(state, AA.Audio.toggle() ? 'Sound off' : 'Sound on');
    else if (k === 'p' || k === 'escape') {
      if (state.bigmap) toggleBigMap();
      else {
        state.paused = !state.paused;
        document.getElementById('pauseScreen').classList.toggle('show', state.paused);
      }
    }
  });
  window.addEventListener('keyup', function (ev) { keys[ev.key.toLowerCase()] = false; });
  window.addEventListener('blur', function () { keys = {}; });  /* no stuck keys */
  canvas.addEventListener('pointerdown', function () {
    if (state.mode === 'play') attack();
  });

  var sysPanelEl = document.getElementById('sysPanel');
  function refreshPanel() {
    if (!state.panel) return;
    sysPanelEl.innerHTML = state.panel === 'equip' ? AA.Equip.panelHtml(state)
      : state.panel === 'pets' ? AA.Pets.panelHtml(state)
      : state.panel === 'mounts' ? AA.Mounts.panelHtml(state)
      : AA.Codex.panelHtml(state);
  }
  function openPanel(name, key) {
    state.panel = name; state.panelKey = key;
    sysPanelEl.classList.add('show');
    refreshPanel();
    AA.Audio.click();
  }
  function closePanel() {
    state.panel = null;
    sysPanelEl.classList.remove('show');
  }
  AA.openPanel = openPanel; AA.closePanel = closePanel;

  var bigmapEl = document.getElementById('bigmap');
  function toggleBigMap() {
    state.bigmap = !state.bigmap;
    bigmapEl.classList.toggle('show', state.bigmap);
    if (state.bigmap) {
      document.getElementById('bigmapTitle').textContent =
        state.worldId === 'cyber' ? '⬡ Cyberspace' : state.worldId === 'dream' ? '☾ Memory Dream' : 'Atelier Continent';
      if (state.worldId && state.worldId !== 'real')
        AA.Worlds.drawMinimap(document.getElementById('bigmapCanvas'), state);
      else AA.drawBigMap(document.getElementById('bigmapCanvas'), state);
    }
  }

  function attack() {
    var p = state.player;
    if (state.dialogue || p.attackCd > 0) return;
    p.attackCd = 0.34; p.attackT = 0.28;
    AA.Audio.swing();
    var eq = AA.Equip.stats(state);
    var crit = Math.random() * 100 < eq.crit;
    var dmg = (22 + state.level * 5 + eq.atk) * (crit ? 1.8 : 1);
    if (crit) AA.fxText(state, p.x, p.y - 78, 'CRIT!', '#ffd740');
    state.enemies.forEach(function (e) {
      if (e.dead) return;
      var dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      var angDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - p.angle),
                                       Math.cos(Math.atan2(dy, dx) - p.angle)));
      if (d < 96 + e.r && angDiff < 1.25) {
        e.vx += (dx / (d || 1)) * 330; e.vy += (dy / (d || 1)) * 330;
        AA.damageEnemy(state, e, dmg, 'melee');
      }
    });
  }

  /* ---------------- camera (critically-damped, no jitter) ---------------- */
  var camVel = { x: 0, y: 0 };
  function mapSize() {
    return AA.Worlds.size(state);
  }
  function snapCamera() {
    var m = mapSize(), p = state.player;
    state.camera.x = Math.max(0, Math.min(Math.max(0, m.w - vw), p.x - vw / 2));
    state.camera.y = Math.max(0, Math.min(Math.max(0, m.h - vh), p.y - vh / 2));
    camVel.x = camVel.y = 0;
  }
  function updateCamera(dt) {
    var m = mapSize(), p = state.player;
    var lead = 42;
    var tx = p.x + Math.cos(p.angle) * lead * (p.moving ? 1 : 0.3) - vw / 2;
    var ty = p.y + Math.sin(p.angle) * lead * (p.moving ? 1 : 0.3) - vh / 2;
    tx = Math.max(0, Math.min(Math.max(0, m.w - vw), tx));
    ty = Math.max(0, Math.min(Math.max(0, m.h - vh), ty));
    var omega = 5.2, exp = Math.exp(-omega * dt);
    ['x', 'y'].forEach(function (axis) {
      var target = axis === 'x' ? tx : ty;
      var change = state.camera[axis] - target;
      var temp = (camVel[axis] + omega * change) * dt;
      camVel[axis] = (camVel[axis] - omega * temp) * exp;
      state.camera[axis] = target + (change + temp) * exp;
    });
  }

  /* ---------------- simulation step ---------------- */
  function step(dt) {
    var p = state.player;
    state.playSeconds += dt;
    state.shake = Math.max(0, state.shake - dt * 1.8);
    for (var i = 0; i < 3; i++) state.skillCd[i] = Math.max(0, state.skillCd[i] - dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.attackT = Math.max(0, p.attackT - dt);
    p.iframes = Math.max(0, p.iframes - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.dashT = Math.max(0, p.dashT - dt);

    var ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    var iy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    var len = Math.hypot(ix, iy);
    state.inputAngle = len > 0 ? Math.atan2(iy, ix) : null;
    if (!state.dialogue && len > 0) {
      ix /= len; iy /= len;
      p.angle = Math.atan2(iy, ix);
      p.face = ix !== 0 ? (ix > 0 ? 1 : -1) : p.face;
    }
    var sprint = keys.shift ? 1.52 : 1;
    var ride = (p.riding && !state.dungeon) ? AA.Mounts.speedMult(state) : 1;
    var speed = 252 * sprint * ride * (1 + AA.Equip.stats(state).spd / 100);
    var accel = 1 - Math.exp(-11 * dt);
    if (p.dashT > 0) {
      AA.fxGhost(p.x, p.y, p.face);
      p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
    } else if (!state.dialogue) {
      p.vx += (ix * speed - p.vx) * accel;
      p.vy += (iy * speed - p.vy) * accel;
    } else {
      p.vx *= Math.pow(0.0001, dt); p.vy *= Math.pow(0.0001, dt);
    }
    /* v7.1 movement solver: smaller actor radius, sub-stepped motion
       (mounts move ~24px/step and used to tunnel into colliders and
       wedge), axis-separated sliding that keeps tangential velocity,
       and push-out recovery if embedded. Diagonal input is normalised
       above, so diagonal speed equals straight-line speed. */
    var RAD = 13;
    if (!state.dungeon && (state.worldId || 'real') === 'real' && AA.pushOut) {
      var push = AA.pushOut(p.x, p.y, RAD);
      if (push.x || push.y) { p.x += push.x; p.y += push.y; }
    }
    var mx = p.vx * dt, my = p.vy * dt;
    var sub = Math.max(1, Math.ceil(Math.max(Math.abs(mx), Math.abs(my)) / 6));
    var sx = mx / sub, sy = my / sub, blockedX = false, blockedY = false;
    var stuck = !walkable(p.x, p.y, RAD);   /* embedded: allow escape moves */
    for (var si = 0; si < sub; si++) {
      if (stuck || walkable(p.x + sx, p.y + sy, RAD)) { p.x += sx; p.y += sy; }
      else if (walkable(p.x + sx, p.y, RAD)) { p.x += sx; blockedY = true; }
      else if (walkable(p.x, p.y + sy, RAD)) { p.y += sy; blockedX = true; }
      else {
        /* Convex-corner wedge: diagonal input into a building corner
           blocks both axes. Slide tangentially around the corner. */
        var slid = false, rots = [0.785, -0.785, 1.571, -1.571];
        for (var ri = 0; ri < rots.length && !slid; ri++) {
          var ca = Math.cos(rots[ri]), sa = Math.sin(rots[ri]);
          var tx = sx * ca - sy * sa, ty = sx * sa + sy * ca;
          if (walkable(p.x + tx, p.y + ty, RAD)) { p.x += tx; p.y += ty; slid = true; }
        }
        if (!slid) { blockedX = blockedY = true; break; }
      }
      if (stuck && walkable(p.x, p.y, RAD)) stuck = false;
    }
    if (blockedX) p.vx = 0;
    if (blockedY) p.vy = 0;
    p.moving = Math.hypot(p.vx, p.vy) > 34;
    if (p.moving) p.walkPhase += dt * (keys.shift ? 13 : 9.5);
    if (p.riding && p.moving && !state.dungeon) {          /* glow trail */
      state.trailT -= dt;
      if (state.trailT <= 0) {
        state.trailT = 0.045;
        AA.fxBurst(p.x - Math.cos(p.angle) * 26, p.y + 18 - Math.sin(p.angle) * 10,
          2, AA.Mounts.active(state).trail, 60, 3.2);
      }
    }
    if (!state.dungeon && (state.worldId || 'real') === 'real') {  /* discover signposts */
      (G.fastTravel || []).forEach(function (ft) {
        if (!state.discovered[ft.id] &&
            Math.hypot(p.x - ft.x, p.y - ft.y) < 150) {
          state.discovered[ft.id] = true;
          AA.Audio.quest();
          AA.fxRing(ft.x, ft.y, 130, '#ffd98a', 10);
          AA.toast(state, '✦ Fast travel discovered: ' + ft.name + ' (E at a signpost)');
          AA.Save.save(state);
        }
      });
    }

    state.enemies.forEach(function (e) { AA.updateEnemy(e, dt, state, walkable); });
    if (AA.Pets) AA.Pets.update(state, dt);
    if (AA.Worlds) AA.Worlds.updatePickups(state, dt);
    state.glitchT = Math.max(0, (state.glitchT || 0) - dt);
    state.codexT += dt;
    if (state.codexT > 3) { state.codexT = 0; if (AA.Codex) AA.Codex.scan(state); }
    if (AA.Story) AA.Story.update(state, dt);
    AA.updateFx(dt);
    state.flash = Math.max(0, state.flash - dt * 1.4);
    if (state.endingT > 0) {
      state.endingT -= dt;
      if (state.endingT <= 0) {
        if (state.dungeon) exitDungeon(true);
        state.player.x = AA.WORLD.spawn.x; state.player.y = AA.WORLD.spawn.y;
        state.player.hp = state.player.maxHp;
        snapCamera();
        showEnding();
        AA.Save.save(state);
      }
    }

    /* pickups */
    if (!state.dungeon && (state.worldId || 'real') === 'real') {
      G.materialNodes.forEach(function (n) {
        if (!n.taken && Math.hypot(p.x - n.x, p.y - n.y) < 44) {
          n.taken = true;
          state.inventory[n.item]++;
          AA.Audio.pickup();
          AA.fxText(state, n.x, n.y - 34, '+1 ' + AA.ITEMS[n.item].name, AA.ITEMS[n.item].color);
          AA.fxBurst(n.x, n.y, 12, AA.ITEMS[n.item].color, 160, 4);
          AA.refreshQuestStates(state);
          setTimeout(function () { n.taken = false; }, 45000);
        }
      });
    } else if (state.dungeon) {
      state.dungeon.collectibles.forEach(function (c) {
        if (!c.taken && Math.hypot(p.x - c.x, p.y - c.y) < 46) {
          c.taken = true;
          state.inventory[c.item]++;
          AA.Audio.pickup();
          AA.fxText(state, c.x, c.y - 36, 'Swatch: ' + AA.ITEMS[c.item].name, AA.ITEMS[c.item].color);
          checkDungeonClear();
        }
      });
      if (state.dungeon.def.timer && !state.dungeon.cleared) {
        state.dungeon.timeLeft -= dt;
        if (state.dungeon.timeLeft <= 0) {
          var def = state.dungeon.def;
          exitDungeon(false);
          AA.toast(state, 'Time up! The badges re-lock ' + def.name + '. Retry anytime.');
        }
      }
      updateDungeonHud();
    }

    updateCamera(dt);
    state.saveT += dt;
    if (state.saveT > 12) { state.saveT = 0; AA.Save.save(state); }
  }

  /* ---------------- HUD (throttled) ---------------- */
  var el = {};
  ['hpFill', 'hpText', 'inspFill', 'inspText', 'levelLabel', 'inv', 'questList', 'zoneLabel']
    .forEach(function (id) { el[id] = document.getElementById(id); });
  var minimap = document.getElementById('minimap');
  var skillEls = [];
  (function buildSkillbar() {
    var bar = document.getElementById('skillbar');
    AA.SKILLS.forEach(function (sk, i) {
      var d = document.createElement('div');
      d.className = 'skill';
      d.title = sk.name;
      d.innerHTML = sk.icon + '<span class="key">' + sk.key + '</span>' +
        '<div class="cd"></div><div class="cdnum"></div><span class="lock"></span>';
      bar.appendChild(d);
      skillEls.push({ root: d, cd: d.querySelector('.cd'), num: d.querySelector('.cdnum'), lock: d.querySelector('.lock') });
    });
  })();

  function updateHud() {
    var p = state.player;
    el.hpFill.style.width = Math.max(0, p.hp / p.maxHp * 100) + '%';
    el.hpText.textContent = Math.ceil(p.hp) + ' / ' + p.maxHp;
    var cur = AA.inspirationForLevel(state.level);
    var next = AA.inspirationForLevel(state.level + 1);
    el.inspFill.style.width = Math.min(100, (state.inspiration - cur) / (next - cur) * 100) + '%';
    el.inspText.textContent = state.inspiration + ' · Lv ' + state.level;
    el.levelLabel.textContent = 'Interior Designer · Lv ' + state.level;
    el.inv.innerHTML = Object.keys(AA.ITEMS).map(function (k) {
      return '<span class="chip"><span class="dot" style="background:' + AA.ITEMS[k].color +
        '"></span>' + AA.ITEMS[k].name + ' ' + (state.inventory[k] || 0) + '</span>';
    }).join('');
    var active = AA.QUESTS.filter(function (q) {
      var s = state.quests[q.id];
      return s.status === 'active' || s.status === 'ready';
    });
    var mainHtml = '';
    if (AA.Story && state.story) {
      var obj = AA.Story.objective(state);
      mainHtml = '<div class="q mainq"><span class="mt">★ Ch.' +
        Math.min(6, obj.chapter) + ' ' + obj.title + '</span>' +
        (obj.progress ? ' <span class="prog">' + obj.progress + '</span>' : '') +
        '<br><span class="where">' + obj.text + '</span></div>';
    }
    el.questList.innerHTML = mainHtml + (active.length ? active.map(function (q) {
      var s = state.quests[q.id];
      return '<div class="q">' + q.title + ' <span class="prog">' +
        (s.status === 'ready' ? '✓ return' : AA.questProgressText(state, q)) +
        '</span><br><span class="where">' + q.where + '</span></div>';
    }).join('') : '<div class="empty">Find a <b>!</b> over a client to take a commission, or enter a ◆ dungeon.</div>');
    el.zoneLabel.textContent = state.dungeon ? state.dungeon.def.name
      : AA.Worlds.zoneName(state);
    AA.SKILLS.forEach(function (sk, i) {
      var s = skillEls[i], locked = state.level < sk.unlock, cd = state.skillCd[i];
      s.root.classList.toggle('locked', locked);
      s.root.classList.toggle('ready', !locked && cd <= 0);
      s.cd.style.height = cd > 0 ? (cd / sk.cd * 100) + '%' : '0%';
      s.num.textContent = cd > 0 ? Math.ceil(cd) : '';
      s.lock.textContent = locked ? 'Lv ' + sk.unlock : '';
    });
    if (performance.now() > state.toastUntil) toastEl.classList.remove('show');
  }

  /* ---------------- title / scenes ---------------- */
  function startGame(loadSave) {
    AA.Audio.init(); AA.Audio.click();
    if (loadSave) AA.Save.load(state);
    state.mode = 'play';
    document.getElementById('startScreen').classList.add('hide');
    document.getElementById('hud').classList.add('on');
    AA.Equip.syncHp(state);
    snapCamera();
    updateHud();
    if (!state.dungeon && state.worldId && state.worldId !== 'real')
      AA.Worlds.drawMinimap(minimap, state);
    else AA.drawMinimap(minimap, state);
    if (AA.Story && state.story && !state.story.done) {
      var ch = AA.STORY_CHAPTERS[Math.min(6, state.story.chapter) - 1];
      if (ch) showChapterCard('Chapter ' + ch.n, ch.title, ch.card);
    }
  }
  document.getElementById('startBtn').addEventListener('click', function () {
    AA.Save.clear();
    var keep = state.mode;
    state = freshState(); AA.state = state;
    startGame(false);
    AA.toast(state, '★ Main quest: uninstall 5 badge monsters. Talk to Odette (!) for commissions.');
  });
  var contBtn = document.getElementById('continueBtn');
  if (AA.Save.has()) contBtn.style.display = '';
  contBtn.addEventListener('click', function () { startGame(true); });

  /* ?scene= screenshot staging */
  var scene = (location.search.match(/scene=([a-z]+)/) || [])[1];
  if (scene) {
    state.inspiration = 420; state.level = AA.levelFor(420);
    state.decorations = ['rug', 'lamp', 'shelf', 'sofa', 'plantwall'];
    Object.keys(AA.ITEMS).forEach(function (k) { state.inventory[k] = 3; });
    state.quests.stolen.status = 'active'; state.quests.stolen.progress = 1;
    state.quests.showhome.status = 'active';
    var place = function (x, y, ang) {
      state.player.x = x; state.player.y = y; state.player.angle = ang || 0;
    };
    if (scene === 'cover') {
      /* v7 cover shot: plaza town + hero on sofa mount + pet + badge monsters */
      place(2140, 1660, -0.45);
      state.mounts.owned = ['scooter', 'moto', 'sofa', 'dragon'];
      state.mounts.active = 'sofa';
      state.player.riding = true;
      state.pets.owned.pixelcat = { level: 11, xp: 0, bond: 95 };
      state.pets.active = 'pixelcat';
      state.petPos = { x: 2020, y: 1760, atkCd: 0, healCd: 0 };
      state.story.chapter = 3;
      var spots = [[2380, 1500], [2520, 1620], [2300, 1780], [1960, 1460]];
      state.enemies.forEach(function (e, i) {
        if (i < spots.length) { e.x = spots[i][0]; e.y = spots[i][1]; e.dead = false; }
      });
    }
    else if (scene === 'world') place(1980, 1690, -0.4);
    else if (scene === 'modern') place(880, 920, -1.2);
    else if (scene === 'wabi') place(3560, 880, -1.4);
    else if (scene === 'retro') place(820, 2560, -0.6);
    else if (scene === 'fern') place(3600, 2560, -1.1);
    else if (scene === 'sakura') place(6400, 1250, -1.2);
    else if (scene === 'volcano') place(7580, 2600, -0.5);
    else if (scene === 'harbor') place(7650, 5350, -0.9);
    else if (scene === 'onsen') place(5700, 4550, -1.0);
    else if (scene === 'oasis') place(1500, 5450, -0.7);
    else if (scene === 'wetland') place(3400, 5000, -0.8);
    else if (scene === 'scooter') {
      place(5200, 1400, 0.25);
      state.player.riding = true;
      state.discovered = { plaza: true, sakura: true, harbor: true, onsen: true, oasis: true };
    }
    else if (scene === 'combat') {
      place(1960, 1300, -0.8);
      state.player.attackT = 0.2;
    } else if (scene === 'skills') {
      place(2200, 1760, -0.5);
      setTimeout(function () { AA.castSkill(state, 0); AA.castSkill(state, 2); }, 350);
    } else if (scene === 'dialogue') {
      place(2100, 1760, 2.6);
      setTimeout(function () {
        showDialogue('Odette · Client',
          ['Nodulix generated my living room in four seconds — six sofas, no door.']);
      }, 300);
    } else if (scene === 'dungeon' || scene === 'boss') {
      startGame(false);
      enterDungeon(G.portals[0]);
      if (scene === 'boss') { state.player.x = 1240; state.player.y = 620; }
      else { state.player.x = 760; state.player.y = 800; }
      snapCamera();
    } else if (scene === 'mainframe') {
      state.story.chapter = 6; state.story.revealed = true;
      startGame(false);
      enterDungeon(AA.STORY_PORTAL);
      state.dungeon.nodes.forEach(function (n) { n.off = true; });
      var mfBoss = state.enemies[state.enemies.length - 1];
      mfBoss.shielded = false;
      mfBoss.hp = mfBoss.maxHp * 0.55;          /* phase 2, shield up */
      if (AA.Story) AA.Story.checkBossPhase(state, mfBoss);
      state.player.x = 900; state.player.y = 560; state.player.angle = -Math.PI / 2;
      snapCamera();
    } else if (scene === 'ending') {
      state.story.chapter = 7; state.story.done = true; state.story.revealed = true;
      state.playSeconds = 1873; state.kills = { nodulix: 14, emberbyte: 11, duolume: 9, abyssalune: 6, loopbyte: 8, vantix: 7, mainframe: 1 };
      AA.QUESTS.forEach(function (q, qi) { if (qi < 5) state.quests[q.id].status = 'done'; });
      place(2200, 1740, -0.4);
      setTimeout(function () { showEnding(); }, 250);
    } else if (scene === 'cyber' || scene === 'cyberspace') {
      state.worldId = 'cyber';
      state.enemies = AA.Worlds.spawnEnemies(state, 'cyber');
      place(1500, 1150, -0.5);
      state.pets.owned.minibot = { level: 6, xp: 0, bond: 60 };
      state.pets.active = 'minibot';
    } else if (scene === 'dream') {
      state.worldId = 'dream';
      state.enemies = AA.Worlds.spawnEnemies(state, 'dream');
      place(1650, 1500, -0.6);
      state.pets.owned.datasprite = { level: 11, xp: 0, bond: 90 };
      state.pets.active = 'datasprite';
    } else if (scene === 'pet') {
      place(2300, 1500, -0.5);
      state.pets.owned.pixelcat = { level: 11, xp: 0, bond: 95 };
      state.pets.owned.mechbird = { level: 6, xp: 0, bond: 60 };
      state.pets.active = 'pixelcat';
      setTimeout(function () { openPanel('pets', 't'); }, 350);
    } else if (scene === 'mount') {
      place(2500, 1600, 0.2);
      state.mounts.owned = ['scooter', 'moto', 'sofa', 'dragon'];
      state.mounts.active = 'sofa';
      state.player.riding = true;
    } else if (scene === 'equip') {
      place(2200, 1600, -0.4);
      state.pixels = 320;
      state.equip.bag = ['neonRuler', 'nanoCoat', 'dreamLocket'];
      state.equip.worn.weapon = 'laserTape';
      setTimeout(function () { openPanel('equip', 'b'); }, 350);
    } else if (scene === 'codex') {
      place(2200, 1600, -0.4);
      ['mainframe', 'nodulix', 'cyberspace', 'dream', 'pets'].forEach(function (id) {
        state.codex.unlocked[id] = true;
      });
      setTimeout(function () { openPanel('codex', 'l'); }, 350);
    } else if (scene === 'map') {
      place(2200, 1760, -0.5);
      setTimeout(function () { if (!state.bigmap) toggleBigMap(); }, 350);
    }
    if (state.mode !== 'play') startGame(false);
    snapCamera();
  } else {
    /* title backdrop: slow pan across the continent */
    state.player.x = 1900; state.player.y = 1500;
    snapCamera();
  }

  /* ---------------- main loop: fixed-step sim, decoupled render ------- */
  var STEP = 1 / 60, acc = 0, last = performance.now(), titleT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    var t = now / 1000;
    if (state.mode === 'play' && !state.paused && !state.bigmap && !state.panel) {
      if (state.slowmo > 0) { state.slowmo -= dt; acc += dt * 0.22; }
      else acc += dt;
      var steps = 0;
      while (acc >= STEP && steps < 5) { step(STEP); acc -= STEP; steps++; }
      if (steps === 5) acc = 0;               /* drop backlog, never spiral */
      state.hudT += dt; state.mapT += dt;
      if (state.hudT > 0.1) { state.hudT = 0; updateHud(); }
      if (state.mapT > 0.09) {
        state.mapT = 0;
        if (!state.dungeon && state.worldId && state.worldId !== 'real')
          AA.Worlds.drawMinimap(minimap, state);
        else AA.drawMinimap(minimap, state);
      }
    } else if (state.mode === 'title') {
      titleT += dt;
      state.camera.x = Math.max(0, Math.min(AA.WORLD.w - vw, 1750 + Math.sin(titleT * 0.07) * 520 - vw / 2));
      state.camera.y = Math.max(0, Math.min(AA.WORLD.h - vh, 1450 + Math.cos(titleT * 0.05) * 300 - vh / 2));
      AA.updateFx(dt);
    }
    /* v6 cyber-pixel pipeline: render at half res, upscale pixelated */
    var PIX = 0.5;
    if (!frame.off) frame.off = document.createElement('canvas');
    var off = frame.off;
    var ow = Math.max(2, Math.round(vw * PIX)), oh = Math.max(2, Math.round(vh * PIX));
    if (off.width !== ow || off.height !== oh) { off.width = ow; off.height = oh; }
    var octx = off.getContext('2d');
    octx.setTransform(PIX, 0, 0, PIX, 0, 0);
    AA.drawScene(octx, state, vw, vh, t);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, vw, vh);
    if (state.glitchT > 0) {
      var ga = Math.min(0.65, state.glitchT);
      for (var gi = 0; gi < 22; gi++) {
        ctx.fillStyle = gi % 3 ? 'rgba(255,46,166,' + ga + ')' : 'rgba(0,229,255,' + ga + ')';
        ctx.fillRect(((gi * 271 + t * 1400) % (vw + 300)) - 150,
          ((Math.sin(t * 53 + gi * 97) * 0.5 + 0.5) * vh) | 0, 160 + (gi % 5) * 90, 4 + (gi % 3) * 5);
      }
    }
  }
  requestAnimationFrame(frame);

  /* hooks for headless tests */
  AA.test = {
    state: function () { return state; },
    step: step, enterDungeon: enterDungeon, exitDungeon: exitDungeon,
    interact: interact, attack: attack, startGame: startGame,
    dungeonProgress: dungeonProgress, showEnding: showEnding, showChapterCard: showChapterCard,
    openTravelMenu: openTravelMenu, doTravel: doTravel, keys: keys,
    openPanel: openPanel, closePanel: closePanel, freshState: freshState
  };
})();
