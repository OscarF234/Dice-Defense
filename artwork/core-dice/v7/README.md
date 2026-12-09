# Illustrated artifact dice

Original individual PNG masters generated with the built-in image generation tool. The active registry is `src/casino/coreRoster.js`; historical dice are preserved but are not regenerated.

## Visual direction

Nearly square bodies, pale faces, bold central ability emblems, themed illustrated frames, dark cartoon outlines and restrained upper-left highlights. All sprites use the same shallow 2D perspective. No faces, scenes, or baked progression dots.

The first six representatives (Fire, Dart, Cannon, Frost, Lightning, Ricochet) were integrated into the actual battlefield, bottom bar and Gallery before extending the collection. The user approved their artwork and requested faded middles with dots overlaid on the face. The shared runtime treatment implements that revision while keeping frames vivid.

## Configuration

- `style.json`: art specification and the approved presentation revision.
- `prompts.json`: actual generation prompts; initial bottom-rail instructions remain as provenance, superseded by the runtime pip treatment.
- `remaining-designs.json`: individual identities for the other 24 active dice.
- `src/casino/artifactPresentation.js`: central fade strength/shape and pip spacing/radius.
- `src/casino/coreArt.js`: explicit ID-to-individual-sprite mapping.
- `src/casino/assets/core/manifest.json`: every active and archived ID, source/export path, rarity, size and hash.
- `src/casino/arcadeVisuals.css`: portrait pip outlines and menu presentation.

Ordinary levels do not change pips. Purchased major skills determine the one-to-six pip count. The same asset, fade and arrangement are used for battlefield sprites and menu portraits.

## Export and validation

Run `python scripts/export-collectible-dice.py`, `python scripts/finalize-dice-art.py`, then `node scripts/core-dice-manifest.mjs`. The exporter checks transparency, trims empty padding, fits the original artwork inside a 512px canvas, and creates individual WebP files. There are no atlas boundaries or contact sheets in game textures.

`python scripts/review-artifact-dice.py` creates an inspection sheet at 110, 64 and 48 pixels. It is not loaded by the game.

The disposable review scene at `/artwork/core-dice/viewport-review.html` uses in-memory save storage. Its local PNG receiver is started with `node scripts/art-review-capture-server.mjs`. The review exports the actual Phaser render and DOM presentation into `artwork/core-dice/reviews`; it does not alter the player's save.
