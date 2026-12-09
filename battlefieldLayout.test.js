import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { MAP } from './src/game/config.js';
import { Simulation } from './src/game/systems/Simulation.js';
import { Path } from './src/game/core/Path.js';
import { layoutMetrics, mapForBattlefieldLayout, relocateAltars, validBattlefieldLayout } from './src/battlefieldLayout.js';
import { MEADOW_DECOR, MEADOW_LANDMARKS, decorClearOfPath } from './src/meadowV2/MapArt.js';
import { drawBattlefield, drawMeadowLife, updateMeadowScenery } from './src/meadowV2/Battlefield.js';
registerHooks({ load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return next(url, context);
} });
const { installResponsiveBattlefield } = await import('./src/responsiveBattlefield.js');
const layout = (pixelWidth, pixelHeight) => ({ version: 2, pixelWidth, pixelHeight });

test('long switchbacks preserve the original wide camera, start at the edge and exit off screen', () => {
    const originalLength = new Path(MAP).length;
    for (const [width, height] of [[1920, 790], [1366, 620], [900, 600], [390, 650]]) {
        const map = mapForBattlefieldLayout(layout(width, height)), path = new Path(map), m = layoutMetrics(layout(width, height));
        assert.equal(map.width, 1280); assert.equal(map.height, 640);
        const top = width < 651 ? 110 : 76;
        assert.equal(m.zoom, Math.max(.1, Math.min((width - 58) / 1295, (height - top - 45) / 652)));
        assert.deepEqual(path.at(0), map.portal);
        assert.equal(map.portal.x, m.left + 60, 'spawn position remains unchanged');
        assert.ok(path.at(path.length).x > m.right + 80);
        const ys = path.points.map(p => p.y);
        assert.ok(Math.max(...ys) - Math.min(...ys) >= 448);
        assert.ok(path.length > originalLength * 2.1);
        assert.ok(Math.min(...ys) >= m.top);
        assert.equal(map.hideSanctuary, true); assert.equal(map.blocked.length, 1);
    }
    assert.equal(validBattlefieldLayout(layout(NaN, 700)), false);
});

test('legacy altar investments move to valid nearby ground and remain valid across viewport sizes', () => {
    const old = MAP.summonSpots.map(s => ({ ...s }));
    const first = layout(1920, 790), second = layout(1366, 620);
    const path = new Path(mapForBattlefieldLayout(first));
    const migrated = relocateAltars(old, path, null, first, 30);
    const prior = [];
    for (const altar of migrated) { assert.ok(path.canPlace(altar.x, altar.y, 30, prior), `legacy altar ${altar.id}`); prior.push(altar); }
    assert.deepEqual(migrated.map(a => a.id), old.map(a => a.id));
    const resizedPath = new Path(mapForBattlefieldLayout(second));
    const resized = relocateAltars(migrated, resizedPath, first, second, 30), placed = [];
    for (const altar of resized) { assert.ok(resizedPath.canPlace(altar.x, altar.y, 30, placed)); placed.push(altar); }
});

test('main battlefield has a flat wall portal without freestanding props or a ground shadow', () => {
    const original = structuredClone(MAP);
    try {
        Object.assign(MAP, mapForBattlefieldLayout(layout(1920, 790)));
        MAP.chessGrid = true;
        const images = [], graphics = () => { const g = new Proxy({}, { get: (o, key) => o[key] ?? (() => g) }); return g; };
        const context = new Proxy({}, { get: (_, key) => key === 'createRadialGradient' || key === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {} });
        const texture = { has: () => false, add() {}, getContext: () => context, refresh() {}, getSourceImage: () => ({}) };
        const scene = { sim: { path: new Path(MAP), gridTiles: [] }, cameras: { main: { setBackgroundColor() {} } },
            textures: { exists: () => false, get: () => texture, createCanvas: () => texture },
            add: { graphics, image(x, y, key, frame) {
                const image = { x, y, key, frame, visible: true };
                for (const method of ['setOrigin', 'setDisplaySize', 'setDepth', 'setTint', 'setFlipX', 'setAlpha', 'destroy']) image[method] = () => image;
                image.setPosition = (x, y) => Object.assign(image, { x, y });
                image.setVisible = visible => Object.assign(image, { visible });
                images.push(image); return image;
            } } };
        drawBattlefield(scene);
        assert.equal(images.some(i => i.frame === 'sanctuary'), false);
        assert.equal(scene.portalSprite.x, MAP.portal.x + MEADOW_LANDMARKS.portal.xOffset);
        assert.equal(scene.portalSprite.y, MAP.portal.y + MEADOW_LANDMARKS.portal.bottomOffset);
        assert.equal(scene.portalShadow, undefined, 'a wall opening has no detached floor shadow');
        assert.equal(scene.meadowDecor.length, 0, 'loose props and their shadows are not created');
        MAP.portal = { x: MAP.portal.x + 20, y: MAP.portal.y + 4 };
        updateMeadowScenery(scene);
        assert.deepEqual([scene.portalSprite.x, scene.portalSprite.y], [MAP.portal.x + MEADOW_LANDMARKS.portal.xOffset, MAP.portal.y + MEADOW_LANDMARKS.portal.bottomOffset], 'resize follows the spawn point');
        const effects = [];
        scene.meadowAtmosphere = new Proxy({}, { get: (_, key) => (...args) => { effects.push([key, ...args]); return scene.meadowAtmosphere; } });
        drawMeadowLife(scene, 500);
        assert.equal(effects.filter(([key]) => key === 'fillCircle').length, 5, 'only the five portal wisps remain');
        assert.ok(effects.filter(([key]) => key === 'fillCircle').every(([, x, y]) => Math.abs(x - (MAP.portal.x + MEADOW_LANDMARKS.portal.xOffset)) <= 9 && Math.abs(y - (MAP.portal.y - 28)) <= 32));
        assert.equal(decorClearOfPath({ x: MAP.portal.x, y: MAP.portal.y + 30, width: 50, height: 60 }, scene.sim.path), false);
    } finally { for (const key of Object.keys(MAP)) delete MAP[key]; Object.assign(MAP, original); }
});

test('live resize keeps the Path object, hero levels, altar IDs, enemy progress and layout save metadata', () => {
    const original = structuredClone(MAP);
    try {
        const sim = new Simulation(), hero = sim.place(340, 290); hero.level = 7;
        sim.altars = [{ id: hero.slotId, x: hero.x, y: hero.y }]; MAP.summonSpots.length = 0;
        const path = sim.path;
        const enemy = { progress: path.length * .4 }; sim.enemies = [enemy];
        const camera = { setZoom(zoom) { this.zoom = zoom; return this; }, centerOn(x, y) { this.center = [x, y]; return this; } };
        const scene = { sim, ui: { root: { querySelector: () => ({ clientWidth: 1920, clientHeight: 790 }) } },
            scale: { width: 1920, height: 790 }, cameras: { main: camera } };
        installResponsiveBattlefield(scene);
        assert.equal(sim.path, path); assert.equal(hero.level, 7); assert.ok(Math.abs(enemy.progress / path.length - .4) < 1e-8);
        const id = sim.altars[0].id;
        scene.scale.width = 1366; scene.scale.height = 620; scene.fitBattlefield();
        assert.equal(sim.altars[0].id, id); assert.equal(hero.x, sim.altars[0].x); assert.equal(hero.y, sim.altars[0].y);
        assert.ok(Math.abs(enemy.progress / path.length - .4) < 1e-8);
        const saved = sim.snapshot(); assert.ok(validBattlefieldLayout(saved.battlefieldLayout));
        const validationPath = new Path(mapForBattlefieldLayout(saved.battlefieldLayout));
        assert.ok(validationPath.canPlace(sim.altars[0].x, sim.altars[0].y, 30, []));
        const m = layoutMetrics(saved.battlefieldLayout);
        assert.deepEqual(camera.center, [m.centerX, m.centerY]);
    } finally { for (const key of Object.keys(MAP)) delete MAP[key]; Object.assign(MAP, original); }
});
