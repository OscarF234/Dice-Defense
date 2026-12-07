# Mythbound - Green Meadow

A browser tower defense / incremental prototype in the existing Phaser + Vite project. The playable hero is Hyperion; enemies are Shades and fast Wisps. No prestige, research, equipment, additional heroes, multiplayer, or offline income is implemented.

## Run

Requires Node.js 22+ (the tests use its built-in test runner).

```powershell
cd C:\dev\Mythbound\Mythbound
npm.cmd install
npm.cmd run dev
```

Open http://localhost:8080 (Vite prints a different port if 8080 is occupied).

```powershell
npm.cmd test
npm.cmd run build
```

`dev-nolog` and `build-nolog` remain available as aliases. The regular commands also run Vite directly, without the template's logging script. Production files go to `dist/`.

The dependency and lockfile target **Phaser 3.90.0**. In the restricted implementation environment, npm could not reach the registry and only the template's preinstalled Phaser 4.0.0 was available. The production build was checked with that installed version; Phaser 3 needs `npm install` before its runtime can be verified. The implementation uses the shared Phaser 3 scene, graphics, camera, input, tween, and scale APIs.

## Play

1. Click one of the eight sacred altars to open its hero picker in the bottom dock, then choose Hyperion's square portrait to summon him. You can also select Hyperion in the dock first, then choose an altar and confirm in the picker. Summoning costs 90 gold; you start with 180. Placement snaps to altar centers. Hovering an empty altar shows coverage; occupied altars cannot accept another tower. Arbitrary grass is not buildable.
2. Click **Begin defense**. Waves advance automatically after a short intermission.
3. Click a guardian to inspect its own level and stats in the dock. Upgrade it with gold, or use the move control to reposition it to another empty altar for free. Click the close button or empty ground to deselect.
4. Hyperion attacks the enemy furthest along the path within range. Every fifth attack fires a brighter projectile, multiplies primary damage, and splashes nearby enemies.
5. When the base falls, towers, positions, levels, gold, and records remain. Health restores and the game enters Farm Mode on a safer cleared wave.
6. Select any cleared wave to farm, or click **Push wave N** to resume at the next uncleared wave with full base health.

Controls: **1** selects/cancels summoning or confirms Hyperion for an open altar, **U** upgrades the selected guardian, **Space** pauses, **F** requests fullscreen. Right-click or **Esc** cancels placement. Esc also closes selection; the browser may consume it to exit fullscreen. There are visible alternatives for every shortcut. Use the top controls for pause, 1x/2x speed, and fullscreen.

## Presentation

The fullscreen design references the accessible Cosmic Corporation project at `C:/dev/IdleEmpire/IdleEmpire`: its `SpaceScene.js`, `style.css`, `spaceFeel.css`, `uiClarity.css`, and the saved `art/qa/juice/unified-map-bottom-dock.png` screenshot were inspected. It uses the same navy foundation, mint/gold accents, Segoe UI/Bahnschrift typography, angular controls, and a shallow horizontal management dock, with a fantasy battlefield replacing the space scene.

- The Phaser canvas fills the space above the dock; about 84% of a 1920x1080 viewport is battlefield.
- Compact gold, base, wave, record, and mode readouts sit above the safe map area.
- Summoning, selected-guardian stats, Solar Burst charge, upgrades, relocation, and Push/Farm controls live in the bottom dock. No permanent sidebar covers the path.
- Green Meadow layers a locally stored illustrated meadow plate under the exact sampled dirt trail and eight altar positions. Local transparent illustrations provide the corrupted Greek portal and warm marble sanctuary. The road, flower beds, shrubs, stones, ruins, and trees remain in the SVG map layer; units, highlights, ranges, projectiles, and magical motes remain Phaser objects. No remote artwork is needed at runtime.
- Attacks have radiant trails and small solar hand pulses. Solar Burst has two expanding rings; deaths have mint/amber sparks and gold receipts. Selection, purchases, and wave clears have restrained feedback.
- Transient effects are bounded (24 labels, 80 sparks, 10 rings). The OS reduced-motion preference suppresses nonessential rings, particles, pulses, and camera shake.
- ResizeObserver and Phaser's resize mode keep the canvas attached to its actual stage. Camera fitting reserves space for the HUD; pointer coordinates are transformed back into world space before placement and selection.

Green Meadow was visually inspected in the running game at a 1920px-wide browser window with a guardian and moving enemies. That review identified a wide-screen terrain edge, which was extended beyond the camera. The model tests and production build were checked; browser interaction remained with the player, and smaller viewport layouts were not manually re-tested in this map pass.

## Rules and edge cases

- Push waves count as cleared when all enemies have been resolved and the base survives. Base damage carries across push waves.
- Farm cycles require **zero escapes**. A leak or defeat restores the base and falls back one cleared wave, down to wave 1.
- With no clears, wave 1 is explicitly available as recovery. If even that layout leaks, freely reposition or upgrade guardians. No reset or repeated base-death state is required to recover.
- Rewards are credited once per enemy spawn slot per unfinished wave. Failed attempts, manual restarts, and reloads retain the reward ledger. A completed push wave or leak-free farm cycle renews that wave's rewards. This prevents farming the same early kills by repeatedly abandoning a failed wave.
- The first wave awaits a guardian and the start button. Later waves are automatic.
- Local saves record gold, towers, upgrades, records, selected farming wave, mode, and unfinished-wave reward credits. Reload restarts the current frontier/farm wave with full base health. Combat objects and offline elapsed time are not saved or replayed. Browser storage failures leave the current session playable.

## Where to change balance

All balancing and geometry live in `src/game/config.js`:

| Export | Adjustments |
| --- | --- |
| `HYPERION` | Placement cost, damage, attacks/s, range, projectile speed, burst frequency, primary multiplier, splash ratio and radius |
| `HYPERION.upgrade` | Upgrade cost/growth, damage/speed growth, range growth/cap, and Solar Burst growth |
| `ENEMIES` | Health, speed, reward, escape damage, radius, and color |
| `WAVES` | Enemy count, health/reward/speed scaling, spawn interval, and fast-enemy introduction/composition |
| `GAME` | Starting gold, base HP, intermission, simulation substep, save key/version |
| `GAME.farm` | Default safe-wave offset, fallback step, and per-cycle healing |
| `MAP` | Curved path control points, path width, eight altar positions, click radius, portal/sanctuary positions, and build clearances |

`systems/WaveManager.js` builds wave definitions. `systems/Progression.js` owns frontier and safe-farm decisions. `systems/Simulation.js` coordinates combat and transitions. `systems/Economy.js` owns spending and reward credits. `entities/Hero.js` computes upgrade stats and targeting; different definitions can reuse the class. `entities/Enemy.js` and `Projectile.js` own movement and projectile state.

`scenes/Game.js` binds simulation events to Phaser rendering, input, camera fitting, and effects. `rendering/MeadowArt.js` authors the transparent vector map from live path geometry; `rendering/MapArt.js` names the raster layers and their sizes; `rendering/Battlefield.js` mounts those layers and draws live altar highlights and atmospheric motes. `ui/GameUI.js` owns DOM controls and readouts. `public/style.css` controls HUD/dock layout and responsive sizing. `systems/Save.js` validates local saves. `utils/format.js` formats large numbers through suffixes and scientific notation (ordinary JavaScript numeric precision still applies).

No permanent slot bonuses are implemented. Hero definitions, model positions, map metadata, and stat calculation are separate extension points for future systems.

## Verification

`tests/simulation.test.js` covers path corners, placement/collision rejection, targeting priority, fifth-shot bursts, splash damage, projectile travel, duplicate rewards, upgrade affordability, wave spawning/scaling, escape/defeat transitions, safe farming, manual mode changes, save corruption, pause/speed, and large-number formatting. Its gameplay scenario runs an actual push through defeat, farms gold, buys upgrades/additional defense, and then clears a higher wave.


## Green Meadow altar layout

There are exactly eight fixed summoning locations. Numbering is carved into their stone fronts. Costs and combat stats are unchanged; Altar 8 has a rarer appearance without a hidden stat bonus or added price.

| Altar | Name | Position in the defense |
| --- | --- | --- |
| 1 | Dawnwatch | Outside the first bend after the portal |
| 2 | Shepherd's Turn | Inside the second bend |
| 3 | Heartward | First central choke point |
| 4 | Sunward | Across the central bend from Altar 3 |
| 5 | Flowerfield | Mid-map vantage over the upper sweep |
| 6 | Vesper Watch | Before the last large bend |
| 7 | Sanctuary Guard | Final defense before the temple |
| 8 | Helios Altar | Ornate central pedestal with gold trim and laurels |

The path is sampled from a Catmull-Rom curve into short arc-length segments. Both drawing and simulation consume that same path: enemies cannot cut across a visually rounded corner. Platform positions are validated against the actual sampled road and each other.

Save schema 2 retains the existing storage key. Old free-placement layouts migrate to the nearest available altars, strongest guardians first. Gold, levels, frontier records, mode, farming selection, and unfinished-wave reward credits persist. If a previous save owned more than eight guardians, each excess guardian is refunded its placement cost plus the exact upgrade costs invested. New saves include map and altar identity and reject stacked or off-platform towers.

Regenerate a standalone preview from the same live artwork and geometry:

```powershell
npm.cmd run map:export
```

This writes `art/green-meadow.svg`, embedding the local raster art into a standalone browser preview. It is a preview export; the running game generates its vector road and altar layer from `MeadowArt.js`, so changing the map configuration cannot silently leave a stale background route. The terrain, portal, and sanctuary PNGs live under `public/assets/maps/green-meadow/`. Change their displayed scale and alignment in `src/game/rendering/MapArt.js`. See `art/GREEN_MEADOW_ART_DIRECTION.md` for the art references and prompts.

`tests/meadow.test.js` adds eight checks covering all eight valid platforms, click snapping, occupancy limits, relocation/save identity, curved movement, legacy-save migration/refunds, invalid slot saves, and reproducible artwork. Together with the original gameplay suite, all 26 tests pass.

## Hyperion artwork

The illustrated Hyperion portrait and battlefield sprite are transparent raster assets at `public/assets/heroes/hyperion/portrait.png` and `public/assets/heroes/hyperion/sprite.png`. The Cosmic Corporation v2 product artwork and art spec were inspected for their dark-navy contours, broad cel shading, color, and highlight rules before these assets were generated. The game displays the sprite as a Phaser image anchored to each altar; the existing dock uses the matching portrait. `src/game/art/heroArt.js` is the asset registry and controls world size and foot placement for future gods. The reference analysis, reusable visual rules, and image prompts are in `art/CHARACTER_ART_DIRECTION.md`.
