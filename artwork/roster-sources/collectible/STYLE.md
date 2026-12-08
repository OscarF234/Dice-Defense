# Collectible dice art direction

The authoritative collection is `src/casino/roster100.js`: 100 existing IDs,
names, rarities and abilities. Artwork changes never change those values.

## Shared construction

- Plump rounded die body, mostly front view, shallow top and narrow right face.
- Rounded corners approximately 16% of body width; dark aubergine outline
  approximately 3% of body width, matching the illustrated enemy collection.
- Two or three broad shading tones. Warm upper-left light, darker bottom/right.
- A restrained highlight and recessed pips on top/side faces.
- One dominant sculpted motif with expressive eyes; small thematic attachments
  may break the silhouette. The recognizable die body remains the main shape.
- Distinct saturated primary colors. No printed labels, numbers, frames or bases.
- Common/Rare: simple charming toys. Epic: distinctive elemental silhouettes.
  Legendary/Mythic: richer accents and ornament, still readable at 48–64px.
- Transparent RGBA masters. No generated ground shadow or baked rarity glow.

## Production

Built-in imagegen creates the artwork using the approved representative sheet
and `artwork/enemy-sources/01-basic.png` as references. Exact prompts are saved
in `prompts.json`. Existing flat illustrations are retained as old masters.

`representatives.png` establishes Dart, Flame, Frost, Cannon, Lucky, Flame Dragon,
Haste and Dragon Emperor. These reviewed designs remain the final versions.

Each category master contains five columns and two rows, in registry order.
`python scripts/build-collectible-dice.py` exports one 384×384 transparent WebP
per die, with a 348px maximum artwork extent. No sheet is rendered as a unit.
The manifest records the exact source cell, crop rectangle, ID, rarity and hash.
The same individual sprite is used in combat, portraits, Gallery and summoning.

The reference for silhouette simplicity and mobile readability is the official
[Random Dice listing](https://apps.apple.com/us/app/random-dice-defense/id1462877149).
Characters, motifs, faces and palettes are original to this project.
