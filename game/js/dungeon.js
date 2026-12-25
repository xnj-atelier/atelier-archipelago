/* Atelier Continent — dungeon.js
   Three enterable interiors: the occupied show home (boss), the AI data
   center (server maze) and the commission mansion (timed clear-out).
   Each is a self-contained map with walls, furniture colliders, spawns,
   a boss, a progress counter and a completion reward. */
(function () {
  'use strict';
  var AA = window.AA = window.AA || {};

  function walls(list) { return list.map(function (w) { return { x: w[0], y: w[1], w: w[2], h: w[3] }; }); }
  function furn(list) {
    return list.map(function (f) {
      return { kind: f[0], x: f[1], y: f[2], w: f[3], h: f[4], color: f[5] || null, seed: (f[1] * 7 + f[2] * 13) % 97 };
    });
  }
  function spawns(list) {
    return list.map(function (s) { return { sigil: s[0], x: s[1], y: s[2], hp: s[3] || 0 }; });
  }

  var D = {};

  /* 1 — Luxury show home seized by the badges. Boss: the Foundation Model. */
  D.showhome = {
    id: 'showhome', name: 'The Occupied Show Home', style: 'showhome',
    w: 1560, h: 1080, spawn: { x: 340, y: 905 }, exit: { x: 160, y: 972 },
    timer: 0,
    reward: { inspiration: 220, items: { velvet: 3, marble: 3 }, label: 'Velvet + Marble + 220 inspiration' },
    rooms: [
      { name: 'Foyer', x: 60, y: 640, w: 420, h: 380 }, { name: 'Living Room', x: 520, y: 560, w: 560, h: 460 },
      { name: 'Kitchen', x: 60, y: 80, w: 420, h: 520 }, { name: 'Bedroom', x: 520, y: 80, w: 560, h: 440 },
      { name: 'Boss Salon', x: 1120, y: 80, w: 380, h: 940 }
    ],
    walls: walls([
      [480, 60, 24, 430], [480, 590, 24, 430],            /* foyer/kitchen | living/bedroom, door gaps */
      [60, 600, 300, 24], [440, 600, 640, 24],            /* kitchen/bedroom | foyer/living */
      [1080, 60, 24, 380], [1080, 540, 24, 480]           /* boss salon wall, door gap y440-540 */
    ]),
    furniture: furn([
      ['sofa', 640, 700, 210, 74, '#9b4d8f'], ['sofa', 640, 880, 210, 74, '#7a5c9e'],
      ['table', 660, 800, 170, 56, '#8a5a3c'], ['rug', 600, 690, 300, 280, '#c65d7b'],
      ['shelf', 540, 580, 150, 40, '#6b4a2f'], ['lamp', 1000, 640, 44, 44, '#ffd98a'],
      ['counter', 90, 120, 360, 64, '#d7dee6'], ['counter', 90, 300, 64, 240, '#d7dee6'],
      ['table', 240, 380, 170, 110, '#a06a42'], ['plant', 420, 520, 52, 52],
      ['bed', 600, 140, 220, 300, '#5d8ac6'], ['wardrobe', 920, 110, 130, 52, '#6b4a2f'],
      ['rug', 580, 120, 340, 360, '#7a8fb0'], ['lamp', 560, 130, 40, 40, '#ffd98a'],
      ['sofa', 1180, 180, 260, 80, '#b5542d'], ['sofa', 1180, 820, 260, 80, '#b5542d'],
      ['rug', 1160, 300, 320, 480, '#8f3d5c'], ['shelf', 1400, 470, 80, 200, '#4a3524'],
      ['plant', 1150, 120, 56, 56], ['plant', 1420, 920, 56, 56],
      ['table', 170, 720, 180, 60, '#8a5a3c'], ['shelf', 90, 860, 150, 40, '#6b4a2f']
    ]),
    spawns: spawns([
      ['nodulix', 760, 640], ['emberbyte', 940, 900], ['duolume', 300, 300], ['nodulix', 820, 300],
      ['abyssalune', 700, 460], ['loopbyte', 300, 760], ['vantix', 980, 700]
    ]),
    boss: { sigil: 'omnimind', x: 1310, y: 540, hp: 620, name: 'OMNIMIND-9 · The First Sigil' }
  };

  /* 2 — Server-rack maze. Dense badges, no single boss room: core guardian. */
  (function () {
    var racks = [], sp = [], sigils = ['nodulix', 'vantix', 'loopbyte', 'duolume', 'abyssalune', 'emberbyte'];
    for (var row = 0; row < 5; row++) {
      for (var col = 0; col < 4; col++) {
        var x = 260 + col * 330, y = 190 + row * 168;
        if (row === 2 && col === 1) continue;             /* a clearing mid-maze */
        racks.push(['rack', x, y, 230, 58, '#22303c']);
      }
    }
    var pts = [[420, 300], [760, 300], [1100, 300], [420, 640], [760, 640], [1100, 640],
               [420, 900], [900, 900], [1280, 470], [1280, 810], [240, 470], [240, 810]];
    pts.forEach(function (p, i) { sp.push([sigils[i % sigils.length], p[0], p[1]]); });
    D.datacenter = {
      id: 'datacenter', name: 'AI Data Center', style: 'datacenter',
      w: 1560, h: 1080, spawn: { x: 140, y: 540 }, exit: { x: 84, y: 540 },
      timer: 0,
      reward: { inspiration: 200, items: { brass: 5, neon: 3 }, label: 'Brass + Neon + 200 inspiration' },
      rooms: [{ name: 'Server Hall', x: 60, y: 60, w: 1440, h: 960 }],
      walls: walls([[60, 60, 1440, 20], [60, 1000, 1440, 20]]),
      furniture: furn(racks.concat([
        ['console', 1300, 470, 150, 90, '#2f4a5a'], ['console', 120, 120, 150, 70, '#2f4a5a'],
        ['plant', 1420, 120, 48, 48], ['lamp', 1420, 920, 44, 44, '#7fd4e8']
      ])),
      spawns: spawns(sp),
      boss: { sigil: 'abyssalune', x: 1360, y: 540, hp: 520, name: 'Abyssalune Core Guardian' }
    };
  })();

  /* 3 — Timed mansion clear-out + collect the scattered swatches. */
  D.mansion = {
    id: 'mansion', name: 'The Commission Mansion', style: 'mansion',
    w: 1560, h: 1080, spawn: { x: 780, y: 940 }, exit: { x: 780, y: 1006 },
    timer: 170,
    reward: { inspiration: 260, items: { velvet: 4, brass: 3, marble: 2 }, label: 'Rare furniture set + 260 inspiration' },
    rooms: [
      { name: 'Grand Hall', x: 480, y: 420, w: 600, h: 600 }, { name: 'Gallery', x: 60, y: 80, w: 420, h: 940 },
      { name: 'Library', x: 1080, y: 80, w: 420, h: 460 }, { name: 'Sun Room', x: 1080, y: 580, w: 420, h: 440 },
      { name: 'Ballroom', x: 480, y: 80, w: 600, h: 300 }
    ],
    walls: walls([
      [480, 60, 24, 330], [480, 490, 24, 530],
      [1056, 60, 24, 330], [1056, 490, 24, 530],
      [480, 380, 240, 24], [840, 380, 240, 24],
      [1080, 540, 300, 24]
    ]),
    furniture: furn([
      ['rug', 600, 560, 360, 360, '#b5542d'], ['sofa', 640, 600, 280, 76, '#7a5c9e'],
      ['sofa', 640, 830, 280, 76, '#7a5c9e'], ['table', 700, 720, 160, 60, '#8a5a3c'],
      ['shelf', 90, 120, 60, 320, '#6b4a2f'], ['shelf', 330, 120, 60, 320, '#6b4a2f'],
      ['shelf', 90, 600, 60, 320, '#6b4a2f'], ['table', 180, 460, 150, 90, '#a06a42'],
      ['shelf', 1120, 110, 340, 52, '#5a4030'], ['shelf', 1120, 300, 340, 52, '#5a4030'],
      ['table', 1220, 420, 180, 80, '#8a5a3c'], ['plant', 1400, 640, 60, 60],
      ['plant', 1140, 900, 60, 60], ['sofa', 1200, 760, 240, 72, '#4da35e'],
      ['rug', 560, 120, 440, 220, '#c69a5d'], ['lamp', 540, 110, 44, 44, '#ffd98a'],
      ['lamp', 980, 110, 44, 44, '#ffd98a']
    ]),
    spawns: spawns([
      ['emberbyte', 780, 640], ['nodulix', 240, 300], ['duolume', 240, 760], ['vantix', 780, 220],
      ['loopbyte', 1280, 240], ['abyssalune', 1280, 780], ['nodulix', 620, 900], ['emberbyte', 940, 900]
    ]),
    boss: { sigil: 'emberbyte', x: 780, y: 230, hp: 560, name: "Emberbyte Prime · Cinder Sovereign" },
    collectibles: [
      { item: 'velvet', x: 240, y: 150 }, { item: 'brass', x: 240, y: 940 },
      { item: 'marble', x: 1420, y: 470 }, { item: 'neon', x: 1420, y: 940 },
      { item: 'oak', x: 560, y: 160 }, { item: 'fern', x: 1000, y: 160 }
    ]
  };

  /* 4 — FINAL: The Mainframe Core. Disconnect 3 data nodes to drop the
     boss shield, then destroy THE MAINFRAME (3-phase fight). */
  (function () {
    var racks = [];
    [[180,150],[470,150],[180,470],[470,470],[1110,150],[1400,150],[1110,470],[1400,470],
     [180,820],[1400,820],[660,120],[980,120]].forEach(function (r) {
      racks.push(['rack', r[0], r[1], 220, 56, '#1c1426']);
    });
    D.mainframe = {
      id: 'mainframe', name: 'The Mainframe Core', style: 'mainframe',
      w: 1800, h: 1200, spawn: { x: 900, y: 1060 }, exit: { x: 900, y: 1136 },
      timer: 0,
      reward: { inspiration: 600, items: { brass: 4, velvet: 4, marble: 4 },
                label: 'The continent, back in human hands' },
      rooms: [
        { name: 'Core Arena', x: 560, y: 60, w: 680, h: 420 },
        { name: 'West Data Vault', x: 60, y: 420, w: 500, h: 720 },
        { name: 'East Data Vault', x: 1240, y: 420, w: 500, h: 720 },
        { name: 'Intake Hall', x: 560, y: 480, w: 680, h: 660 }
      ],
      walls: walls([
        [60, 420, 640, 24], [1100, 420, 640, 24],          /* arena wall, centre gate */
        [560, 420, 24, 340], [560, 860, 24, 280],          /* west vault wall + door */
        [1216, 420, 24, 340], [1216, 860, 24, 280]         /* east vault wall + door */
      ]),
      furniture: furn(racks.concat([
        ['rug', 700, 140, 400, 300, '#4a1030'],
        ['console', 640, 500, 170, 84, '#2c1838'], ['console', 990, 500, 170, 84, '#2c1838'],
        ['console', 120, 640, 150, 80, '#2c1838'], ['console', 1530, 640, 150, 80, '#2c1838'],
        ['lamp', 620, 1080, 44, 44, '#ff8fa5'], ['lamp', 1136, 1080, 44, 44, '#ff8fa5'],
        ['plant', 130, 1060, 52, 52], ['plant', 1618, 1060, 52, 52]
      ])),
      spawns: spawns([
        ['abyssalune', 310, 560, 260], ['vantix', 1490, 560, 200],
        ['emberbyte', 900, 780, 220], ['nodulix', 700, 920], ['duolume', 1100, 920],
        ['loopbyte', 310, 960], ['vantix', 1490, 960], ['nodulix', 700, 300], ['emberbyte', 1100, 300]
      ]),
      nodes: [ { x: 310, y: 730 }, { x: 1490, y: 730 }, { x: 900, y: 640 } ],
      boss: { sigil: 'mainframe', x: 900, y: 270, hp: 1500, name: 'THE MAINFRAME · Mastermind of the Badge Horde' }
    };
  })();

  AA.DUNGEONS = D;

  /* Walkable test inside a dungeon: bounds, walls, solid furniture
     (rugs and lamps are walk-over decor). */
  AA.dungeonWalkable = function (d, x, y, rad) {
    rad = rad || 16;
    if (x < 62 + rad || y < 62 + rad || x > d.w - 62 - rad || y > d.h - 62 - rad) return false;
    var i, r;
    function hit(r, shrink) {  /* circle-vs-AABB: rounded corners, no diagonal catch */
      var nx = Math.max(r.x + shrink, Math.min(x, r.x + r.w - shrink));
      var ny = Math.max(r.y + shrink, Math.min(y, r.y + r.h - shrink));
      var dx = x - nx, dy = y - ny;
      return dx * dx + dy * dy < rad * rad;
    }
    for (i = 0; i < d.walls.length; i++) if (hit(d.walls[i], 0)) return false;
    for (i = 0; i < d.furniture.length; i++) {
      r = d.furniture[i];
      if (r.kind === 'rug' || r.kind === 'lamp') continue;
      if (hit(r, 4)) return false;
    }
    return true;
  };
})();
