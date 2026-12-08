import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME, MAP, HYPERION, ENEMIES } from '../src/game/config.js';
import { Path } from '../src/game/core/Path.js';
import { Hero } from '../src/game/entities/Hero.js';
import { Enemy } from '../src/game/entities/Enemy.js';
import { Projectile } from '../src/game/entities/Projectile.js';
import { Economy } from '../src/game/systems/Economy.js';
import { Simulation } from '../src/game/systems/Simulation.js';
import { waveDefinition } from '../src/game/systems/WaveManager.js';
import { loadSave, saveGame } from '../src/game/systems/Save.js';
import { formatNumber } from '../src/game/utils/format.js';

function advance(sim, seconds) {
    for (let i = 0; i < seconds * 10; i++) { sim.update(0.1); sim.events.length = 0; }
}
function until(sim, condition, seconds = 500) {
    for (let i = 0; i < seconds * 10; i++) {
        sim.update(0.1); sim.events.length = 0;
        if (condition()) return;
    }
    assert.fail(`Condition not reached: ${JSON.stringify(sim.progression)}`);
}
function enemy(sim, slot = 0, x = 200, y = 160) {
    const e = new Enemy(sim.nextId++, slot, 'normal', ENEMIES.normal, { hp: 1, speed: 1, reward: 1 }, sim.path);
    Object.assign(e, { x, y }); return e;
}

test('path traverses every bend and finishes at the sanctuary', () => {
    const path = new Path(MAP);
    assert.deepEqual(path.at(0), MAP.points[0]);
    for (const segment of path.segments) { const p = path.at(segment.start + segment.length); assert.ok(Math.hypot(p.x - segment.b.x, p.y - segment.b.y) < 1e-6); }
    assert.deepEqual(path.at(path.length + 100), MAP.points.at(-1));
});

test('placement rejects path, borders, temple, overlap, and invalid coordinates without spending', () => {
    const s = new Simulation();
    for (const point of [[205, 160], [915, 480], [0, 0], [NaN, 20]]) assert.equal(s.place(...point), null);
    assert.equal(s.economy.gold, GAME.startingGold);
    const hero = s.place(340, 290); assert.ok(hero);
    assert.equal(s.place(350, 295), null);
    assert.equal(s.economy.gold, GAME.startingGold - HYPERION.cost);
    assert.equal(s.move(hero.id, 205, 160), false);
    assert.equal(s.move(hero.id, 445, 280), true);
});

test('heroes target furthest progress within range and independently charge every fifth attack', () => {
    const hero = new Hero(1, 300, 250, HYPERION);
    const targets = [{ alive: true, x: 320, y: 250, progress: 50 }, { alive: true, x: 370, y: 250, progress: 200 }, { alive: true, x: 900, y: 250, progress: 900 }];
    const shots = [];
    for (let i = 0; i < 10; i++) hero.update(2, targets, (_, target, stats, burst) => shots.push({ target, stats, burst }));
    assert.equal(shots.length, 10);
    assert.ok(shots.every(s => s.target === targets[1]));
    assert.deepEqual(shots.map((s, i) => s.burst ? i + 1 : null).filter(Boolean), [5, 10]);
    assert.equal(new Hero(2, 300, 250, HYPERION).attacks, 0);
});

test('Solar Burst hits primary once, splashes nearby enemies, and leaves distant enemies untouched', () => {
    const s = new Simulation();
    const hero = s.place(340, 290), stats = hero.stats();
    const primary = enemy(s, 0, 200, 160), nearby = enemy(s, 1, 230, 160), distant = enemy(s, 2, 400, 160);
    for (const e of [primary, nearby, distant]) { e.hp = 1000; e.maxHP = 1000; }
    s.enemies = [primary, nearby, distant];
    s.impact(new Projectile(4, hero, primary, stats, true));
    assert.equal(primary.hp, 1000 - stats.damage * stats.burstMultiplier);
    assert.equal(nearby.hp, 1000 - stats.damage * stats.burstMultiplier * stats.splashRatio);
    assert.equal(distant.hp, 1000);
    assert.equal(s.events.filter(e => e.type === 'burst').length, 1);
});

test('projectiles travel before impact and disappear when their target dies', () => {
    const s = new Simulation(), hero = s.place(340, 290), target = enemy(s);
    const p = new Projectile(5, hero, target, hero.stats(), false);
    let impacts = 0; const oldX = p.x;
    p.update(0.01, () => impacts++);
    assert.notEqual(p.x, oldX); assert.equal(impacts, 0);
    target.alive = false; p.update(1, () => impacts++);
    assert.equal(p.alive, false); assert.equal(impacts, 0);
});

test('dead enemies cannot reward twice, even when hit by multiple projectiles', () => {
    const s = new Simulation(), e = enemy(s);
    const before = s.economy.gold;
    s.damage(e, 1000); s.damage(e, 1000);
    assert.equal(s.economy.gold, before + e.reward); assert.equal(s.kills, 1);
});

test('failed and abandoned attempts preserve reward credits until the wave is completed', () => {
    const s = new Simulation(); const e = enemy(s, 2);
    s.damage(e, 1000); const gold = s.economy.gold;
    s.switchMode('farm', 1); s.switchMode('push');
    s.damage(enemy(s, 2), 1000); assert.equal(s.economy.gold, gold);
    s.economy.complete(1); s.damage(enemy(s, 2), 1000);
    assert.equal(s.economy.gold, gold + e.reward);
});

test('economy prevents overspending and upgrade effects improve all combat stats', () => {
    const economy = new Economy(10);
    assert.equal(economy.spend(11), false); assert.equal(economy.spend(-1), false);
    assert.equal(economy.spend(Infinity), false); assert.equal(economy.gold, 10);
    const s = new Simulation(), h = s.place(340, 290), before = h.stats(), cost = h.upgradeCost;
    assert.ok(s.upgrade(h.id)); assert.equal(s.economy.gold, GAME.startingGold - HYPERION.cost - cost);
    const after = h.stats();
    for (const key of ['damage', 'attacksPerSecond', 'range', 'burstMultiplier', 'splashRadius']) assert.ok(after[key] > before[key], key);
    assert.ok(h.upgradeCost > cost); assert.equal(s.upgrade(h.id), false);
});

test('waves scale health and quantity, introduce fast enemies at the configured wave, and bound spawn rate', () => {
    const first = waveDefinition(1), later = waveDefinition(4), late = waveDefinition(1000);
    assert.ok(later.count > first.count); assert.ok(later.scaling.hp > first.scaling.hp);
    assert.equal(first.typeAt(3), 'normal'); assert.equal(later.typeAt(3), 'fast');
    assert.ok(late.count <= 90); assert.ok(late.interval > 0); assert.ok(late.scaling.speed <= 1.6);
});

test('a wave waits for all spawns and living enemies before clearing', () => {
    const s = new Simulation(); s.startWave();
    s.waves.spawned = s.waves.definition.count - 1; s.waves.clock = 99;
    s.update(0.1); assert.equal(s.phase, 'combat');
    s.waves.spawned++; s.enemies = [enemy(s)]; s.update(0.1);
    assert.equal(s.phase, 'combat'); s.enemies[0].alive = false; s.update(0.1);
    assert.equal(s.phase, 'intermission'); assert.equal(s.progression.highestCleared, 1);
});

test('escape awards no gold and fatal escape restores base and preserves the purchased defense', () => {
    const s = new Simulation(); const h = s.place(340, 290); s.upgrade(h.id);
    s.progression.highestCleared = 6; s.startWave(); s.baseHP = 2;
    s.waves.spawned = s.waves.definition.count;
    const e = enemy(s); e.progress = s.path.length - 1; s.enemies = [e];
    const gold = s.economy.gold; s.update(0.1);
    assert.equal(s.progression.highestReached, 7); assert.equal(s.progression.highestCleared, 6);
    assert.equal(s.progression.mode, 'farm'); assert.equal(s.progression.farmWave, 4);
    assert.equal(s.baseHP, GAME.baseHP); assert.equal(s.economy.gold, gold);
    assert.equal(s.towers[0], h); assert.equal(h.level, 2);
    assert.equal(s.enemies.length, 0); assert.equal(s.projectiles.length, 0);
});

test('defeat without a cleared wave enters valid wave 1 recovery', () => {
    const s = new Simulation(); s.startWave(); s.fail();
    assert.equal(s.progression.highestCleared, 0); assert.equal(s.progression.mode, 'farm');
    assert.equal(s.wave, 1); assert.equal(s.baseHP, GAME.baseHP);
});

test('farming with leaks falls back one cleared wave and never drops below 1', () => {
    const s = new Simulation(); s.progression.highestCleared = 5;
    s.switchMode('farm', 5); s.startWave();
    s.waves.escaped = 1; s.economy.reward(5, 0, 9); const gold = s.economy.gold;
    s.finishWave(); assert.equal(s.progression.farmWave, 4); assert.equal(s.baseHP, GAME.baseHP);
    assert.equal(s.economy.gold, gold); assert.deepEqual(s.economy.credits[5], [0]);
    s.switchMode('farm', 1); s.fail(); assert.equal(s.wave, 1);
});

test('the first escape immediately fails a push wave with enemies and spawns remaining', () => {
    const s = new Simulation();
    s.progression.highestCleared = 5;
    s.startWave();
    s.waves.spawned = 1;
    s.waves.clock = 99;
    s.economy.reward(6, 0, 9);
    const escaped = enemy(s);
    escaped.progress = s.path.length - 1;
    s.enemies = [escaped, enemy(s, 1)];
    s.update(0.1);
    assert.equal(s.progression.highestCleared, 5);
    assert.equal(s.progression.nextPush, 6);
    assert.equal(s.progression.mode, 'farm');
    assert.deepEqual(s.economy.credits[6], [0]);
    assert.equal(s.events.some(event => event.type === 'clear'), false);
    assert.equal(s.events.some(event => event.type === 'defeat'), true);
    assert.equal(s.message, 'Wave failed.');
    assert.equal(s.enemies.length, 0);
    s.switchMode('push');
    assert.equal(s.wave, 6);
});

test('manual controls clamp farms to cleared waves, reset combat, and resume the next uncleared wave', () => {
    const s = new Simulation(); s.progression.highestCleared = 8;
    s.switchMode('farm', 999); assert.equal(s.wave, 8);
    s.switchMode('farm', -3); assert.equal(s.wave, 1);
    s.enemies.push(enemy(s)); s.baseHP = 1;
    s.switchMode('push'); assert.equal(s.wave, 9); assert.equal(s.baseHP, GAME.baseHP);
    assert.equal(s.phase, 'intermission'); assert.equal(s.enemies.length, 0);
});

test('real gameplay: one guardian pushes, loses, farms repeatedly, then improves and reaches a higher wave', () => {
    const s = new Simulation(); const hero = s.place(340, 290); s.startWave();
    until(s, () => s.progression.mode === 'farm');
    const oldRecord = s.progression.highestCleared, startingGold = s.economy.gold;
    assert.ok(oldRecord >= 1);
    advance(s, 500); assert.ok(s.economy.gold > startingGold + 250);
    const second = s.place(615, 220); assert.ok(second);
    for (let i = 0; i < 20; i++) {
        const cheapest = s.towers.toSorted((a, b) => a.upgradeCost - b.upgradeCost)[0];
        if (!s.upgrade(cheapest.id)) break;
    }
    assert.ok(hero.level > 1); s.switchMode('push');
    until(s, () => s.progression.highestCleared > oldRecord);
    assert.ok(s.progression.highestCleared > oldRecord);
});

test('pause freezes combat and 2x simulates twice the movement without skipping escapes', () => {
    const a = new Simulation(), b = new Simulation(); a.startWave(); b.startWave();
    a.update(0.1); b.update(0.1); b.speed = 2;
    const before = a.enemies[0].progress;
    a.paused = true; a.update(0.1); assert.equal(a.enemies[0].progress, before);
    a.paused = false; a.update(0.1); b.update(0.1);
    assert.ok(Math.abs((b.enemies[0].progress - before) - (a.enemies[0].progress - before) * 2) < 0.001);
});

test('saves restore gold, towers, progress and reward credits; malformed or unavailable storage is safe', () => {
    const s = new Simulation(); s.place(340, 290); s.economy.reward(1, 0, 9);
    let value; const storage = { getItem: () => value, setItem: (_, v) => { value = v; } };
    assert.ok(saveGame(storage, s)); const restored = new Simulation(loadSave(storage));
    assert.equal(restored.economy.gold, s.economy.gold); assert.deepEqual(restored.snapshot().towers, s.snapshot().towers);
    assert.equal(restored.economy.reward(1, 0, 9), false);
    value = '{bad'; assert.equal(loadSave(storage), null);
    value = JSON.stringify({ ...s.snapshot(), gold: -1 }); assert.equal(loadSave(storage), null);
    value = JSON.stringify({ ...s.snapshot(), towers: [{ id: 1, x: 205, y: 160, level: 1 }] }); assert.equal(loadSave(storage), null);
    const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('full'); } };
    assert.equal(loadSave(blocked), null); assert.equal(saveGame(blocked, s), false);
});

test('number formatter supports incremental suffixes and scientific fallback', () => {
    assert.equal(formatNumber(180), '180'); assert.equal(formatNumber(1500), '1.5K');
    assert.equal(formatNumber(1e12), '1T'); assert.equal(formatNumber(1e60), '1.00e+60');
});
