import { MEADOW_ART } from './meadowV2/MapArt.js';
import { meadowSVG } from './meadowV2/MeadowArt.js';
import { drawBattlefield, fitMeadowGround, drawAltarHighlights, drawMeadowLife } from './meadowV2/Battlefield.js';
import { MAP } from './game/config.js';

// Use the illustrated map in the main game while keeping gameplay and UI intact.
export function installIllustratedMeadow(scene) {
    const preload = scene.preload.bind(scene);
    scene.preload = function preloadIllustratedMeadow() {
        preload();
        const queued = new Set();
        for (const art of Object.values(MEADOW_ART)) {
            if (queued.has(art.key)) continue;
            this.load.image(art.key, art.url); queued.add(art.key);
        }
        const svg = meadowSVG(MAP, this.sim.path);
        this.load.svg('green-meadow-art-v2', `data:image/svg+xml;base64,${btoa(svg)}`, { scale: 1.25 });
    };
    scene.drawMap = function drawIllustratedMeadow() { drawBattlefield(this); };
    const fit = scene.fitBattlefield.bind(scene);
    scene.fitBattlefield = function fitIllustratedMeadow() {
        fit();
        fitMeadowGround(this);
    };
    const draw = scene.drawUnits.bind(scene);
    scene.drawUnits = function drawIllustratedAltarHighlights(time) {
        draw(time);
        // Replace the legacy meadow's altar fireflies and removed-sanctuary glow.
        drawMeadowLife(this, time);
        drawAltarHighlights(this, time);
        const spot = MAP.summonSpots.find(item => item.id === this.ui.selectedSpotId);
        if (spot) this.altarHighlights.lineStyle(2.5, 0xffdfa0, .95).strokeEllipse(spot.x, spot.y, 72, 50);
    };
}
