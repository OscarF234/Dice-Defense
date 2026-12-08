# Dice Defense presentation

## Collectible dice artwork

All 100 numbered dice use original illustrated, expressive rounded die
characters with shallow top/right faces, recessed pips and sculpted motifs.
Each 384×384 transparent WebP is shared by battlefield, Gallery, draw, deck
and upgrade portraits. IDs, rarity values, abilities and saves are unchanged.

- `assets/roster/manifest.json`: all 100 registry IDs, names, rarities, master
  files, exact source cells/crops, alpha bounds and SHA-256 hashes.
- `artwork/roster-sources/collectible/`: generated PNG masters, reviewed pilot,
  style guide and exact built-in imagegen prompts, including corrections.
- `python scripts/build-collectible-dice.py`: rebuild the current individual
  exports and contact sheet. The older `build-roster-art.py` exports archived
  flat artwork; use the new command for the current art direction.
- `diceArtStyle.js`: visual palettes, idle/recoil profiles, separate rarity
  aura strengths, common lighting notes, sprite dimensions and shadows.
- `effects.js`: capped smoke, frost, sparks, embers and breath activations.
  All respect the FX toggle and do not change combat values.
- `artwork/dice-roster-contact-sheet.png`: complete 100-die thumbnail review.
- `artwork/roster-sources/collectible/review.html`: developer-only seeded game
  preview of representative dice beside enemies. Test placements are not saved.


The active casino direction is installed last in `src/game/main.js`.
Combat, scaling, Push/Farm, ownership, slot purchases, the ability tree, currency
accounting and saves retain their existing IDs and logic. Hyperion is displayed
as **Fire Die**, gold as **chips**, and scrolls as **summon tickets**.

## Visual configuration

| File | What to adjust |
| --- | --- |
| `config.js` | Palette, sprite sizes, particle cap, dice names and display-name translations |
| `diceDefinitions.js` | Dice statistics, enemy trait specialties, innate effects, ability upgrade costs and effect values |
| `balance.js` | Exponential reward, level upgrade and slot cost growth factors; legacy skill chip refunds |
| `rosterBalance.js` | All 100 per-die DPS/cadence/range/role profiles, one level price curve, and shared ability tuning |
| `blackChips.js` | Boss black-chip rewards, replay halving, and die skill level/currency requirements |
| `diceAbilities.js` | Dice combat effects, aura cleanup, ability purchase and persistence |
| `equipment.js` | Gear base prices and price growth, specialties, active-slot rules and save data |
| `criticals.js` | Normal-hit base crit chance (5%), damage multiplier (2×), and chance cap (75%) |
| `diceProgress.js` | Permanent off-board die upgrades and removal effect cleanup |
| `equipmentUI.js`, `equipment.css` | Selected-die loadout controls and symbol artwork |
| `gear.js` | First-clear chest contents, merge rules, shared inventory, tiers and farm chip rate |
| `gearUI.js`, `gear.css` | Gear inventory, chest progress, merge and equip menu |
| `saveTools.js` | Save export format, import validation, reset and storage rollback |
| `saveUI.js`, `save.css` | Save, download, import and reset menu |
| `route.js` | Smooth constant-width path edging around the existing route |
| `board.js` | Board frame, felt, glossy slot materials, locked/unlocked contrast, route and entry chip |
| `actors.js` | Dice idle/attack motion, summon bounce, hit feedback, health/shield bars, status cues and chip runner |
| `effects.js` | Death shake cadence, projectile trail spacing, particle colors, counts and effect lifetimes |
| `killAudio.js` | Enemy-death pop sound, volume and maximum simultaneous voices |
| `casino.css` | HUD, mobile breakpoints, buttons, unit panel, collection and evolution modal |
| `ui.js` | Deck, ability panel, wording and camera-focus controls |
| `assets/ticket-icon.svg` | Original summon ticket artwork used in the HUD and draw panel |
| `index.js` | Installation, preload, attack effects, chip particles and reward popups |
| `assets/dice-atlas-flat.png` | Eight flat rounded tile dice, four columns by two rows |
| `assets/dice-extra-atlas.png` | Four new dice, two columns by two rows; regenerate with `python src/casino/createDiceAtlas.py` |
| `assets/enemies-atlas.png` | Original twenty enemy designs, five columns by four rows |
| `assets/enemies-extra-atlas.png` | Four additional isolated enemy sprites, two columns by two rows |
| `art-prompts.json` | Exact built-in image generation prompts for both atlases |

The artwork uses rounded tile silhouettes, bold navy contours and large face symbols.
Native canvas/CSS materials keep the board and UI sharp and lightweight.
Fire Die remains the starter. First clears of waves 10, 20, 30 and so on award
five gold chips. A ticket costs four gold chips and draws one of the 100 unowned
dice with visible rarity odds and no duplicates. Legacy ticket balances remain
available in old saves; replayed waves grant no extra gold chips.
Each die has its own attack effect and three ability upgrades gated by die level
and boss black chips. Regular chips remain for level upgrades. Fire Die
keeps its existing projectile, burst, normal upgrades and three specializations.
Magnet pulls enemies back with a per-target cooldown. Shatter breaks shields
and marks enemies for allied damage. Echo attacks nearby second targets.
Roulette rotates predictably through critical, slow, area and chain faces.
Enemy HP, chip rewards, die damage, level upgrade costs and slot costs
compound exponentially. Enemy count and movement speed keep their existing
caps so high waves remain playable and performant.

Regular-chip drops grow by 28% per wave (`CASINO_BALANCE.waveRewardGrowth`
in `balance.js`) and use `enemyRewardMultiplier: .35`, reducing previous drops
by 65% before integer rounding. This applies to normal enemies and bosses in
Regular and Farm. A wave-67 Farm clear pays about 2.51 billion chips and wave 70
about 5.47 billion before economy bonuses. Failed-wave reward credits still
prevent duplicate payouts. Farm retains its 72% reward rate. Rare-currency
rewards are unchanged.

Every normal die level has the same price: `ceil(75 × 1.5^(level−1))`, including
Fire and legacy dice. Skill gates still use their existing black-chip rules.
The reduced curve lowers a level-44 upgrade from 56.9 billion to 2.8 billion
regular chips. Existing saved dice use the new prices automatically.
All dice gain 32% damage and 4.5% base attack speed per level. The attack-speed
cap is four times each die's own base cadence, keeping fast and heavy dice's
damage growth comparable. Fire's extra burst multiplier stops at 3.5× instead
of growing forever. Gear, purchased skills and auras apply through the existing
systems. Coupon/Cashback remain situational team discounts/refunds.

`rosterBalance.js` gives every numbered die a separate role and stat budget.
Thunder Dragon chains farther, strikes more targets and empowers its whole
chain on high rolls. Haste, Jade Dragon, Amplifier, Scope and Relay have stronger
team contributions. Economy ability bonuses scale with credited kills and are
capped at 30% in Push / 12% in Farm; failed-wave credits and generated enemies
cannot mint repeat bonuses. Dividend pays on successful Farm clears too.
Displacement has a shared 1.8-second recovery, preventing attack-speed upgrades
from turning a single pull die into an infinite path lock.

Run `node scripts/benchmark-dice.mjs` for deterministic 24-second encounters
against singles, dense/spread groups, armor, flying enemies, bosses and allied
teams at levels 1, 10 and 25. Results are in `artwork/balance/after.json`.
These are training targets without gear/skills; actual path coverage, support,
enemy abilities and equipment still determine the best lineup.

Each die has an innate enemy matchup in `DICE_SPECIALTIES`. These use the
existing trait and damage resolver; matching two traits on the same enemy
applies the specialty only once. The ability panel and die deck describe
each matchup.

Select a deployed die and open Weapon or Runes separately from the bottom bar. Each die equips
one poker weapon and up to three of its six purchased symbol runes. All paid
weapons start at three gold chips and at least double base damage; their effects
specialize against speed, shields, armor, flying foes, support units, bosses,
regeneration, magic, or enemies near the sanctuary. Runes share one starting price
and a small base bonus, with different conditional effects. Owned equipment can
be swapped without paying again. Purchases and active choices are saved per die.
The shared Gear collection is saved separately. Every newly cleared 15th wave
grants a chest containing 2 Tier 1 weapons and 5 Tier 1 runes. Draws are
deterministic for the wave and uniform within each category; reruns grant no
chest. Two copies of the same item and tier merge into the next tier, up to
Tier 6. The strongest owned tier powers that item on each die where equipped.
Normal projectiles roll a 5% chance for double damage, shown as large yellow
numbers. Straight adds 4 percentage points and Royal Flush 8; Star adds 3 and
Seven 5 at Tier 1, against all targets. Only equipped items count. Merging scales
these bonuses using the existing gear tier factor, capped at 75% total chance.
The abilities box and equipment footer show the selected die's total chance.
Guaranteed critical abilities keep their own multipliers; normal crit rolls do
not double those again. Damage-over-time ticks cannot randomly crit. Armor and
shields still apply normally. Existing loadouts gain these effects automatically.

Tap **Gear** in the top HUD to view counts, merge, and equip. Old purchased
equipment is migrated. Repeat Farm clears give 72% of normal enemy chips.
Slower reward growth and faster upgrade, gear, and slot costs make repeat
clears useful while keeping the first slot and starter die affordable.
The current level is shown beside the selected die and on its deck tile. Hold
Upgrade to purchase successive affordable levels; releasing stops immediately.
Removing a die returns it to the collection with its level, purchased abilities,
skill payment/refund records and equipment intact. Off-board progress is saved
under `storedDice`, included in backups and restored when that die is placed
again. Combat charge, projectiles and temporary effects reset on removal.
Removing the last deployed die safely stops combat without clearing the wave
or renewing its kill rewards. Old saves without `storedDice` remain compatible.
The **Save** button in the top HUD can save immediately, download a full JSON
backup, import a current chessboard save from a JSON file or pasted text, and
reset local progress. Imports are checked and previewed before replacement;
reset requires a second click. Both active local save keys are updated together.
The **Gallery** button lists Fire and all 100 collectible dice, with descriptions,
specialties and ability upgrades. **Enemies** opens the searchable dictionary:
traits, abilities, counters and first encounter waves for all 36 new enemies.
Both screens can include legacy entries and pause play while open.

The active roster in `src/game/enemies/casinoRoster.js` introduces Chipling at
wave 1 and one regular enemy at waves 5, 10, ... 145. Six bosses debut at waves
25, 50, ... 150, then rotate every 25 waves. Themed groups combine disruptors
and support enemies. Legacy enemy IDs remain available for compatibility.
`src/game/combat/diceDebuffs.js` defines ten shared temporary dice debuffs;
`casinoAbilities.js` handles casting warnings, summons and boss phases.
Shuffle swaps only occupied unlocked slots, restores positions after four
seconds or source death, and saves each die's original position.
`enemyArt.js` supplies flat cartoon portraits shared by the dictionary and combat.
The 36 new enemy portraits are individually cropped transparent sprites in
`src/casino/assets/enemies/`. Their three 4×3 source sheets and image prompts
are kept in `artwork/enemy-sources/`; they use the original enemy atlas as a
style reference. Rebuild the cropped sprites with `python scripts/build-enemy-art.py`.
`statusVisuals.js` draws animated badges, rings, clocks, stars, fog and debuff
symbols on affected units; reduced motion keeps readable static badges.

Particles are capped, removed unit sprites are destroyed, and reduced motion
disables decorative bobbing, rolling and screen shake. Monster deaths burst into
short-lived confetti with a brief controlled shake. Projectiles leave color-matched
trails; hits, upgrades and tile unlocks have separate particle effects. The **+** button focuses the camera on
the selected die/slot; **↺** restores the whole board. These controls do not alter
world coordinates or placement hitboxes.

## Release

Support dice use **BUFF TARGET** in the selected die's panel to choose one other
deployed die anywhere on the board. This covers stat boosts, Warden protection,
Catalyst, Conductor, Oracle, Coupon/Cashback, Dragon Bond and rally skills, and
Fire's support evolutions. Links persist through saves, moves and swaps; removing
the target clears its link. Select the support die to see its animated connection.
An unassigned support die gives no ally buff until a target is chosen.

Run `npm.cmd test`, `node --test src/casino/*.test.js`, then
`npm.cmd run build`. Release files are in `production/`.
`npm.cmd run preview -- --port 4173` serves that production build.
Legacy marble/hero artwork stays in the repository but is not queued by the
active scene's asset loader.
