# Atelier Continent — Designer vs. the AI Badges

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/xnj-atelier/atelier-archipelago/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/xnj-atelier/atelier-archipelago/reward.svg)

Entry for [make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000)
"Make the best open world game".

Contest entry for make.fun "Make the best open world game" ($175 pool, 50 places,
deadline 2026-12-27 08:00 CST). Original game, procedural Canvas art, zero
external assets, fully offline.

## The game

**v7 — pixel 2.5D RPG:** oblique projection; extruded buildings (front +
side + roof), pixel-sprite hero/NPCs/badge monsters/pets/mounts, full
depth sorting (walk behind houses/trees, occluders fade), pixel-tile
ground, day/night cycle, pixel-panel HUD. Screenshot cover: `?scene=cover`.

Aria, an interior designer, crosses ONE seamless continent (9000×6500, v5 —
over 4x the original landmass): the NW heartland (snowcap ridge, river with
five bridges, Mirror Lake, Fernwood, Dune Flats, four style districts around
Atelier Plaza) plus Sakura Vale, the Ember Highlands volcano, Harborlight
Port on the SE coast, Reedmarsh wetlands, Oasis Bazaar, Onsen Town and
Windmill Meadows — ten towns joined by an extended road network, with a
designer e-scooter (V) and fast-travel signposts (discover, then E + number).

Enemies are fictional sigil-badge monsters, each district haunted by its own sigil:
Nodulix (node triad), Emberbyte (ember crystal), Duolume (twin moons),
Abyssalune (crescent eye), Loopbyte (square spiral), Vantix (chevrons) — all drawn
procedurally, no image files, no real-world brands.

Four enterable dungeons (3 side + the Mainframe Core finale) (walk to the ◆ arch, press E):
1. The Occupied Show Home — luxury interior, boss OMNIMIND-9, the First Sigil
2. AI Data Center — server-rack maze, Abyssalune Core Guardian
3. The Commission Mansion — timed clear-out + swatch collecting, Emberbyte Prime

## Main quest (v4) — Destroy THE MAINFRAME
Six chapters pinned above the commissions (★ tracker + map stars):
1. Stolen Commissions — uninstall 5 badge monsters
2. Strange Signals — investigate 3 surveillance relays
3. Training Data — collect 6 data fragments; the truth: every badge is
   remote-controlled by THE MAINFRAME, harvesting commissions to own
   all creation
4. The Reveal — plaza assembly with all five clients
5. Into the Core — new final dungeon north through the snow pass;
   disconnect 3 data nodes to drop the boss shield
6. Destroy THE MAINFRAME — 3-phase final boss (badge summons + radial
   shard bullets / laser grid + skill-break shield / enraged bullet
   spiral), slow-motion explosion, ending screen with stats + credits,
   then free explore. Progress saves; old saves start at Chapter 1.

Ten commissions, 70 badge monsters, 190+ material nodes, material collecting, plaza furniture unlocks, inspiration
levels, skills (Q Tape Cyclone / R Inspiration Dash / F Colour Shockwave),
minimap + Tab big map, boss HP bar, dungeon progress, localStorage save.

## Controls
WASD/arrows move · Shift sprint/boost · V e-scooter · Space/J tape-measure attack · E talk/enter/fast-travel ·
Q/R/F skills · Tab big map · N sound · P pause

## Performance
Static scenery is pre-rendered into cached 512px tiles (LRU, props
pre-bucketed per tile); a frame blits ~6–12 tiles and draws only culled
dynamic entities. Dungeon interiors pre-render to one canvas. Particles and
floating text are fixed pools; DPR clamped to 1.5; HUD 10 Hz, minimap ~11 Hz;
fixed-step 60 Hz simulation decoupled from rendering; critically-damped
camera (no jitter).

## Structure (game/)
- index.html — HUD, start screen, minimap, big map, boss bar
- js/world.js — continent geography, districts, colliders, walkability
- js/dungeon.js — three interiors: walls, furniture, spawns, bosses, rewards
- js/combat.js — AI-badge sigils, enemy AI, procedural badge glyphs
- js/player.js — Aria + NPC drawing
- js/quests.js — six commissions
- js/story.js — 6-chapter main quest, towers/fragments/assembly, final boss AI
- js/skills.js — skills + pooled particles/text/rings
- js/render.js — tile-cached static renderer + dungeon layer + scene
- js/map.js — minimap / big map (pre-rendered base)
- js/main.js — state, input, loop, dungeon flow, HUD, ?scene= staging
- js/audio.js — WebAudio synth SFX/ambience
- js/save.js — localStorage save (v3)

Screenshot staging: ?scene=world|modern|wabi|retro|fern|combat|skills|dialogue|dungeon|boss|map|mainframe|ending

## Contest packaging TODO (after kit download — not fabricated here)
- main.ts (Node 22, stdlib only): copy game/ + screenshots/ to /output,
  write dossier.json via kit buildDossier
- vendor/makefun-game.ts — copy verbatim from kit
- screenshots/ — 3–4 real browser renders (≤256 KiB, long side ≤1280)
- LICENSE (OSI) at repo root
- AI session transcripts; public GitHub repo created after contest open;
  Solana wallet bound + entry signature (user does account/wallet personally)

## v6 — Cyber Pixel Edition: three worlds, pets, mounts, equipment, codex

- **Cyber-pixel art**: half-resolution pixel pipeline (upscaled with
  `image-rendering: pixelated`), neon cyan/magenta/violet palette, scanline
  overlay, data rain, holographic ads ("DESIGN IN 4 SECONDS!") — the continent
  is being eroded by the MAINFRAME's signal. Halved fill cost keeps 60fps.
- **Three worlds** via portal gates (glitch transition): the Real Continent;
  **Cyberspace** (circuit plains, data rivers, firewall maze, stronger badges,
  richer drops, data shards); **Memory Dream** (soft pixel dream, inspiration
  motes, pet habitat). Each has its own minimap, zone names and enemy set.
- **Pets (raising)**: Pixel Cat, Data Sprite, Mini Sigil-Bot, Mech Bird.
  Feed wild pets twice (E) to befriend; they follow, attack / heal / vacuum
  materials, gain XP from kills and feeding, and evolve twice (Lv5/Lv10).
  Panel: **T** (number = active, Shift+number = feed).
- **Mounts**: Designer E-Scooter, Pixel Motorbike (150 pixels), Hover
  Sofa-Chair (clear the Showhome), Data Dragon (destroy the MAINFRAME).
  **V** summons, **M** opens the collection; each has speed + neon trail.
- **Equipment**: weapons (tape → laser tape → neon ruler → light pen → root
  key), armour (apron → nano trench → hologram cloak), charms; rarity
  white/green/blue/purple/gold; drops, 9 treasure chests, pixel shop.
  ATK/DEF/SPD/CRIT/HP all feed combat. Panel: **B**.
- **Lore Codex** (**L**): 14 entries — world history, MAINFRAME origin,
  badge-monster files, region notes — unlocked by exploring.
- Saves migrate: v3 saves load into v6 with fresh systems.
- Screenshot scenes: `?scene=cyber|dream|pet|mount|equip|codex` plus all
  previous scenes.
