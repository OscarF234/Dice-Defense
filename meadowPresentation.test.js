import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAP } from './src/game/config.js';
import { Path } from './src/game/core/Path.js';
import { MEADOW_ART, MEADOW_ATLAS, MEADOW_FRAMES, MEADOW_ROAD, PORTAL_FRAME, MEADOW_LANDMARKS } from './src/meadowV2/MapArt.js';
import { roadPolygon } from './src/meadowV2/RoadGeometry.js';
import { drawBattlefield, integrateAltarArtwork } from './src/meadowV2/Battlefield.js';

test('legacy props keep their atlas and the portal is a flat wall opening', () => {
    const png = readFileSync(new URL('./src/citadel/assets/citadel-props.png', import.meta.url));
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    assert.equal(png[25], 6, 'the atlas must retain RGBA transparency');
    const entries = Object.values(MEADOW_ART).filter(art => art.key === MEADOW_ATLAS.key);
    assert.equal(entries.length, 7);
    assert.equal(new Set(entries.map(art => art.key)).size, 1);
    for (const art of entries) {
        const [x, y, w, h] = MEADOW_FRAMES[art.frame];
        assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height, art.frame);
    }
    const portal = readFileSync(new URL('./src/citadel/assets/wall-portal.svg', import.meta.url), 'utf8');
    assert.ok(portal.includes('viewBox="0 0 96 256"'));
    const [x, y, w, h] = PORTAL_FRAME.bounds;
    assert.deepEqual([x, y, w, h], [0, 0, 96, 256]);
    assert.ok(MEADOW_LANDMARKS.portal.height > MEADOW_LANDMARKS.portal.width * 1.5, 'portal stays upright');
});

test('the illustrated road mask encloses the entire enemy movement centerline', () => {
    const path = new Path(MAP), polygon = roadPolygon(path, MEADOW_ROAD.widthOnMap / 2);
    function contains(point) {
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const a = polygon[i], b = polygon[j];
            if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
        }
        return inside;
    }
    for (let distance = 2; distance < path.length - 2; distance += 5) assert.ok(contains(path.at(distance)), `Road diverges at ${distance}`);
});

test('assembled art leaves every summoning center and both landmark anchors at their gameplay positions', () => {
    const images = [];
    const context = new Proxy({}, { get(target, key) {
        if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop() {} });
        return target[key] ?? (() => {});
    } });
    const texture = { has: () => false, add() {}, getContext: () => context, refresh() {}, getSourceImage: () => ({}) };
    const scene = {
        sim: { path: new Path(MAP), gridTiles: [] },
        cameras: { main: { setBackgroundColor() {} } },
        textures: { exists: () => false, get: () => texture, createCanvas: () => texture },
        add: {
            image(x, y, key, frame) {
                const object = { x, y, key, frame };
                for (const method of ['setOrigin', 'setDisplaySize', 'setDepth', 'setTint', 'setFlipX', 'setAlpha', 'setVisible', 'setPosition']) object[method] = () => object;
                images.push(object); return object;
            },
            graphics() { const g = { setDepth: () => g, setAlpha: () => g, clear: () => g, fillStyle: () => g, fillPoints: () => g }; return g; }
        }
    };
    drawBattlefield(scene);
    assert.equal(scene.altarSprites.size, 8);
    for (const spot of MAP.summonSpots) {
        assert.equal(scene.altarSprites.get(spot.id).x, spot.x);
        assert.equal(scene.altarSprites.get(spot.id).y, spot.y + 4);
    }
    for (const name of ['portal', 'sanctuary']) assert.equal(images.find(image => image.frame === MEADOW_ART[name].frame).x, MAP[name].x + (MEADOW_LANDMARKS[name].xOffset ?? 0));
    assert.equal(scene.portalSprite.y, MAP.portal.y + MEADOW_LANDMARKS.portal.bottomOffset);
});

test('dynamically created altar images resolve to one atlas frame without changing their position', () => {
    const sprite = { x: 300, y: 204, texture: { key: MEADOW_ART.altar.key }, frame: { name: '__BASE' },
        setFrame(name) { this.frame.name = name; return this; },
        setDisplaySize(width, height) { this.width = width; this.height = height; return this; } };
    let shadows = 0;
    const shadow = { setDisplaySize() { return this; }, setDepth() { return this; }, setAlpha() { return this; } };
    const scene = { altarSprites: new Map([[11, sprite]]), sim: { altars: [{ id: 11, x: 300, y: 200 }] },
        textures: { exists: () => true }, add: { image() { shadows++; return shadow; } } };
    integrateAltarArtwork(scene);
    assert.equal(sprite.frame.name, 'altar');
    assert.deepEqual([sprite.x, sprite.y, sprite.width, sprite.height], [300, 204, 70, 45]);
    integrateAltarArtwork(scene);
    assert.equal(shadows, 1, 'the contact shadow is added only once');
});
