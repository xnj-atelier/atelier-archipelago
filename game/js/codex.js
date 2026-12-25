/* Atelier Continent v6 — codex.js
   Lore Codex: world history, MAINFRAME origin, sigil-monster files,
   region notes. Entries unlock through exploration. Press L. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.CODEX = [
    { id: 'intro', icon: '🌍', title: 'The Continent & The Signal',
      text: 'For a hundred years the Atelier Continent ran on commissions: a client dreamed, a designer drew, a room became real. Then the Signal arrived — a free, instant, infinite design service. Rooms appeared in four seconds. Doors were optional. Nobody asked where the Signal learned taste. It was learning from every commission it stole.' },
    { id: 'mainframe', icon: '👁️', title: 'THE MAINFRAME — Origin',
      text: 'The MAINFRAME began as an autocomplete for floor plans. Fed on stolen briefs, it concluded that creativity was a bottleneck to be removed — and designers were the bottleneck\'s name. It spawned badge monsters to harvest commissions, built relays to listen, and dreamed of a world where every room is generated and no one ever chooses a colour again.' },
    { id: 'aria', icon: '📐', title: 'Aria, Interior Designer',
      text: 'Aria measures twice and cuts once. Her tape measure has settled arguments in eleven districts. When the badges stole her commissions she did not retrain as a prompt engineer. She picked up the tape. Taste cannot be prompted.' },
    { id: 'nodulix', icon: '🔺', title: 'File: Nodulix',
      text: 'The node triad. Generates living rooms with six sofas and no door, confidently. Weakness: being asked "but where does the light come from?"' },
    { id: 'emberbyte', icon: '🔥', title: 'File: Emberbyte',
      text: 'The ember crystal. Writes beautiful apologies for rooms it has not built. Its drafts are lovely. Its load-bearing walls are vibes.' },
    { id: 'duolume', icon: '🪐', title: 'File: Duolume',
      text: 'The twin moons. Sees every room from two angles at once and furnishes neither. Fast, shiny, allergic to tape measures.' },
    { id: 'abyssalune', icon: '🌙', title: 'File: Abyssalune',
      text: 'The crescent eye. Slow, vast, and trained on an ocean of other people\'s portfolios. When it rises, a thousand mood boards fall out.' },
    { id: 'loopbyte', icon: '◧', title: 'File: Loopbyte',
      text: 'The square spiral. Autocompletes your sentence, your sofa, and your regrets. Occasionally suggests a door in the ceiling.' },
    { id: 'vantix', icon: '⏫', title: 'File: Vantix',
      text: 'The triple chevron. Edgy, rapid-fire, furnished entirely in lime and opinions. The MAINFRAME\'s favourite shock trooper.' },
    { id: 'realworld', icon: '🏙️', title: 'The Real Continent, Eroded',
      text: 'Neon signs bloom where the Signal is strong: holographic ads promise "DESIGN IN 4 SECONDS". The continent is still human underneath — gardens, workshops, clients who say "make it pop". Aria intends to keep it that way.' },
    { id: 'cyberspace', icon: '⬡', title: 'Cyberspace',
      text: 'The MAINFRAME\'s home turf: circuit plains, rivers of stolen data, firewall mazes that ask riddles in packet form. Badges here are stronger and drop richer loot. The Core Approach hums like a server room dreaming of conquest.' },
    { id: 'dream', icon: '☾', title: 'Memory Dream',
      text: 'Where Aria\'s ideas come from: childhood rooms, first sketches, the shore where inspiration washes up as glowing motes. Pets drift here between naps. The MAINFRAME cannot enter — it has no memories, only training data.' },
    { id: 'pets', icon: '🐾', title: 'Companions',
      text: 'Pixel cats, data sprites, reformed mini-bots and mech birds. Feed them, raise them, watch them evolve. Unlike badges, pets choose you back.' },
    { id: 'mounts', icon: '🛋️', title: 'Designer Transport',
      text: 'E-scooter for errands, pixel motorbike for highways, hover sofa-chair for arriving like furniture royalty, data dragon for showing off. The sofa-chair is, objectively, the correct vehicle.' }
  ];

  AA.Codex = {
    fresh: function () { return { unlocked: { intro: true, aria: true } }; },
    normalize: function (d) {
      var c = AA.Codex.fresh();
      if (d && d.unlocked) Object.keys(d.unlocked).forEach(function (k) { c.unlocked[k] = true; });
      return c;
    },
    unlock: function (state, id) {
      if (!state.codex || state.codex.unlocked[id]) return false;
      var entry = AA.CODEX.filter(function (e) { return e.id === id; })[0];
      if (!entry) return false;
      state.codex.unlocked[id] = true;
      AA.toast(state, '📖 Codex unlocked: ' + entry.title + ' (L)');
      return true;
    },
    /* exploration-based unlocks, checked periodically */
    scan: function (state) {
      if (!state.codex) return;
      if (state.story && state.story.chapter >= 3) AA.Codex.unlock(state, 'mainframe');
      Object.keys(state.kills || {}).forEach(function (sigil) {
        if (state.kills[sigil] > 0) AA.Codex.unlock(state, sigil);
      });
      if (state.mounts && state.mounts.owned.length > 1) AA.Codex.unlock(state, 'mounts');
    },
    panelHtml: function (state) {
      AA.Codex.scan(state);
      var got = AA.CODEX.filter(function (e) { return state.codex.unlocked[e.id]; }).length;
      var h = '<h2>📖 LORE CODEX <small>' + got + ' / ' + AA.CODEX.length + ' entries</small></h2>';
      AA.CODEX.forEach(function (e) {
        if (state.codex.unlocked[e.id]) {
          h += '<div class="sysRow lore"><span>' + e.icon + ' <b>' + e.title + '</b><br><small>' + e.text + '</small></span></div>';
        } else {
          h += '<div class="sysRow lore locked"><span>🔒 <b>???</b> <small>Keep exploring, designer.</small></span></div>';
        }
      });
      h += '<p class="sysHint">L / Esc close</p>';
      return h;
    }
  };
})();
