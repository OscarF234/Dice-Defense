# Lucky Circuit (Mythbound)

The active game lives at this project root. It is a Phaser 3 tower-defense game with collectible dice, hero upgrades, poker weapons, symbol runes, enemy waves, and push/farm progression.

## Run and deploy

Install dependencies and start the development server:

```powershell
npm.cmd install
npm.cmd run dev
```

Build the deployable static app:

```powershell
npm.cmd run build
```

The build output is `production/`. Vercel is configured to run `npm run build` and publish this directory. For other static hosts, set the publish directory to `production`. To preview the production build locally, run `npm.cmd run preview`.

`map-art-v2/` is an older standalone snapshot and is not the active source or a deployment target. Do not deploy it. The root `package.json` build command is the single supported production build.

## Current map and theme

The root app is the active version. It keeps the existing battlefield presentation. The separate `map-art-v2/` folder is an older standalone snapshot, not a newer replacement for this app.

Key files:

- `src/game/main.js` wires the game systems and active map presentation.
- `src/game/main.js` wires the active game systems and presentation.
- `src/casino/theme.css` defines the red, black, and white UI palette.
- `src/game/config.js` contains enemy, wave, path, and placement configuration.
- `src/casino/equipment.js` and `src/casino/equipmentUI.js` define equipment behavior and controls.

Run `npm.cmd test` to execute the project checks.

## Gameplay overhaul configuration

The active collection contains 30 dice, including the starter Fire Die. The
historical registry remains available for save migration and the optional
archived Gallery. Active dice share a finished raster die body, colored rims,
and centered skill pips. Each now has distinctive face-edge markings: Fire has
red/orange wavy ribbons, Frost an icy crown, Cannon rivets, and so on. These
markings leave the pip field open and appear consistently in every menu.

| Configuration | Location |
| --- | --- |
| Four-bend route, road width, camera framing | `src/battlefieldLayout.js`, `src/responsiveBattlefield.js` |
| Formation size, intervals, pauses, enemy count cap, boss schedule | `src/game/enemies/compositions.js` |
| Shared enemy HP, gold, speed and late scaling | `src/game/enemies/scaling.js`, `src/casino/balance.js` |
| Active roster and retired ID conversions | `src/casino/coreRoster.js` |
| Ordinary level cost/growth and per-die base stats | `src/casino/rosterBalance.js` |
| Five behavior milestones per collection die | `src/casino/coreSkills.js`, `src/casino/coreSkillEffects.js` |
| Skill black-chip prices and level gates | `src/casino/blackChips.js` |
| Existing Fire branches | `src/solarSkills.js` |
| Surge, Wave, Fragmentation and permanent gold-chip prices | `src/casino/attackWeapons.js` |
| Weapon UI and battlefield pattern rendering | `src/casino/weaponPresentation.js` |
| Dice colors, shared art and pip patterns | `src/casino/coreArt.js`, `src/casino/coreRoster.js`, `src/casino/actors.js` |
| Per-die face markings, shared between Phaser and menus | `src/casino/diceFaceArt.js` |
| Poker hand to attack-pattern mapping | `POKER_ATTACK_PATTERNS` in `src/casino/equipment.js` |
| Tile dimensions and purchase prices | `GRID_RULES` in `src/chessGrid.js` |
| Damage aggregation and cosmetic enemy lanes | `src/casino/combatReadability.js` |
| Particle density and restrained camera shake | `src/casino/effects.js` |

### Progression and combat

Ordinary levels keep the shared chip price curve. Base attacks start at one pip;
each major skill adds a pip, up to six. Frost, Lightning and Sniper require an
explicit specialization at the third purchased milestone. Fire retains its
existing three branches. Respecialization refunds the recorded skill purchases.
Use **Prepare build** in the skill or weapon menu to stop the current attempt
and edit a build; kill-reward credits remain intact, and Start Wave resumes play.

Attack-pattern weapons unlock permanently for the whole collection using gold
chips, the currency used to acquire draw tickets. Switching owned patterns is
free between attempts. Each pattern has five upgrade levels that improve its
delivery mechanics. Existing poker gear and runes remain available through Gear
and the weapon menu's Poker Gear button.

Equipped poker weapons automatically provide an attack pattern without a
second purchase. Pair, Full House and Royal Flush provide Fragmentation;
Two Pair, Flush and Straight Flush provide Surge; Three of a Kind, Straight
and Four of a Kind provide Wave. The pattern triggers every third successful
primary impact, with a 1.25s cooldown. Poker tiers raise the delivery level up
to five. Collection patterns are explicit overrides; **Use Poker Pattern**
returns to the equipped hand for free. High Card keeps the basic shot.
Projectiles have distinct pattern trails and successful activations pulse
the die and impact area. Existing poker stat/trait bonuses remain active.

Secondary weapon and skill projectiles enter the damage pipeline once. They
cannot trigger additional weapons, major skills or new critical rolls. Surge
uses bounded stationary fields; Wave checks path progress around bends; each
fragment has a separate valid target. Elemental contact refreshes existing
Sunscorch, frost or poison effects. Trait modifiers, defenses and shields apply.
Support refreshes use the strongest applicable values; displacement recovery is
shared. Temporary deliveries clear when their owner leaves or respecializes.

Waves use named composition templates and groups of at most four, with gaps
between formations and a 36-enemy schedule cap. Bosses retain the 25-wave
schedule. HP and reward budgets compensate for fewer enemies. After wave 100,
HP continues growing exponentially at a rate close to affordable long-term die
growth, keeping the farming requirement from increasing sharply forever.

### Save migration

`src/casino/rosterMigration.js` archives each retired die's original record,
converts ownership into its configured core family, carries the strongest level
and refunds duplicate ordinary-level investments and retired skill payments.
Existing core skills remain purchased; older branching core builds receive a
default specialization that can be refunded and changed. Legacy gear purchases
and tiers migrate into the shared collection. Migration is versioned and runs
once. Purchased tile count, currency balances, wave progress, kill credits,
bench levels and save import/export remain supported across route changes.
The enlarged 96px grid records `gridTileSize` in saves. Old 64px purchases
migrate to the nearest available play slots, keeping purchased count and
deployed/benched levels, skills, gear, currencies, and wave progress.

### Art assets and review

The generated master, exact prompt and production decisions are in
`artwork/core-dice/`. `src/casino/assets/core/shared-body.webp` is the optimized
512px transparent sprite used by the battlefield and all collection interfaces.
The white face stays untinted. A matching `shared-rim.webp` layer colors the
illustrated rim, and large matching colored pips sit on the face. Both textures
are reused across the roster. `scripts/export-core-dice.py` prepares both from
the generated master; the exact prompt is in `artwork/core-dice/style.json`.
Face decorations are code-native vector overlays on the generated raster art;
Phaser and the UI reuse the same 30 designs. The main die body is unchanged.
Battlefield dice are 82 world pixels; regular enemies are 96 and bosses 132.
Adjust these in `CASINO_STYLE` in `src/casino/config.js`. The 80-pixel road is
mostly filled by the visible enemy silhouettes; cosmetic lane offsets are 6px.
The complete active/retired mapping and asset manifest is
`src/casino/assets/core/manifest.json`; regenerate it with
`node scripts/core-dice-manifest.mjs`.

For a disposable visual review, open
`http://localhost:8080/artwork/core-dice/review.html` while the dev server runs.
It renders six representatives at stages one through six alongside real enemy
sprites, using in-memory saves so it cannot overwrite player progress.
