import { MAP, HYPERION } from '../game/config.js';
import { MEADOW_ART, MEADOW_GROUND, MEADOW_ROAD, MEADOW_DECOR, MEADOW_ALTARS, MEADOW_LANDMARKS, registerMeadowFrames, decorClearOfPath } from './MapArt.js';
import { buildRoadTexture } from './RoadTexture.js';
import { roadPolygon } from './RoadGeometry.js';
import { contactShadow } from './ContactShadow.js';
import { MEADOW_STYLE } from './Palette.js';

export function drawBattlefield(scene) {
    scene.cameras.main.setBackgroundColor(MEADOW_STYLE.backdrop);
    registerMeadowFrames(scene);
    scene.meadowGround = scene.add.image(MEADOW_GROUND.x, MEADOW_GROUND.y, MEADOW_ART.ground.key)
        .setOrigin(0).setDisplaySize(MEADOW_GROUND.width, MEADOW_GROUND.height).setDepth(-30);
    scene.meadowRouteEdges = scene.add.graphics().setDepth(-20);
    drawMeadowRoute(scene);

    scene.meadowDecor = [];
    for (const item of MAP.chessGrid ? [] : MEADOW_DECOR) {
        const art = MEADOW_ART[item.art];
        const shadow = contactShadow(scene, item.x, item.y - 3, item.width * .88, item.height * .22, item.depth - .1, .7);
        const sprite = scene.add.image(item.x, item.y, art.key, art.frame)
            .setOrigin(0.5, 1).setDisplaySize(item.width, item.height).setDepth(item.depth);
        sprite.setTint(0xe5e6eb);
        if (item.flipX) sprite.setFlipX(true);
        scene.meadowDecor.push({ item, sprite, shadow });
    }
    scene.altarSprites = new Map();
    for (const spot of MAP.summonSpots) {
        const art = spot.elite ? MEADOW_ALTARS.elite : MEADOW_ALTARS.normal;
        const source = MEADOW_ART[spot.elite ? 'eliteAltar' : 'altar'];
        contactShadow(scene, spot.x, spot.y + 17, art.width * 1.16, 25, -9.1, .75);
        const sprite = scene.add.image(spot.x, spot.y + art.yOffset, source.key, source.frame)
            .setDisplaySize(art.width, art.height).setDepth(-9);
        scene.altarSprites.set(spot.id, sprite);
    }
    for (const name of MAP.hideSanctuary ? ['portal'] : ['portal', 'sanctuary']) {
        const art = MEADOW_LANDMARKS[name], landmark = MAP[name];
        if (name === 'portal') {
            // The opening is a flat recess in the existing wall, with no separate
            // gate, pedestal or ground shadow projecting onto the battlefield.
            scene.portalSprite = scene.add.image(landmark.x + art.xOffset, landmark.y + art.bottomOffset, MEADOW_ART.portal.key, MEADOW_ART.portal.frame)
                .setOrigin(.5, 1).setDisplaySize(art.width, art.height).setDepth(-8);
            continue;
        }
        const shadow = contactShadow(scene, landmark.x, landmark.y + art.bottomOffset - 8, art.width * 1.14, 34, -8.1, .8);
        const sprite = scene.add.image(landmark.x, landmark.y + art.bottomOffset, MEADOW_ART[name].key, MEADOW_ART[name].frame)
            .setOrigin(0.5, 1).setDisplaySize(art.width, art.height).setDepth(-8).setTint(0xf0f0ef);
    }
    scene.altarHighlights = scene.add.graphics().setDepth(-4);
    scene.meadowAtmosphere = scene.add.graphics().setDepth(-7.9).setAlpha(.5);
    updateMeadowScenery(scene);
}

export function drawMeadowRoute(scene) {
    const edges = scene.meadowRouteEdges;
    if (!edges) return;
    const path = scene.sim.path;
    edges.clear();
    for (const [width, color, alpha] of [[56, MEADOW_STYLE.verge, .18], [50, MEADOW_STYLE.vergeLight, .96], [45, MEADOW_STYLE.roadLip, .82], [43, MEADOW_STYLE.roadEdge, .96]]) {
        edges.fillStyle(typeof color === 'string' ? parseInt(color.replace('#', ''), 16) : color, alpha).fillPoints(roadPolygon(path, width / 2), true);
    }
    const xs = path.points.map(p => p.x), ys = path.points.map(p => p.y);
    const x = Math.floor(Math.min(...xs) - 40), y = Math.floor(Math.min(...ys) - 40);
    const bounds = { ...MEADOW_ROAD, x, y, width: Math.ceil(Math.max(...xs) - x + 40), height: Math.ceil(Math.max(...ys) - y + 40) };
    // Release the image before regenerating the same canvas texture on resize.
    scene.meadowRoad?.destroy();
    const roadKey = buildRoadTexture(scene, path, bounds);
    scene.meadowRoad = scene.add.image(x, y, roadKey).setOrigin(0).setDepth(-19);
}

export function updateMeadowScenery(scene) {
    for (const { item, sprite, shadow } of scene.meadowDecor ?? []) {
        const visible = !MAP.chessGrid && decorClearOfPath(item, scene.sim.path);
        sprite.setVisible(visible); shadow.setVisible(visible);
    }
    if (scene.portalSprite) {
        const art = MEADOW_LANDMARKS.portal;
        scene.portalSprite.setPosition(MAP.portal.x + art.xOffset, MAP.portal.y + art.bottomOffset);
    }
}

export function fitMeadowGround(scene) {
    if (!scene.meadowGround) return;
    const zoom = scene.cameras.main.zoom;
    const width = Math.max(MEADOW_GROUND.width, scene.scale.width / zoom + 30,
        (scene.scale.height / zoom + 30) * (MEADOW_GROUND.width / MEADOW_GROUND.height));
    const height = width * MEADOW_GROUND.height / MEADOW_GROUND.width;
    scene.meadowGround.setPosition((MAP.width - width) / 2, (MAP.height - height) / 2).setDisplaySize(width, height);
}

// Optional placement extensions can create an image using only the texture key.
// Resolve that image to its atlas frame without changing their placement rules.
export function integrateAltarArtwork(scene) {
    for (const [id, sprite] of scene.altarSprites ?? []) {
        if (sprite.texture?.key !== MEADOW_ART.altar.key || sprite.frame?.name !== '__BASE') continue;
        const spot = scene.sim.altars?.find(altar => altar.id === id);
        const art = spot?.elite ? MEADOW_ALTARS.elite : MEADOW_ALTARS.normal;
        sprite.setFrame(spot?.elite ? 'eliteAltar' : 'altar').setDisplaySize(art.width, art.height);
        contactShadow(scene, sprite.x, sprite.y - art.yOffset + 17, art.width * 1.16, 25, -9.1, .75);
    }
}

export function drawMeadowLife(scene, time) {
    const g = scene.meadowAtmosphere;
    g.clear();
    if (scene.reducedMotion) return;
    // Slow fireflies hover around the sacred stones; they never mask the road.
    for (let i = 0; !MAP.chessGrid && MAP.summonSpots.length && i < 18; i++) {
        const spot = MAP.summonSpots[i % MAP.summonSpots.length];
        const phase = time / 2400 + i * 2.7;
        const x = spot.x + Math.sin(phase * .47) * (39 + i % 3 * 11);
        const y = spot.y + Math.cos(phase * .61) * 22 - 24;
        const alpha = .15 + (Math.sin(phase * 2 + i) + 1) * .15;
        g.fillStyle(0xfff0b5, alpha * .13).fillCircle(x, y, 5);
        g.fillStyle(0xfff3bf, alpha).fillCircle(x, y, 1.1);
    }
    const { x, y } = MAP.portal;
    const openingX = x + MEADOW_LANDMARKS.portal.xOffset;
    g.fillStyle(0xb990e4, .025 + (Math.sin(time / 850) + 1) * .015).fillEllipse(openingX, y - 28, 21, 66);
    for (let i = 0; i < 5; i++) {
        const t = time / 1700 + i * Math.PI * .4;
        g.fillStyle(0xc2ace2, .25).fillCircle(openingX + Math.cos(t) * 9, y - 28 + Math.sin(t) * 32, .9);
    }
    if (!MAP.hideSanctuary) {
        const sanctuary = MAP.sanctuary;
        g.fillStyle(0xffe9a6, .04 + (Math.sin(time / 1100) + 1) * .018).fillCircle(sanctuary.x, sanctuary.y - 7, 14);
        for (let i = 0; i < 3; i++) {
            const t = time / 2100 + i * Math.PI * .72;
            g.fillStyle(0xffe9b2, .24).fillCircle(sanctuary.x + Math.sin(t) * 29, sanctuary.y - 26 + Math.cos(t) * 15, 1);
        }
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
        scene.altarSprites?.get(spot.id)?.setTint(occupant || highlighted ? 0xfff4dc : 0xd4dbe3);
        if (occupant && !highlighted) {
            g.lineStyle(1, MEADOW_STYLE.gold, .2);
            g.strokeEllipse(spot.x, spot.y + 1, spot.elite ? 68 : 57, spot.elite ? 43 : 37);
        }
        if (!highlighted && !scene.placement) continue;
        const alpha = highlighted ? .72 : available ? .24 : .08;
        const color = available && eligible ? (spot.elite ? MEADOW_STYLE.gold : MEADOW_STYLE.available) : occupant && !scene.placement ? MEADOW_STYLE.gold : 0xb78872;
        g.lineStyle(highlighted ? 2 : 1.1, color, alpha);
        g.strokeEllipse(spot.x, spot.y - (spot.elite ? 4 : 0), spot.elite ? 71 : 61, spot.elite ? 51 : 45);
        if (highlighted && available) {
            g.fillStyle(color, .06).fillEllipse(spot.x, spot.y - 1, 57, 40);
            const pulse = scene.reducedMotion ? .3 : .2 + (Math.sin(time / 550) + 1) * .1;
            g.lineStyle(1, color, pulse).strokeEllipse(spot.x, spot.y - 1, spot.elite ? 88 : 76, spot.elite ? 62 : 55);
        }
    }
}
