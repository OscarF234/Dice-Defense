import { isCoreDie } from './coreRoster.js';
import { FINISHED_DICE_ART } from './coreArt.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASINO_ART, DICE_LOOKS, casinoText, diePose } from './config.js';
import { registerCasinoFrames, paintDice, paintEnemies, paintProjectiles } from './actors.js';
import { ENEMY_ARCHETYPES } from '../game/enemies/archetypes.js';

function sceneMock() {
    const textures = new Map(), images = [];
    for (const [name, art] of Object.entries(CASINO_ART)) {
        const png = readFileSync(new URL(art.url));
        assert.equal(png[25], 6, `${name} retains RGBA transparency`);
        const source = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) }, frames = new Map();
        textures.set(art.key, { source, frames, getSourceImage: () => source, has: key => frames.has(key), add: (key, ...bounds) => frames.set(key, bounds) });
    }
    const g = new Proxy({}, { get: () => () => g });
    function image(x, y, key, frame) {
        const sprite = { x, y, key, frame };
        for (const method of ['setOrigin', 'setDepth', 'setDisplaySize', 'setRotation', 'setTint', 'setAlpha']) sprite[method] = () => sprite;
        sprite.setPosition = (x, y) => { Object.assign(sprite, { x, y }); return sprite; };
        sprite.setText = text => { sprite.text = text; return sprite; };
        sprite.destroy = () => { sprite.destroyed = true; };
        images.push(sprite); return sprite;
    }
    return { units: g, images, textures: { get: key => textures.get(key) }, add: { image, graphics: () => g, text: (x, y, text) => image(x, y, 'text', text) },
        sim: { towers: [], enemies: [], projectiles: [] }, ui: {}, shotPulses: new Map(), casinoDice: new Map(), casinoEnemies: new Map() };
}

test('casino atlases retain legacy dice and new dice have unique painted art', () => {
    const scene = sceneMock(); registerCasinoFrames(scene);
    assert.equal(DICE_LOOKS.filter(d => !d.roster).length, 12);
    assert.equal(DICE_LOOKS.filter(d => d.roster).length, 100);
    const finished=Object.keys(FINISHED_DICE_ART).length;
    assert.equal(new Set(DICE_LOOKS.filter(d => isCoreDie(d.heroId)).map(d => d.artUrl)).size, finished + (finished<30 ? 1 : 0), 'individual assets never use a whole atlas as one die');
    assert.equal(new Set(DICE_LOOKS.filter(d => isCoreDie(d.heroId)).map(d => d.color)).size, 30, 'body colors identify different dice');
    for (const art of Object.values(CASINO_ART)) {
        const texture = scene.textures.get(art.key);
        assert.equal(texture.frames.size, art.columns * art.rows);
        for (const [, [, x, y, w, h]] of texture.frames) assert.ok(w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= texture.source.width && y + h <= texture.source.height);
    }
});

test('all active and legacy enemy renderings preserve combat state and release removed sprites', () => {
    const scene = sceneMock();
    scene.sim.enemies = Object.values(ENEMY_ARCHETYPES).map((definition, i) => ({ id: i + 1, definition, x: i * 30, y: 200,
        alive: true, traits: [...definition.traits], hp: 40, maxHP: 100, shieldMax: i === 6 ? 30 : 0, shield: i === 6 ? 15 : 0,
        phase: 1, statuses: new Map(), progress: i * 15 }));
    const before = structuredClone(scene.sim.enemies); paintEnemies(scene, 1000);
    assert.equal(scene.casinoEnemies.size, 60);
    assert.equal(new Set([...scene.casinoEnemies.values()].map(sprite => `${sprite.key}:${sprite.frame}`)).size, 60);
    for (const enemy of scene.sim.enemies.filter(e => e.definition.art.atlas === 'extra'))
        assert.equal(scene.casinoEnemies.get(enemy.id).key, CASINO_ART.enemiesExtra.key);
    assert.deepEqual(scene.sim.enemies, before);
    const sprites = [...scene.casinoEnemies.values()]; scene.sim.enemies = []; paintEnemies(scene, 1100);
    assert.equal(scene.casinoEnemies.size, 0); assert.ok(sprites.every(sprite => sprite.destroyed));
});

test('dice and projectile visuals preserve coordinates, levels, targeting and attack state', () => {
    const scene = sceneMock(), hero = { id: 1, x: 320, y: 288, level: 8, attacks: 4, definition: { id: 'hyperion' }, statuses: new Map() };
    scene.sim.towers = [hero]; scene.shotPulses.set(1, .7); paintDice(scene, 1000); paintDice(scene, 1500);
    assert.deepEqual([hero.x, hero.y, hero.level, hero.attacks], [320, 288, 8, 4]);
    assert.equal(scene.casinoDice.get(1).sprite.key, DICE_LOOKS[0].texture); assert.equal(scene.casinoDice.get(1).level.text, '8');
    const display = scene.casinoDice.get(1); scene.sim.towers = []; paintDice(scene, 1700);
    assert.equal(scene.casinoDice.size, 0); assert.ok(display.sprite.destroyed && display.level.destroyed);
    const projectile = { x: 20, y: 30, target: { x: 50, y: 60 }, burst: true };
    scene.sim.projectiles = [projectile]; paintProjectiles(scene);
    assert.deepEqual(projectile, { x: 20, y: 30, target: { x: 50, y: 60 }, burst: true });
    assert.deepEqual(diePose(0, 1, 0, true), diePose(2500, 1, 0, true));
    assert.notDeepEqual(diePose(0, 1), diePose(900, 1));
    assert.equal(casinoText('Golden Dragon unlocked!'), 'Golden Dragon unlocked!');
    assert.equal(casinoText('Hydra Dragon'), 'Hydra Dragon');
    assert.equal(casinoText('Hyperion · Solar Shot · 100 gold'), 'Fire Die · Fire Shot · ◉ 100');
    assert.equal(casinoText('First clear: +5 gold chips!'), 'First clear: +5 gold chips!');
});
