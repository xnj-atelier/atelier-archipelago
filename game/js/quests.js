/* Atelier Continent — quests.js : six commissions across the continent. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  AA.QUESTS = [
    { id: 'stolen', npc: 'odette', title: 'The Badges Stole My Commissions',
      type: 'kill', sigil: 'nodulix', need: 3, where: 'around Atelier Plaza',
      intro: ['Aria! The AI badges moved in overnight. Nodulix generated my living room in four seconds — six sofas, no door.',
              'Please uninstall 3 Nodulix badges around the plaza. Taste cannot be prompted.'],
      done: ['A door! A real door, where a door should be. You are a genius.'],
      reward: { inspiration: 70, items: { velvet: 1 } }, decor: 'rug' },
    { id: 'showhome', npc: 'marco', title: 'Evict the Show Home',
      type: 'dungeon', dungeon: 'showhome', need: 1, where: 'Modern Heights, NE entrance',
      intro: ['Our luxury show home got occupied. The Foundation Model itself is in the boss salon.',
              'Clear the dungeon and the listing is yours to restage.'],
      done: ['Sold! Above asking. The buyers said it finally "feels human".'],
      reward: { inspiration: 90, items: { marble: 2 } }, decor: 'lamp' },
    { id: 'teahouse', npc: 'yuki', title: 'Ember in the Tea House',
      type: 'kill', sigil: 'emberbyte', need: 3, where: 'Wabi-Sabi Old Town',
      intro: ['Emberbyte badges keep rearranging my tea house into a brutalist office.',
              'Uninstall 3 of them. Gently. With a tape measure.'],
      done: ['The tatami breathes again. Tea is on the house, forever.'],
      reward: { inspiration: 80, items: { oak: 2 } }, decor: 'shelf' },
    { id: 'diner', npc: 'rosa', title: 'Neon & Noodles',
      type: 'collect', item: 'neon', need: 3, where: 'Retro Row',
      intro: ['The Duolume sparkles stole my neon sign tubes for "training data".',
              'Bring me 3 Neon and I will relight Retro Row myself.'],
      done: ['Look at that glow! Diners need neon like designers need deadlines.'],
      reward: { inspiration: 80, items: { velvet: 2 } }, decor: 'sofa' },
    { id: 'datacenter', npc: 'fern', title: 'Roots vs. Racks',
      type: 'dungeon', dungeon: 'datacenter', need: 1, where: 'Dune Flats, east entrance',
      intro: ['Their data center drinks the river and hums through my forest.',
              'Clear it out and the ferns will forgive the continent.'],
      done: ['Quiet. Green. Slightly smug ferns. Perfect.'],
      reward: { inspiration: 100, items: { fern: 3 } }, decor: 'plantwall' },
    { id: 'mansion', npc: 'odette', title: 'The Commission Mansion',
      type: 'dungeon', dungeon: 'mansion', need: 1, where: 'east of Wabi-Sabi Old Town',
      intro: ['One last mansion, Aria. Timed clear-out, rare furniture inside.',
              'Beat Emberbyte Prime and the golden commission is yours.'],
      done: ['Golden. Framed. Hung above a correctly placed sofa.'],
      reward: { inspiration: 140, items: { brass: 3 } }, decor: 'gold' },
    { id: 'sakura', npc: 'hana', title: 'Blossom Thieves',
      type: 'kill', sigil: 'loopbyte', need: 3, where: 'Sakura Vale',
      intro: ['The Loopbyte badges keep auto-arranging my ikebana into pie charts.',
              'Uninstall 3 of them under the cherry trees, please.'],
      done: ['Petals fall where petals should. You have a florist\'s gratitude.'],
      reward: { inspiration: 110, items: { velvet: 2 } } },
    { id: 'harbor', npc: 'marlowe', title: 'Crescents in the Harbor',
      type: 'kill', sigil: 'abyssalune', need: 3, where: 'Harborlight Port',
      intro: ['Abyssalune badges are haunting my fishing boats with generated sea shanties.',
              'Uninstall 3 and the harbor sings human songs again.'],
      done: ['Fair winds, designer. The catch is yours whenever you dock.'],
      reward: { inspiration: 120, items: { brass: 2 } } },
    { id: 'onsen', npc: 'sana', title: 'Steam & Stone',
      type: 'collect', item: 'marble', need: 3, where: 'Onsen Town',
      intro: ['The badges cracked my bathhouse tiles and replaced them with stock photos.',
              'Bring me 3 Marble and I will re-lay every stone by hand.'],
      done: ['Real stone, real steam. Bath on the house, forever.'],
      reward: { inspiration: 110, items: { fern: 2 } } },
    { id: 'bazaar', npc: 'omar', title: 'Carpets of the Bazaar',
      type: 'collect', item: 'velvet', need: 3, where: 'Oasis Bazaar',
      intro: ['My carpets were generated overnight — every pattern identical, every fringe wrong.',
              'Bring me 3 Velvet and the bazaar weaves human again.'],
      done: ['Hand-knotted, gloriously imperfect. Take the best carpet in the oasis.'],
      reward: { inspiration: 120, items: { brass: 2, velvet: 1 } } }
  ];

  AA.questById = function (id) {
    for (var i = 0; i < AA.QUESTS.length; i++) if (AA.QUESTS[i].id === id) return AA.QUESTS[i];
    return null;
  };
  /* state.quests[id] = {status:'new'|'active'|'ready'|'done', progress:n} */
  AA.questMarker = function (state, npcId) {
    var marker = null;
    AA.QUESTS.forEach(function (q) {
      if (q.npc !== npcId) return;
      var s = state.quests[q.id];
      if (!s || s.status === 'new') marker = '!';
      else if (s.status === 'ready') marker = '?';
    });
    return marker;
  };
  AA.questProgressText = function (state, q) {
    var s = state.quests[q.id] || { progress: 0 };
    if (q.type === 'collect') return Math.min(q.need, state.inventory[q.item] || 0) + ' / ' + q.need;
    return Math.min(q.need, s.progress || 0) + ' / ' + q.need;
  };
  AA.refreshQuestStates = function (state) {
    AA.QUESTS.forEach(function (q) {
      var s = state.quests[q.id];
      if (!s || s.status !== 'active') return;
      var have = q.type === 'collect' ? (state.inventory[q.item] || 0) : (s.progress || 0);
      if (have >= q.need) s.status = 'ready';
    });
  };
})();
