import test from 'node:test';
import assert from 'node:assert/strict';
import { createCasinoEffects, CASINO_EFFECTS } from './effects.js';

function scene(reducedMotion = false) {
    const graphics = [], shakes = [];
    const add = { graphics() {
        const g = { draws: [], destroyed: false };
        for (const method of ['setDepth', 'fillStyle', 'lineStyle', 'fillCircle', 'fillPoints', 'fillTriangle', 'lineBetween', 'strokeCircle'])
            g[method] = (...args) => { if (method.startsWith('fill') || method === 'strokeCircle') g.draws.push([method, ...args]); return g; };
        g.clear = () => { g.draws.length = 0; return g; };
        g.destroy = () => { g.destroyed = true; };
        graphics.push(g); return g;
    } };
    return { add, graphics, shakes, reducedMotion,
        cameras: { main: { shake: (...args) => shakes.push(args) } },
        sim: { towers: [{ id: 1, definition: { id: 'ice' } }], projectiles: [] } };
}

test('rapid monster deaths shake at a controlled cadence and keep particle count bounded', () => {
    const s = scene(), effects = createCasinoEffects(s);
    for (let i = 0; i < 30; i++) effects.onEvent({ type: 'kill', x: i * 2, y: 100, reward: 0 });
    assert.equal(s.shakes.length, 1);
    assert.equal(s.shakes[0][1], CASINO_EFFECTS.deathShakeIntensity);
    assert.ok(CASINO_EFFECTS.deathShakeIntensity < CASINO_EFFECTS.bossShakeIntensity);
    assert.ok(effects.particleCount > 0 && effects.particleCount <= CASINO_EFFECTS.maxParticles);
    effects.update(.016);
    assert.ok(s.graphics[1].draws.some(([kind, , , radius]) => kind === 'fillCircle' && radius >= 5),
        'death pieces remain visible at gameplay scale');
    effects.update(.1); effects.update(.1); effects.onEvent({ type: 'kill', x: 10, y: 10 });
    assert.equal(s.shakes.length, 1);
    effects.update(.1); effects.onEvent({ type: 'kill', x: 10, y: 10 });
    assert.equal(s.shakes.length, 2);
    effects.onEvent({ type: 'kill', x: 10, y: 10, boss: true });
    assert.equal(s.shakes.at(-1)[1], CASINO_EFFECTS.bossShakeIntensity);
    assert.equal(s.shakes.length, 3, 'boss death keeps its stronger shake during cooldown');
    effects.destroy(); assert.ok(s.graphics.every(g => g.destroyed));
});

test('projectile trails, impact, level upgrades and tile unlocks draw distinct bounded effects', () => {
    const s = scene(), effects = createCasinoEffects(s);
    const projectile = { id: 7, sourceHeroId: 1, target: { x: 200, y: 100 }, alive: true, x: 100, y: 100 };
    s.sim.projectiles.push(projectile); effects.update(.016);
    projectile.x = 136; effects.update(.016);
    assert.ok(s.graphics[0].draws.length > 0, 'projectile leaves a particle trail');
    const trailCount = effects.particleCount;
    effects.onEvent({ type: 'hit', x: 136, y: 100 });
    effects.onEvent({ type: 'upgrade', x: 100, y: 100 });
    assert.equal(s.shakes.at(-1)[1], CASINO_EFFECTS.upgradeShakeIntensity);
    effects.onEvent({ type: 'tileUnlocked', x: 150, y: 150 });
    assert.ok(effects.particleCount > trailCount);
    effects.update(.016);
    assert.ok(s.graphics[1].draws.length > 0, 'purchase and impact particles render');
    assert.ok(s.graphics[1].draws.some(([kind, color]) => kind === 'fillStyle' && color === 0xffd27a),
        'upgrade burst includes the board palette golden particles');
    s.sim.projectiles = [];
    for (let i = 0; i < 12; i++) effects.update(.1);
    assert.equal(effects.particleCount, 0, 'short-lived particles release');
    effects.destroy();
});

test('reduced motion keeps gameplay events while disabling decorative bursts and camera shake', () => {
    const s = scene(true), effects = createCasinoEffects(s);
    effects.onEvent({ type: 'kill', x: 1, y: 2 });
    effects.onEvent({ type: 'upgrade', x: 1, y: 2 });
    effects.update(.016);
    assert.equal(effects.particleCount, 0);
    assert.equal(s.shakes.length, 0);
    effects.destroy();
});

test('collectible activations have distinct shapes, bounded cadence and honor FX off', () => {
    const render = id => {
        const s = scene();
        s.sim.towers = [{ id: 1, x: 100, y: 100, definition: { id } }];
        const effects = createCasinoEffects(s);
        for (let i = 0; i < 30; i++) effects.onEvent({ type: 'fire', id: 1 });
        assert.ok(effects.particleCount > 0 && effects.particleCount <= 5);
        effects.update(.016);
        const commands = s.graphics[1].draws.map(([kind]) => kind);
        s.sim.towers = [];
        for (let i = 0; i < 6; i++) effects.update(.1);
        assert.equal(effects.particleCount, 0, 'activations expire after removal');
        effects.destroy();
        return commands;
    };
    assert.ok(render('roster-flame').includes('fillTriangle'));
    assert.ok(render('roster-frost').includes('fillPoints'));
    assert.ok(render('roster-cannon').includes('fillCircle'));
    const s = scene(true); s.sim.towers = [{ id: 1, x: 1, y: 1, definition: { id: 'roster-flame' } }];
    const effects = createCasinoEffects(s); effects.onEvent({ type: 'fire', id: 1 });
    assert.equal(effects.particleCount, 0); effects.destroy();
});
