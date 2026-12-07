import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP, GAME, HYPERION, ENEMIES } from '../src/game/config.js';
import { Path } from '../src/game/core/Path.js';
import { Enemy } from '../src/game/entities/Enemy.js';
import { Simulation } from '../src/game/systems/Simulation.js';
import { loadSave } from '../src/game/systems/Save.js';
import { meadowSVG } from '../src/game/rendering/MeadowArt.js';

const storage = value => ({ getItem: () => JSON.stringify(value) });

test('Green Meadow has exactly eight distinct, usable off-road altars, including one elite altar', () => {
    const path = new Path(MAP);
    assert.equal(MAP.summonSpots.length, 8);
    assert.equal(new Set(MAP.summonSpots.map(s => s.id)).size, 8);
    assert.equal(MAP.summonSpots.filter(s => s.elite).length, 1);
    assert.equal(MAP.summonSpots.find(s => s.elite).id, 8);
    for (const spot of MAP.summonSpots) {
        const others = MAP.summonSpots.filter(s => s !== spot);
        assert.ok(path.canPlace(spot.x, spot.y, HYPERION.radius, others), `Altar ${spot.id} has build clearance`);
        assert.ok(path.distanceTo(spot.x, spot.y) < HYPERION.range, `Altar ${spot.id} reaches the trail`);
    }
});

test('placement snaps near-platform clicks to its center and rejects arbitrary grass without spending', () => {
    const sim = new Simulation(), spot = MAP.summonSpots[0];
    const gold = sim.economy.gold;
    assert.equal(sim.place(420, 520), null);
    assert.equal(sim.economy.gold, gold);
    const hero = sim.place(spot.x + 15, spot.y + 8);
    assert.equal(hero.slotId, spot.id); assert.equal(hero.x, spot.x); assert.equal(hero.y, spot.y);
    assert.equal(sim.place(spot.x - 9, spot.y - 5), null);
    assert.equal(sim.economy.gold, gold - HYPERION.cost);
});

test('all eight slots can fill; relocation cannot stack towers or escape the fixed slots', () => {
    const sim = new Simulation(); sim.economy.gold = 10000;
    const heroes = MAP.summonSpots.map(s => sim.place(s.x, s.y));
    assert.ok(heroes.every(Boolean)); assert.equal(sim.towers.length, 8);
    const before = sim.economy.gold;
    assert.equal(sim.place(420, 520), null);
    assert.equal(sim.move(heroes[0].id, heroes[1].x, heroes[1].y), false);
    assert.equal(sim.move(heroes[0].id, 420, 520), false);
    assert.equal(sim.economy.gold, before);
    assert.equal(sim.towers[0].slotId, 1);
});

test('relocation transfers occupancy and saved slot identity atomically', () => {
    const sim = new Simulation(), a = MAP.summonSpots[0], b = MAP.summonSpots[7];
    const hero = sim.place(a.x, a.y); hero.level = 4;
    const gold = sim.economy.gold;
    assert.ok(sim.move(hero.id, b.x + 8, b.y - 5));
    assert.equal(hero.level, 4); assert.equal(hero.slotId, b.id); assert.equal(sim.economy.gold, gold);
    assert.ok(sim.place(a.x, a.y));
    const loaded = loadSave(storage(sim.snapshot()));
    assert.ok(loaded); assert.equal(loaded.towers[0].slotId, 8);
});

test('curved movement stays on the visible trail, follows arc-length distance, and ends at the sanctuary', () => {
    const path = new Path(MAP);
    const enemy = new Enemy(1, 0, 'normal', ENEMIES.normal, { hp: 1, speed: 1, reward: 1 }, path);
    const dt = .1;
    for (let i = 0; i < 500 && enemy.progress < path.length; i++) {
        const before = enemy.progress;
        enemy.update(dt, path);
        assert.ok(Math.abs(enemy.progress - Math.min(path.length, before + enemy.speed * dt)) < 1e-8);
        assert.ok(path.distanceTo(enemy.x, enemy.y) < 1e-8);
    }
    assert.deepEqual({ x: enemy.x, y: enemy.y }, MAP.sanctuary);
    // Sampling turns makes enemies turn gradually, rather than jumping between right angles.
    let maxTurn = 0;
    for (let i = 1; i < path.segments.length; i++) {
        const a = path.segments[i - 1], b = path.segments[i];
        const dot = ((a.b.x - a.a.x) * (b.b.x - b.a.x) + (a.b.y - a.a.y) * (b.b.y - b.a.y)) / a.length / b.length;
        maxTurn = Math.max(maxTurn, Math.acos(Math.max(-1, Math.min(1, dot))));
    }
    assert.ok(maxTurn < Math.PI / 6);
});

test('legacy saves retain progression, credits, and strongest guardians; excess towers get their full investment back', () => {
    const old = {
        version: 1, gold: 137, credits: { 7: [0, 2] },
        progression: { highestReached: 7, highestCleared: 6, mode: 'farm', farmWave: 3 },
        towers: Array.from({ length: 10 }, (_, i) => ({ id: i + 1, x: 100 + i * 70, y: 80 + i * 7, level: i + 1 }))
    };
    const saved = loadSave(storage(old));
    assert.ok(saved); assert.equal(saved.version, GAME.saveVersion); assert.equal(saved.mapId, MAP.id);
    assert.deepEqual(saved.progression, old.progression); assert.deepEqual(saved.credits, old.credits);
    assert.deepEqual(saved.towers.map(t => t.level).sort((a, b) => a - b), [3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(saved.gold, 137 + HYPERION.cost * 2 + HYPERION.upgrade.cost);
    assert.equal(new Set(saved.towers.map(t => t.slotId)).size, 8);
    assert.ok(loadSave(storage(new Simulation(saved).snapshot())));
});

test('current saves reject missing, duplicate, or mismatched altar identities', () => {
    const sim = new Simulation(), a = MAP.summonSpots[0]; sim.place(a.x, a.y);
    const save = sim.snapshot();
    assert.equal(loadSave(storage({ ...save, towers: [{ ...save.towers[0], slotId: 4 }] })), null);
    assert.equal(loadSave(storage({ ...save, towers: [...save.towers, { ...save.towers[0], id: 99 }] })), null);
    assert.equal(loadSave(storage({ ...save, mapId: 'unknown' })), null);
});

test('meadow artwork includes exactly the eight gameplay platforms and can regenerate deterministically', () => {
    const path = new Path(MAP), art = meadowSVG(MAP, path);
    assert.equal((art.match(/data-summon-spot=/g) ?? []).length, 8);
    assert.equal(art, meadowSVG(MAP, path));
    assert.ok(!art.includes('NaN')); assert.ok(!art.includes('Infinity'));
});
