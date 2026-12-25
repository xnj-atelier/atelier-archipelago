/* Atelier Continent — save.js : localStorage persistence (v6 systems, v3 saves migrate). */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};
  var KEY = 'atelier-continent-save-v3';

  function storage() {
    try {
      var k = '__aa_test__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return window.localStorage;
    } catch (e) { return null; }
  }

  AA.Save = {
    has: function () { var s = storage(); return !!(s && s.getItem(KEY)); },
    save: function (state) {
      var s = storage();
      if (!s || state.dungeon) return false;
      try {
        s.setItem(KEY, JSON.stringify({
          v: 6, worldId: state.worldId || 'real', worldPos: state.worldPos || {},
          pixels: state.pixels || 0,
          equip: state.equip, mounts: state.mounts, pets: state.pets, codex: state.codex,
          x: Math.round(state.player.x), y: Math.round(state.player.y),
          hp: Math.round(state.player.hp),
          inventory: state.inventory, inspiration: state.inspiration,
          kills: state.kills, quests: state.quests,
          decorations: state.decorations, dungeonsDone: state.dungeonsDone,
          playSeconds: Math.round(state.playSeconds),
          discovered: state.discovered || {},
          story: state.story ? {
            chapter: state.story.chapter, progress: state.story.progress,
            towers: state.story.towers, fragments: state.story.fragments,
            revealed: state.story.revealed, done: state.story.done, bossSeen: state.story.bossSeen
          } : null
        }));
        return true;
      } catch (e) { return false; }
    },
    load: function (state) {
      var s = storage();
      if (!s) return false;
      try {
        var data = JSON.parse(s.getItem(KEY) || 'null');
        if (!data || (data.v !== 3 && data.v !== 6)) return false;
        /* v6 systems (absent in v3 saves -> fresh defaults) */
        state.worldId = (data.worldId && AA.WORLDS[data.worldId]) ? data.worldId : 'real';
        state.worldPos = data.worldPos || {};
        state.pixels = Math.max(0, data.pixels || 0);
        state.equip = AA.Equip.normalize(data.equip);
        state.mounts = AA.Mounts.normalize(data.mounts);
        state.pets = AA.Pets.normalize(data.pets);
        state.codex = AA.Codex.normalize(data.codex);
        state.petPos = null;
        state.enemies = AA.Worlds.spawnEnemies(state, state.worldId);
        /* safe landing: saved spot may be inside new scenery — spiral out */
        var walkFn = state.worldId === 'real'
          ? function (x, y) { return AA.isWalkable(x, y); }
          : function (x, y) { return AA.Worlds.walkable(state, x, y, 16); };
        if (walkFn(data.x, data.y)) { state.player.x = data.x; state.player.y = data.y; }
        else {
          var landed = false;
          for (var rad = 60; rad <= 720 && !landed; rad += 60) {
            for (var ai = 0; ai < 12 && !landed; ai++) {
              var lx = data.x + Math.cos(ai * Math.PI / 6) * rad;
              var ly = data.y + Math.sin(ai * Math.PI / 6) * rad;
              if (walkFn(lx, ly)) { state.player.x = lx; state.player.y = ly; landed = true; }
            }
          }
          if (!landed) {
            var sp = state.worldId === 'real' ? AA.WORLD.spawn : AA.WORLDS[state.worldId].spawn;
            state.player.x = sp.x; state.player.y = sp.y;
          }
        }
        state.discovered = (data.discovered && typeof data.discovered === 'object')
          ? data.discovered : { plaza: true };
        state.player.hp = Math.max(10, Math.min(state.player.maxHp, data.hp || 100));
        Object.keys(AA.ITEMS).forEach(function (item) {
          state.inventory[item] = Math.max(0, (data.inventory || {})[item] || 0);
        });
        state.inspiration = Math.max(0, data.inspiration || 0);
        /* compliance rename: migrate pre-rename enemy keys in old saves */
        var KEY_MIGRATION = { chatty: 'nodulix', clawd: 'emberbyte', gemitwin: 'duolume',
          deepwhale: 'abyssalune', copilot: 'loopbyte', grok: 'vantix', foundation: 'omnimind' };
        state.kills = {};
        Object.keys(data.kills || {}).forEach(function (k) {
          var nk = KEY_MIGRATION[k] || k;
          state.kills[nk] = (state.kills[nk] || 0) + (data.kills[k] || 0);
        });
        if (state.codex && state.codex.unlocked) {
          Object.keys(KEY_MIGRATION).forEach(function (k) {
            if (state.codex.unlocked[k]) { state.codex.unlocked[KEY_MIGRATION[k]] = true; delete state.codex.unlocked[k]; }
          });
        }
        if (data.quests) AA.QUESTS.forEach(function (q) {
          if (data.quests[q.id]) state.quests[q.id] = data.quests[q.id];
        });
        state.decorations = Array.isArray(data.decorations) ? data.decorations : [];
        state.dungeonsDone = data.dungeonsDone || {};
        state.playSeconds = data.playSeconds || 0;
        state.story = AA.Story ? AA.Story.normalize(data.story) : state.story;
        state.level = AA.levelFor(state.inspiration);
        return true;
      } catch (e) { return false; }
    },
    clear: function () { var s = storage(); if (s) s.removeItem(KEY); }
  };

  AA.levelFor = function (inspiration) {
    return 1 + Math.floor(Math.sqrt(Math.max(0, inspiration) / 60));
  };
  AA.inspirationForLevel = function (level) {
    return Math.pow(level - 1, 2) * 60;
  };
})();
