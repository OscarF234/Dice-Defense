# Green Meadow illustrated artwork

The commercial-game reference screenshot mentioned in the request was not available in this conversation. These assets follow the written art direction and use an original composition. The built-in image-generation tool created the PNGs; they are not traced or copied from another game's map.

## Assets

All final game PNGs are in `public/assets/maps/green-meadow/`. The new files are versioned so the earlier artwork remains intact:

| File | Purpose |
| --- | --- |
| `terrain-v2.png` | Detailed grassy ground plate |
| `road-surface-v2.png` | Painted earth and stone texture, clipped to the live path |
| `tree-v2.png` | Transparent sacred meadow tree prop |
| `shrub-v2.png` | Transparent flowering vegetation cluster |
| `ruins-v2.png` | Transparent Greek column and stone cluster |
| `pond-v2.png` | Transparent small meadow spring |
| `altar-v2.png` | Standard sacred summoning platform, used seven times |
| `elite-altar-v2.png` | Ornate special platform, used once |
| `portal-v2.png` | Corrupted portal landmark |
| `sanctuary-v2.png` | Sacred temple landmark |

`MapArt.js` stores the Phaser texture keys, placement dimensions, prop positions, and depth. `Battlefield.js` loads the terrain, decorations, landmarks, and eight altar sprites. `RoadGeometry.js` builds a subtly irregular outline from the existing sampled enemy route; `RoadTexture.js` clips the illustrated road surface to that exact outline. `MeadowArt.js` creates the matching transparent path-edge layer and the self-contained 1920×1080 SVG preview. The interactive slot locations and hit areas still come from `config.js` and `Path.js`.

Run `npm test`, `npm run build`, and `npm run map:export` from this working copy. The last command writes `art/green-meadow.svg` at 1920×1080. Run `npm run dev` here to play the integrated version.

## Image-generation prompt set

Shared style for every illustrated asset: *Original premium 2D hand-painted cartoon fantasy tower-defense game art, slightly angled overhead perspective, crisp deliberate edge control, layered cel-painted shading and fine brush texture, rich botanical detail, warm sunlight and soft shadows, a cohesive lush Greek meadow palette, strong game-scale readability. No photorealism, 3D, cinematic concept-art composition, text, UI, or unrelated characters.* Transparent background was requested for every isolated prop and landmark.

- **Terrain:** Wide 16:9 full-bleed green meadow ground plane with varied grass blades, sun-washed and shaded patches, sparse tiny flowers, moss and stones, natural botanical clusters near the outer edges, calm open center; no road, towers, portal, temple, water or figures.
- **Road:** Full-bleed warm ochre compacted-earth and worn-stone surface texture with fine pebbles, dusty patches and subtle hand-painted micro-detail; no edges, curves, grass, shadows or scenery so it can be masked to any route.
- **Tree:** One isolated ancient compact tree with rounded layered emerald foliage, warm leaf highlights, twisted short trunk, vines, roots, blooms and painted contact shadow.
- **Shrub:** One isolated wide, low, asymmetric cluster of leafy bushes, ferns, tall grass, lavender and yellow flowers, small stones and contact shadow.
- **Ruins:** One isolated low Greek ruin cluster with two broken fluted marble columns, carved capital, weathered stone blocks, moss, ivy and flowers.
- **Pond:** One isolated small irregular teal meadow spring with delicate ripples, stones, reeds, flowers and natural grass transition.
- **Altar:** One empty circular low Greek summoning dais in 3/4 overhead view, pale ivory masonry, sun and meander engraving, restrained gold inlay, open central standing area and stepped edge.
- **Elite altar:** One empty, more ornate circular sacred dais with radial sun carving, golden bronze inlay, fluted marble edge, four guardian stones and a restrained warm sacred glow.
- **Portal:** One corrupted entrance formed by a weathered, cracked Greek stone arch with a purple-black rift, restrained turquoise energy, bronze detail, moss and a few floating shards.
- **Sanctuary:** One compact elegant Greek temple facade with columns, triangular pediment, pale stone steps, carved sun emblem, warm amber doorway light and restrained ivy.
