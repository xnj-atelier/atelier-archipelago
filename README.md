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

Aria, an interior designer, crosses ONE seamless continent (4400×3200):
snowcap ridge with a mountain pass, a river with three bridges, Mirror Lake,
Fernwood forest, Dune Flats desert and four style districts (Modern Heights,
Wabi-Sabi Old Town, Retro Row, Fernwood) joined by roads around Atelier Plaza.

Enemies are fictional sigil-badge monsters, each district haunted by its own sigil:
Nodulix (node triad), Emberbyte (ember crystal), Duolume (twin moons),
Abyssalune (crescent eye), Loopbyte (square spiral), Vantix (chevrons) — all drawn
procedurally, no image files, no real-world brands.

Three enterable dungeons (walk to the ◆ arch, press E):
1. The Occupied Show Home — luxury interior, boss OMNIMIND-9, the First Sigil
2. AI Data Center — server-rack maze, Abyssalune Core Guardian
3. The Commission Mansion — timed clear-out + swatch collecting, Emberbyte Prime

Six commissions, material collecting, plaza furniture unlocks, inspiration
levels, skills (Q Tape Cyclone / R Inspiration Dash / F Colour Shockwave),
minimap + Tab big map, boss HP bar, dungeon progress, localStorage save.

## Controls
WASD/arrows move · Shift sprint · Space/J tape-measure attack · E talk/enter ·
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
- js/skills.js — skills + pooled particles/text/rings
- js/render.js — tile-cached static renderer + dungeon layer + scene
- js/map.js — minimap / big map (pre-rendered base)
- js/main.js — state, input, loop, dungeon flow, HUD, ?scene= staging
- js/audio.js — WebAudio synth SFX/ambience
- js/save.js — localStorage save (v3)

Screenshot staging: ?scene=world|modern|wabi|retro|fern|combat|skills|dialogue|dungeon|boss|map

## Run / hand in
Serve `game/` with any static server and open `game/index.html` in desktop
Chrome (offline, no network requests). Hand-in: `mkdir -p out &&
MAKEFUN_OUTPUT_DIR=out node main.ts` copies game/ + screenshots/ and writes
dossier.json via the vendored kit library.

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
