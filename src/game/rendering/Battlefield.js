import { MAP, HYPERION } from '../config.js';
import { MEADOW_BOUNDS } from './MeadowArt.js';
import { MEADOW_ART } from './MapArt.js';

export function drawBattlefield(scene) {
    scene.cameras.main.setBackgroundColor('#355f42');
    const b = MEADOW_BOUNDS;
    const ground = MEADOW_ART.ground;
    scene.add.image(ground.x, ground.y, ground.key).setOrigin(0).setDisplaySize(ground.width, ground.height).setDepth(-20);
    scene.add.image(b.x, b.y, 'green-meadow-art').setOrigin(0).setDisplaySize(b.width, b.height).setDepth(-10);
    for (const name of ['portal', 'sanctuary']) {
        const art = MEADOW_ART[name], landmark = MAP[name];
        scene.add.image(landmark.x + art.xOffset, landmark.y + art.bottomOffset, art.key)
            .setOrigin(0.5, 1).setDisplaySize(art.width, art.height).setDepth(-9);
    }
    scene.altarHighlights = scene.add.graphics().setDepth(-4);
    scene.meadowAtmosphere = scene.add.graphics().setDepth(2);
}

export function drawMeadowLife(scene, time) {
    const g = scene.meadowAtmosphere;
    g.clear();
    if (scene.reducedMotion) return;
    // Slow fireflies hover around the sacred stones; they never mask the road.
    for (let i = 0; i < 18; i++) {
        const spot = MAP.summonSpots[i % MAP.summonSpots.length];
        const phase = time / 2400 + i * 2.7;
        const x = spot.x + Math.sin(phase * .47) * (39 + i % 3 * 11);
        const y = spot.y + Math.cos(phase * .61) * 22 - 24;
        const alpha = .15 + (Math.sin(phase * 2 + i) + 1) * .15;
        g.fillStyle(0xfff0b5, alpha * .13).fillCircle(x, y, 5);
        g.fillStyle(0xfff3bf, alpha).fillCircle(x, y, 1.1);
    }
    const { x, y } = MAP.portal;
    g.fillStyle(0xb990e4, .035 + (Math.sin(time / 850) + 1) * .025).fillEllipse(x, y - 12, 31, 41);
    for (let i = 0; i < 5; i++) {
        const t = time / 1700 + i * Math.PI * .4;
        g.fillStyle(0xc2ace2, .28).fillCircle(x + Math.cos(t) * 15, y - 8 + Math.sin(t) * 26, 1.2);
    }
    const sanctuary = MAP.sanctuary;
    g.fillStyle(0xffe9a6, .04 + (Math.sin(time / 1100) + 1) * .018).fillCircle(sanctuary.x, sanctuary.y - 7, 14);
    for (let i = 0; i < 3; i++) {
        const t = time / 2100 + i * Math.PI * .72;
        g.fillStyle(0xffe9b2, .24).fillCircle(sanctuary.x + Math.sin(t) * 29, sanctuary.y - 26 + Math.cos(t) * 15, 1);
    }
}

export function drawAltarHighlights(scene, time) {
    const g = scene.altarHighlights;
    g.clear();
    const hover = scene.previewPoint && scene.sim.path.spotAt(scene.previewPoint.x, scene.previewPoint.y);
    const selected = scene.sim.towers.find(t => t.id === scene.ui.selectedId);
    for (const spot of MAP.summonSpots) {
        const occupant = scene.sim.towers.find(t => t.slotId === spot.id);
        const highlighted = hover?.id === spot.id || selected?.slotId === spot.id;
        const available = !occupant || (scene.placement === 'move' && occupant.id === scene.ui.selectedId);
        const eligible = scene.placement === 'move' || scene.sim.economy.gold >= HYPERION.cost;
        if (!highlighted && !scene.placement) continue;
        const alpha = highlighted ? .85 : available ? .3 : .1;
        const color = available && eligible ? (spot.elite ? 0xffdf98 : 0xc5e6c1) : occupant && !scene.placement ? 0xffdf98 : 0xc68d75;
        g.lineStyle(highlighted ? 2 : 1.1, color, alpha);
        g.strokeEllipse(spot.x, spot.y - (spot.elite ? 4 : 0), spot.elite ? 71 : 61, spot.elite ? 51 : 45);
        if (highlighted && available) {
            g.fillStyle(color, .06).fillEllipse(spot.x, spot.y - 1, 57, 40);
            const pulse = scene.reducedMotion ? .3 : .2 + (Math.sin(time / 550) + 1) * .1;
            g.lineStyle(1, color, pulse).strokeEllipse(spot.x, spot.y - 1, spot.elite ? 88 : 76, spot.elite ? 62 : 55);
        }
    }
}
