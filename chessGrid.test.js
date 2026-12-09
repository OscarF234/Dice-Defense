import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { MAP, GAME } from './src/game/config.js';
import { Simulation } from './src/game/systems/Simulation.js';
import { Path } from './src/game/core/Path.js';
import { GRID_RULES, createChessGrid, gridTileAt, tileTouchesRoad } from './src/chessGrid.js';
import { mapForBattlefieldLayout } from './src/battlefieldLayout.js';
import { installEnemySystem } from './src/enemySystem.js';
import { installSolarSkills } from './src/solarSkills.js';
import { installScrollProgression } from './src/scrollProgression.js';
import { installChessGridRendering, GRID_MARBLE_ART, drawTileSelection } from './src/chessGridRendering.js';
import { LOCKED_MARBLE_KEY, LOCKED_MARBLE_FILTER } from './src/chessGridMaterials.js';
registerHooks({ load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return next(url, context);
} });
const { installChessGrid } = await import('./src/chessGridPlacement.js');
const { installResponsiveBattlefield } = await import('./src/responsiveBattlefield.js');
const original = structuredClone(MAP);
function resetMap() { for (const key of Object.keys(MAP)) delete MAP[key]; Object.assign(MAP, structuredClone(original)); }
function setup(values = new Map(), options = {}) {
    resetMap();
    globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const sim = new Simulation();
    const camera = { setZoom() { return this; }, centerOn() { return this; } };
    const scene = { sim, ui: { text() {}, render() {}, root: { querySelector: () => ({ clientWidth: 1920, clientHeight: 790 }) } },
        scale: { width: 1920, height: 790 }, cameras: { main: camera } };
    installResponsiveBattlefield(scene); installChessGrid(scene, { presentation: false, ...options });
    installEnemySystem(scene); installSolarSkills(scene); installScrollProgression(scene);
    return { sim, scene, values };
}

test('regular mode advances after a clear while Farm repeats its selected wave', () => {
    try {
        const { sim } = setup(new Map(), { continuousPush: true });
        sim.progression.highestCleared = 0;
        sim.progression.highestReached = 0;
        const tile = sim.gridTiles[0];
        sim.unlockTile(tile.id); sim.place(tile.x, tile.y);
        sim.startWave(); assert.equal(sim.wave, 1);
        sim.finishWave(); assert.equal(sim.phase, 'intermission');
        sim.step(GAME.intermission + .01); assert.equal(sim.wave, 2);
        sim.switchMode('farm', 1); assert.equal(sim.phase, 'intermission');
        sim.step(GAME.intermission + .01); assert.equal(sim.wave, 1);
        sim.finishWave(); sim.step(GAME.intermission + .01); assert.equal(sim.wave, 1);
        sim.switchMode('push'); sim.step(GAME.intermission + .01); assert.equal(sim.wave, 2);
    } finally { resetMap(); }
});

test('large chessboard omits every square overlapping the full road and keeps stable tile IDs', () => {
    const layouts = [[1920, 790], [1366, 620], [390, 650]];
    let ids;
    for (const [pixelWidth, pixelHeight] of layouts) {
        const path = new Path(mapForBattlefieldLayout({ version: 4, pixelWidth, pixelHeight }));
        const tiles = createChessGrid(path);
        assert.equal(tiles.length, 28);
        assert.ok(tiles.every(tile => !tile.unlocked && !tileTouchesRoad(tile, path)));
        for (let distance = 0; distance < path.length; distance += 5) {
            const point = path.at(distance); assert.equal(gridTileAt(tiles, point.x, point.y), null);
        }
        if (ids) assert.deepEqual(tiles.map(t => t.id), ids); else ids = tiles.map(t => t.id);
    }
});

test('tiles cost gold once; locked squares and road gaps cannot hold a hero', () => {
    try {
        const { sim } = setup(), tile = sim.gridTiles[0], next = sim.gridTiles[1];
        const gold = sim.economy.gold;
        assert.equal(sim.tileUnlockCost, 90);
        assert.equal(sim.place(tile.x, tile.y), null); assert.equal(sim.economy.gold, gold);
        assert.equal(sim.unlockTile(tile.id), true); assert.equal(sim.economy.gold, gold - GRID_RULES.unlockCost);
        assert.equal(sim.tileUnlockCost, 115);
        assert.equal(sim.unlockTile(tile.id), false); assert.equal(sim.economy.gold, gold - GRID_RULES.unlockCost);
        assert.equal(sim.tileUnlockCost, 115, 'duplicate purchase does not raise the price');
        const hero = sim.place(tile.x, tile.y); assert.ok(hero); assert.equal(hero.slotId, tile.id);
        assert.equal(sim.move(hero.id, next.x, next.y), false);
        assert.equal(sim.unlockTile(next.id), false, 'old flat price is no longer enough');
        assert.equal(sim.tileUnlockCost, 115, 'failed purchase does not raise the price');
        sim.economy.gold = 115;
        assert.equal(sim.unlockTile(next.id), true); assert.equal(sim.economy.gold, 0);
        assert.equal(sim.tileUnlockCost, 140);
        assert.equal(sim.place(next.x, next.y), null, 'one copy of each obtained hero');
        assert.equal(sim.move(hero.id, next.x, next.y), true); assert.equal(tile.unlocked, true);
        assert.equal(sim.place(160, 320), null); assert.equal(sim.unlockTile(-1), false);
        const third = sim.gridTiles[2]; assert.equal(sim.unlockTile(third.id), false, 'insufficient gold cannot unlock');
    } finally { resetMap(); }
});

test('unlocked tiles, deployed hero, skills, scrolls, gold and Farm progress survive reload', () => {
    try {
        const { sim, scene, values } = setup(); sim.economy.gold = 10000;
        const tiles = sim.gridTiles.slice(0, 3); for (const tile of tiles) sim.unlockTile(tile.id);
        const hero = sim.place(tiles[1].x, tiles[1].y); hero.level = 6;
        for (const id of ['sunscorch', 'awakening', 'firstLight']) assert.equal(scene.solarSkills.buy(hero, id), true);
        sim.summonScrolls = 12; sim.progression.highestCleared = 30; sim.progression.highestReached = 31; sim.switchMode('farm', 25);
        scene.persist(); const expected = sim.snapshot();
        const restored = setup(values);
        assert.deepEqual(restored.sim.snapshot().unlockedTiles, expected.unlockedTiles);
        assert.equal(restored.sim.tileUnlockCost, 165, 'global price progression survives reload');
        assert.equal(restored.sim.towers[0].slotId, hero.slotId); assert.equal(restored.sim.towers[0].level, 6);
        assert.deepEqual(restored.sim.towers[0].solarSkills.purchased, hero.solarSkills.purchased);
        assert.equal(restored.sim.summonScrolls, 12); assert.equal(restored.sim.economy.gold, expected.gold);
        assert.equal(restored.sim.progression.mode, 'farm'); assert.equal(restored.sim.progression.farmWave, 25);
    } finally { resetMap(); }
});

test('existing paid altars become unlocked squares without charging again or losing hero progression', () => {
    try {
        const legacy = { version: 1, mapId: MAP.id, gold: 200, credits: {}, summonScrolls: 9,
            progression: { highestCleared: 20, highestReached: 21, mode: 'push' },
            battlefieldLayout: { version: 1, pixelWidth: 1920, pixelHeight: 790 },
            altars: [{ id: 10, x: 340, y: 290 }, { id: 20, x: 720, y: 235 }],
            towers: [{ id: 4, heroId: 'hyperion', x: 720, y: 235, slotId: 20, level: 8,
                skills: { purchased: ['sunscorch', 'awakening', 'solarChariot'], branch: 'chariot' } }] };
        const { sim } = setup(new Map([[`${GAME.saveKey}.buildable-altars`, JSON.stringify(legacy)]]));
        assert.equal(sim.altars.length, 2); assert.equal(sim.economy.gold, 200); assert.equal(sim.summonScrolls, 9);
        assert.equal(sim.towers[0].level, 8); assert.equal(sim.towers[0].solarSkills.branch, 'chariot');
        const tile = sim.gridTiles.find(t => t.id === sim.towers[0].slotId); assert.ok(tile.unlocked);
        assert.equal(sim.towers[0].x, tile.x); assert.equal(sim.towers[0].y, tile.y);
    } finally { resetMap(); }
});

test('resizing keeps purchased chess squares and their hero positions fixed in world space', () => {
    try {
        const { sim, scene } = setup(); const tile = sim.gridTiles[0]; sim.unlockTile(tile.id); const hero = sim.place(tile.x, tile.y);
        const before = [hero.x, hero.y, hero.slotId, sim.path.points[20].x, sim.path.points[20].y];
        scene.scale.width = 1366; scene.scale.height = 620; scene.fitBattlefield();
        assert.deepEqual([hero.x, hero.y, hero.slotId, sim.path.points[20].x, sim.path.points[20].y], before);
        assert.ok(tile.unlocked);
    } finally { resetMap(); }
});

test('glossy board preserves identical tile art in muted locked and full-color unlocked materials', () => {
    try {
        const { sim, scene } = setup(); const images = [], frames = new Map(), calls = [];
        const graphics = () => { const g = new Proxy({}, { get: (_, key) => (...args) => { calls.push(key); return g; } }); return g; };
        const source = { width: 1254, height: 1254 }, lockedFrames = new Map();
        const texture = { getSourceImage: () => source, has: key => frames.has(key), add: (key, ...bounds) => frames.set(key, bounds) };
        const materialDraws = [], context = { save() {}, restore() {}, drawImage(...args) { materialDraws.push({ args, filter: this.filter }); } };
        const locked = { getSourceImage: () => source, getContext: () => context, refresh() {}, has: key => lockedFrames.has(key), add: (key, ...bounds) => lockedFrames.set(key, bounds) };
        const loads = [];
        Object.assign(scene, { preload() {}, load: { image: (...args) => loads.push(args) }, create() {}, drawUnits() {}, textures: { exists: () => false, createCanvas(key, width, height) {
            assert.deepEqual([key, width, height], [LOCKED_MARBLE_KEY, 1254, 1254]); return locked;
        }, get: key => {
            assert.equal(key, GRID_MARBLE_ART.key); return texture;
        } }, add: { graphics, image(x, y, key, frame) {
            const sprite = { x, y, key, frame: { name: frame }, setDisplaySize(width, height) { this.width = width; this.height = height; return this; }, setDepth(value) { this.depth = value; return this; }, setTexture(key, frame) { this.key = key; this.frame.name = frame; return this; } };
            images.push(sprite); return sprite;
        } }, ui: { selectedId: null, selectedSpotId: null } });
        installChessGridRendering(scene); scene.preload(); scene.create(); scene.drawUnits(0);
        assert.deepEqual(loads, [[GRID_MARBLE_ART.key, GRID_MARBLE_ART.url]]);
        assert.equal(images.length, sim.gridTiles.length); assert.equal(frames.size, 16); assert.equal(MAP.summonSpots.length, 0);
        assert.ok(images.every(sprite => sprite.key === LOCKED_MARBLE_KEY && frames.has(sprite.frame.name)));
        assert.deepEqual([...lockedFrames], [...frames], 'both states preserve exact texture coordinates');
        assert.deepEqual(materialDraws, [{ args: [source, 0, 0], filter: LOCKED_MARBLE_FILTER }]);
        for (const [index, sprite] of images.entries()) {
            const tile = sim.gridTiles[index];
            assert.deepEqual([sprite.x, sprite.y, sprite.width, sprite.height, sprite.depth], [tile.x, tile.y, GRID_RULES.tileSize, GRID_RULES.tileSize, -24]);
            assert.equal(sprite.frame.name, `marble-${tile.row % 4}-${tile.column % 4}`);
        }
        assert.ok(!calls.includes('lineBetween'), 'locked stone has no artificial grid strokes');
        assert.deepEqual(frames.get('marble-3-3'), [0, 941, 941, 313, 313], 'atlas frames reach the image edge without gaps');
        sim.unlockTile(sim.gridTiles[0].id); scene.drawUnits(100);
        assert.equal(images[0].key, GRID_MARBLE_ART.key); assert.equal(images[1].key, LOCKED_MARBLE_KEY);
        assert.equal(images[0].frame.name, `marble-${sim.gridTiles[0].row % 4}-${sim.gridTiles[0].column % 4}`);
        assert.equal(materialDraws.length, 1, 'material filtering runs once, not each frame or purchase');
        assert.equal(images.length, sim.gridTiles.length, 'purchases reuse tile sprites');
        assert.ok(calls.includes('lineBetween'), 'unlocked tile receives small gold corner inlays');
        scene.ui.selectedSpotId = sim.gridTiles[0].id; scene.drawUnits(200);
        assert.ok(calls.includes('strokeRoundedRect'), 'selection outlines the marble');
        assert.ok(!calls.some(call => call.startsWith('fill')), 'no opaque rectangles or selection washes cover the marble');
        assert.ok(!calls.includes('strokeCircle') && !calls.includes('fillRoundedRect'), 'no padlocks drawn');
    } finally { resetMap(); }
});

test('gold selection animates gently and respects reduced motion', () => {
    const render = (time, reducedMotion) => {
        const calls = [];
        const g = new Proxy({}, { get: (_, key) => (...args) => { calls.push([key, ...args]); return g; } });
        drawTileSelection(g, { x: 32, y: 96 }, time, reducedMotion, true);
        return calls;
    };
    assert.notDeepEqual(render(0, false), render(900, false));
    assert.deepEqual(render(0, true), render(900, true));
    assert.ok(render(0, false).every(([, ...args]) => args.every(Number.isFinite)));
});
