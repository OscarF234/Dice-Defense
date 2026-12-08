import test from 'node:test';
import assert from 'node:assert/strict';
import { createRealtimeRunner, installBackgroundProgress } from './src/backgroundProgress.js';
import { Simulation } from './src/game/systems/Simulation.js';
import { installEnemySystem } from './src/enemySystem.js';
import { MAP } from './src/game/config.js';

test('throttled background time uses bounded simulation chunks, with no duplicate foreground progress', () => {
    let time = 0, seconds = 0; const calls = [];
    const sim = { phase: 'combat', events: [], update(dt) { calls.push(dt); seconds += dt; } };
    const runner = createRealtimeRunner(sim, { now: () => time, budgetNow: () => 0 });
    time = 10000; runner.advance(true); assert.equal(seconds, 10); assert.ok(calls.every(dt => dt <= .25));
    runner.advance(false); assert.equal(seconds, 10);
    time += 100; runner.advance(false); assert.ok(Math.abs(seconds - 10.1) < 1e-8);
});

test('Pause and waiting for Start Wave discard elapsed time instead of banking rewards', () => {
    let time = 0, seconds = 0;
    const sim = { phase: 'combat', paused: true, events: [], update(dt) { seconds += dt; } };
    const runner = createRealtimeRunner(sim, { now: () => time, budgetNow: () => 0 });
    time = 60000; runner.advance(true); assert.equal(seconds, 0);
    sim.paused = false; time += 1000; runner.advance(true); assert.equal(seconds, 1);
    sim.phase = 'ready'; time += 60000; runner.advance(true);
    sim.phase = 'combat'; time += 1000; runner.advance(true); assert.equal(seconds, 2);
});

test('large suspended-tab gaps catch up across batches and discard hidden visual events', () => {
    let time = 0, seconds = 0, saves = 0;
    const sim = { phase: 'combat', events: [], update(dt) { seconds += dt; this.events.push({ type: 'hit' }, { type: 'clear' }); } };
    const runner = createRealtimeRunner(sim, { now: () => time, budgetNow: () => 0, afterBatch({ saveNeeded }) { if (saveNeeded) saves++; } });
    time = 3600000; runner.advance(true); assert.ok(runner.pending > 0);
    assert.ok(seconds <= 100); assert.equal(sim.events.length, 0);
    while (runner.pending > 0) runner.advance(true);
    assert.equal(seconds, 3600); assert.ok(saves > 0);
});

test('catch-up keeps player upgrade feedback while discarding generated combat effects', () => {
    for (const silent of [false, true]) {
        let time = 0;
        const sim = { phase: 'combat', events: [], update() { this.events.push({ type: 'hit' }); } };
        const runner = createRealtimeRunner(sim, { now: () => time, budgetNow: () => 0 });
        const upgrade = { type: 'upgrade', x: 120, y: 140 };
        sim.events.push(upgrade);
        time = 700; runner.advance(silent);
        assert.deepEqual(sim.events, [upgrade], 'one upgrade survives slow frames and worker ticks');
        time += 700; runner.advance(silent);
        assert.deepEqual(sim.events, [upgrade], 'catch-up does not duplicate the purchase');
        sim.events.splice(0);
        time += 700; runner.advance(silent);
        assert.deepEqual(sim.events, [], 'rendered feedback is not replayed');
    }
});

test('background combat and repeated Farm waves match the same foreground simulation at 2x', () => {
    function game() {
        const sim = new Simulation(); installEnemySystem({ sim }); sim.economy.gold = 1e8;
        for (const spot of MAP.summonSpots) sim.place(spot.x, spot.y).level = 30;
        sim.progression.highestCleared = 10; sim.progression.highestReached = 11;
        sim.switchMode('farm', 5); sim.speed = 2; return sim;
    }
    const a = game(), b = game(); let time = 0;
    const runner = createRealtimeRunner(a, { now: () => time, budgetNow: () => 0 });
    time = 120000; runner.advance(true); while (runner.pending > 0) runner.advance(true);
    for (let i = 0; i < 480; i++) { b.update(.25); b.events.length = 0; }
    assert.equal(a.economy.gold, b.economy.gold); assert.equal(a.kills, b.kills);
    assert.deepEqual(a.progression, b.progression); assert.equal(a.baseHP, b.baseHP);
    assert.deepEqual(a.enemies.map(e => [e.id, e.hp, e.progress]), b.enemies.map(e => [e.id, e.hp, e.progress]));
});

test('worker driver wakes hidden gameplay, saves progress, falls back and cleans up on shutdown', () => {
    let time = 0, seconds = 0, saves = 0, shutdown, interval, terminated = 0, cleared = 0;
    const pageListeners = new Map(), hostListeners = new Map();
    const page = { hidden: true, addEventListener: (key, fn) => pageListeners.set(key, fn), removeEventListener: key => pageListeners.delete(key) };
    const host = { addEventListener: (key, fn) => hostListeners.set(key, fn), removeEventListener: key => hostListeners.delete(key),
        setInterval(fn) { interval = fn; return 5; }, clearInterval() { cleared++; } };
    const worker = { postMessage() {}, terminate() { terminated++; } };
    const sim = { phase: 'combat', events: [], update(dt) { seconds += dt; } }, original = sim.update;
    const scene = { sim, create() {}, persist() { saves++; }, ui: { render() {} }, events: { once(event, fn) { shutdown = fn; } } };
    installBackgroundProgress(scene, { page, host, now: () => time, budgetNow: () => 0, createWorker: () => worker });
    scene.create(); time = 6000; worker.onmessage(); assert.equal(seconds, 6); assert.equal(saves, 1);
    page.hidden = false; pageListeners.get('visibilitychange')(); sim.update(10); assert.equal(seconds, 6);
    worker.onerror(); assert.equal(terminated, 1); page.hidden = true; time += 1000; interval(); assert.equal(seconds, 7);
    shutdown(); assert.equal(cleared, 1); assert.equal(sim.update, original); assert.equal(pageListeners.size, 0); assert.equal(hostListeners.size, 0);
    time += 1000; interval(); assert.equal(seconds, 7);
});
