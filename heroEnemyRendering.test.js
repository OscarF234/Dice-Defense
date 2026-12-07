import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Run the actual scene/render extensions in Node; only browser drawing/DOM
// surfaces are stubs. This exercises the draw ordering that caused the bug.
registerHooks({
    resolve(specifier, context, next) {
        if (specifier === 'phaser') return { url: 'data:text/javascript,export class Scene {}', shortCircuit: true };
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
        return next(url, context);
    }
});
const { Game } = await import('./src/game/scenes/Game.js');
const { Simulation } = await import('./src/game/systems/Simulation.js');
const { installHeroAttackAnimations } = await import('./src/heroAttackAnimation.js');
const { installEnemyPresentation } = await import('./src/enemyPresentation.js');
const { installEnemySystem } = await import('./src/enemySystem.js');

function node() {
    const children = new Map();
    return { style: {}, setAttribute() {}, append() {}, addEventListener() {}, removeEventListener() {},
        querySelector(key) { if (!children.has(key)) children.set(key, node()); return children.get(key); } };
}
function display() {
    const object = { x: 0, y: 0, rotation: 0, flipX: false, displayWidth: 90, displayHeight: 98,
        setTexture(key, frame) { this.texture = key; this.frame = frame; return this; },
        setFlipX(flip) { this.flipX = flip; return this; },
        setPosition(x, y) { this.x = x; this.y = y; return this; },
        setDisplaySize(width, height) { this.displayWidth = width; this.displayHeight = height; return this; },
        setRotation(rotation) { this.rotation = rotation; return this; }
    };
    return new Proxy(object, { get(target, key, receiver) { return target[key] ?? (() => receiver); } });
}

for (const reducedMotion of [false, true]) {
    test(`real enemy renderer preserves Hyperion target tracking between attacks (reduced motion: ${reducedMotion})`, () => {
        const previousDocument = globalThis.document;
        globalThis.document = { createElement: node };
        try {
            const sim = new Simulation();
            const hero = sim.place(235, 95);
            installEnemySystem({ sim });
            const enemy = sim.spawnEnemy('slime', 0);
            hero.cooldown = 1;
            Object.assign(enemy, { x: hero.x - 70, y: hero.y - 75 });
            const enemies = sim.enemies;
            // Rendering must never replace the simulation's live collection.
            Object.defineProperty(sim, 'enemies', { get: () => enemies,
                set() { throw new Error('Renderer hid the live enemies'); } });
            const scene = Object.assign(Object.create(Game.prototype), {
                sim, reducedMotion, placement: null, previewPoint: null,
                units: display(), rangeGraphics: display(), heroPreview: display(),
                meadowAtmosphere: display(), altarHighlights: display(),
                enemyGraphics: display(), enemySprites: new Map(),
                heroSprites: new Map([[hero.id, display()]]),
                heroRigTextures: { bodies: ['b0', 'b1', 'b2', 'b3'], heads: ['h0', 'h1', 'h2', 'h3'], cape: 'cape' },
                add: { image: display, text: display },
                ui: { root: node(), selectedId: null, select() {}, render() {}, destroy() {}, el: { 'wave-fill': { style: {} } } },
                preload() {}, create() {}, syncHeroSprites() {}, drawHeroMarker() {},
                handleEvents() { sim.events.length = 0; },
                update(time) { this.handleEvents(); this.drawUnits(time); }
            });
            installHeroAttackAnimations(scene);
            installEnemyPresentation(scene);
            scene.update(0, 100);
            const head = scene.heroArtRigs.get(hero.id).head;
            assert.equal(head.flipX, true, 'look left at a live monster between shots');
            const leftRotation = head.rotation;
            Object.assign(enemy, { x: hero.x + 70, y: hero.y + 60 });
            scene.update(100, 100);
            assert.equal(head.flipX, false, 'turn right as the target crosses the altar');
            assert.notEqual(head.rotation, leftRotation, 'head pitch follows the moving monster');
            assert.equal(scene.heroSprites.get(hero.id).texture, 'b0', 'resting pose still tracks targets');
            assert.equal(scene.enemySprites.size, 1, 'the new enemy artwork still draws');
            assert.equal(sim.enemies, enemies);
            assert.equal(hero.attacks, 0, 'tracking does not create extra attacks');
        } finally { globalThis.document = previousDocument; }
    });
}
