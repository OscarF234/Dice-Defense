import fs from 'node:fs';
import { MAP } from '../src/game/config.js';
import { Path } from '../src/game/core/Path.js';
import { meadowSVG } from '../src/game/rendering/MeadowArt.js';
import { MEADOW_ART } from '../src/game/rendering/MapArt.js';
const frameWidth = MAP.width + 140, frameHeight = frameWidth * 9 / 16;
const frame = `width="1920" height="1080" viewBox="-70 ${(MAP.height - frameHeight) / 2} ${frameWidth} ${frameHeight}"`;
const hrefs = Object.fromEntries(Object.entries(MEADOW_ART).map(([name, art]) =>
    [name, `data:image/png;base64,${fs.readFileSync(`public${art.url}`).toString('base64')}`]));
const svg = meadowSVG(MAP, new Path(MAP), hrefs).replace(/width="[^"]*" height="[^"]*" viewBox="[^"]*"/, frame);
fs.mkdirSync('art', { recursive: true });
fs.writeFileSync('art/green-meadow.svg', svg);
console.log('Exported 1920x1080 art/green-meadow.svg using the live map geometry.');
