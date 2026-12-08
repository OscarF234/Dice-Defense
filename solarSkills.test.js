import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME, MAP } from './src/game/config.js';
import { Hero } from './src/game/entities/Hero.js';
import { HYPERION } from './src/game/config.js';
import { Simulation } from './src/game/systems/Simulation.js';
import { loadSave } from './src/game/systems/Save.js';
import { SOLAR_EFFECTS, SOLAR_SKILLS, installSolarSkills } from './src/solarSkills.js';

function setup(saved = null, storage = { getItem: () => null }) {
    globalThis.localStorage = storage;
    const sim = new Simulation(saved);
    sim.economy.gold = 5000;
    const scene = { sim, persist() {} };
    const skills = installSolarSkills(scene);
    const hero = sim.towers[0] ?? sim.place(MAP.summonSpots[2].x, MAP.summonSpots[2].y);
    return { sim, scene, skills, hero };
}

function enemy(sim, progress = 0) {
    const point = sim.path.at(progress);
    return { id: sim.nextId++, progress, ...point, alive: true, hp: 2000, maxHP: 2000,
        radius: 12, reward: 1, slot: 0, update() {} };
}

function quietCombat(sim) {
    sim.phase = 'combat';
    sim.waves.update = () => {};
    sim.waves.complete = () => false;
    for (const hero of sim.towers) hero.cooldown = 100;
}

function buy(skills, hero, ...ids) {
    for (const id of ids) assert.equal(skills.buy(hero, id), true, `could not buy ${id}`);
}

test('the tree requires each node, locks the other branches, and refunds only branch investments between waves', () => {
    const { sim, skills, hero } = setup();
    assert.equal(skills.buy(hero, 'awakening'), false);
    buy(skills, hero, 'sunscorch', 'awakening', 'blazingShots', 'solarFlare');
    assert.equal(skills.buy(hero, 'firstLight'), false);
    assert.equal(hero.solarSkills.branch, 'sunfire');
    const before = sim.economy.gold;
    quietCombat(sim);
    assert.equal(skills.respec(hero), false);
    sim.phase = 'intermission';
    assert.equal(skills.respec(hero), true);
    assert.equal(sim.economy.gold - before, SOLAR_SKILLS.blazingShots.cost + SOLAR_SKILLS.solarFlare.cost);
    assert.deepEqual(hero.solarSkills.purchased, ['sunscorch', 'awakening']);
    buy(skills, hero, 'firstLight');
    assert.equal(hero.solarSkills.branch, 'dawn');
});

test('purchased skills survive the existing save format and malformed branch combinations are rejected', () => {
    const { sim, skills, hero } = setup();
    buy(skills, hero, 'sunscorch', 'awakening', 'solarChariot', 'burningTrail');
    const saved = sim.snapshot();
    assert.deepEqual(saved.towers[0].skills.purchased, hero.solarSkills.purchased);
    assert.equal(saved.towers[0].skills.branch, 'chariot');
    const storage = { getItem: key => key === GAME.saveKey ? JSON.stringify(saved) : null };
    const restored = setup(loadSave(storage), storage);
    assert.deepEqual(restored.hero.solarSkills, { purchased: hero.solarSkills.purchased, branch: 'chariot' });

    saved.towers[0].skills.purchased.push('firstLight', 'supernova');
    const malformedStorage = { getItem: () => JSON.stringify(saved) };
    const sanitized = setup(loadSave(malformedStorage), malformedStorage);
    assert.deepEqual(sanitized.hero.solarSkills.purchased, hero.solarSkills.purchased);
});

test('Sunscorch burns on the fifth shot, refreshes instead of stacking, and Solar Awakening strengthens it', () => {
    const { sim, skills, hero } = setup();
    buy(skills, hero, 'sunscorch');
    const target = enemy(sim);
    sim.enemies = [target];
    sim.impact({ sourceHeroId: hero.id, target, stats: hero.stats(), burst: false });
    assert.equal(target.solarBurns, undefined);
    sim.impact({ sourceHeroId: hero.id, target, stats: hero.stats(), burst: true });
    assert.equal(target.solarBurns.size, 1);
    assert.equal(target.solarBurns.get(hero.id).remaining, SOLAR_EFFECTS.burn.duration);
    quietCombat(sim);
    sim.step(0.5);
    assert.ok(target.hp < 2000 - hero.stats().damage * (1 + hero.stats().burstMultiplier));
    sim.impact({ sourceHeroId: hero.id, target, stats: hero.stats(), burst: true });
    assert.equal(target.solarBurns.size, 1);
    assert.equal(target.solarBurns.get(hero.id).remaining, SOLAR_EFFECTS.burn.duration);
    sim.phase = 'intermission';
    buy(skills, hero, 'awakening');
    sim.impact({ sourceHeroId: hero.id, target, stats: hero.stats(), burst: true });
    assert.equal(target.solarBurns.get(hero.id).remaining, SOLAR_EFFECTS.burn.awakenedDuration);
});

test('Solar Flare has a cooldown and Dawn illumination boosts allied hits without boosting Hyperion', () => {
    const { sim, skills, hero } = setup();
    buy(skills, hero, 'sunscorch', 'awakening', 'blazingShots', 'solarFlare');
    const a = enemy(sim), b = enemy(sim);
    b.x = a.x + 10;
    sim.enemies = [a, b];
    sim.impact({ sourceHeroId: hero.id, target: a, stats: hero.stats(), burst: false });
    const before = b.hp;
    sim.impact({ sourceHeroId: hero.id, target: a, stats: hero.stats(), burst: false });
    assert.ok(b.hp < before);
    const after = b.hp;
    sim.impact({ sourceHeroId: hero.id, target: a, stats: hero.stats(), burst: false });
    assert.equal(b.hp, after);

    sim.phase = 'intermission';
    assert.equal(skills.respec(hero), true);
    buy(skills, hero, 'firstLight');
    const ally = new Hero(sim.nextId++, hero.x + 30, hero.y, HYPERION);
    sim.towers.push(ally);
    sim.step(0); // registers the ally with the skill adapter
    const ownTarget = enemy(sim), alliedTarget = enemy(sim);
    sim.enemies = [ownTarget, alliedTarget];
    const ownBefore = ownTarget.hp, alliedBefore = alliedTarget.hp;
    sim.impact({ sourceHeroId: hero.id, target: ownTarget, stats: hero.stats(), burst: true });
    sim.impact({ sourceHeroId: hero.id, target: alliedTarget, stats: hero.stats(), burst: true });
    // Ignore burst splash: compare a direct, otherwise identical hit from each source.
    const ownHit = enemy(sim), alliedHit = enemy(sim);
    ownHit.solarIllumination = new Map([[hero.id, 2]]);
    alliedHit.solarIllumination = new Map([[hero.id, 2]]);
    sim.enemies = [ownHit, alliedHit];
    sim.impact({ sourceHeroId: hero.id, target: ownHit, stats: hero.stats(), burst: false });
    sim.impact({ sourceHeroId: ally.id, target: alliedHit, stats: ally.stats(), burst: false });
    assert.equal(ownHit.hp, ownHit.maxHP - hero.stats().damage);
    assert.equal(alliedHit.hp, alliedHit.maxHP - ally.stats().damage * (1 + SOLAR_EFFECTS.dawn.alliedDamageBonus));
    assert.ok(ownTarget.hp < ownBefore && alliedTarget.hp < alliedBefore);
});

test('Chariot hits the path, leaves temporary trail, fires circuit shots, and respec clears its effects', () => {
    const { sim, skills, hero } = setup();
    buy(skills, hero, 'sunscorch', 'awakening', 'solarChariot', 'burningTrail', 'celestialCircuit');
    quietCombat(sim);
    hero.solarRuntime.chariotCooldown = 0;
    sim.step(0.05);
    assert.ok(hero.solarRuntime.chariot);
    const progress = hero.solarRuntime.chariot.progress + 8;
    const target = enemy(sim, progress);
    sim.enemies = [target];
    const hp = target.hp;
    sim.step(0.05);
    assert.ok(target.hp < hp);
    assert.ok(hero.solarRuntime.trails.length > 0);
    assert.ok(sim.projectiles.some(projectile => projectile.circuit && projectile.sourceHeroId === hero.id));
    sim.phase = 'intermission';
    assert.equal(skills.respec(hero), true);
    assert.equal(hero.solarRuntime.chariot, null);
    assert.equal(hero.solarRuntime.trails.length, 0);
    assert.equal(sim.projectiles.some(projectile => projectile.circuit), false);
});

test('Supernova consumes only its own burns in range and creates a golden blast event', () => {
    const { sim, skills, hero } = setup();
    buy(skills, hero, 'sunscorch', 'awakening', 'blazingShots', 'solarFlare', 'supernova');
    const near = enemy(sim), far = enemy(sim);
    Object.assign(near, { x: hero.x + 10, y: hero.y });
    Object.assign(far, { x: hero.x + hero.stats().range + 20, y: hero.y });
    near.solarBurns = new Map([[hero.id, { remaining: 3, tickElapsed: 0 }]]);
    far.solarBurns = new Map([[hero.id, { remaining: 3, tickElapsed: 0 }]]);
    sim.enemies = [near, far];
    quietCombat(sim);
    hero.solarRuntime.supernovaCooldown = 0;
    sim.step(0.05);
    assert.ok(near.hp < near.maxHP - hero.stats().damage);
    assert.equal(near.solarBurns.size, 0);
    assert.equal(far.solarBurns.size, 1);
    assert.ok(sim.events.some(event => event.type === 'supernova'));
});

test('Dawn range and attack speed support a chosen ally and do not stack from two sources', () => {
    const { sim, skills, hero } = setup();
    buy(skills, hero, 'sunscorch', 'awakening', 'firstLight', 'radiantBlessing', 'eternalDawn');
    const ally = new Hero(sim.nextId++, hero.x + 30, hero.y, HYPERION);
    const second = new Hero(sim.nextId++, hero.x + 70, hero.y, HYPERION);
    sim.towers.push(ally, second);
    hero.supportTargetId = ally.id; second.supportTargetId = ally.id;
    quietCombat(sim);
    sim.step(0); // install support hooks for the newly added heroes
    buy(skills, second, 'sunscorch', 'awakening', 'firstLight', 'radiantBlessing', 'eternalDawn');
    const target = enemy(sim);
    Object.assign(target, { x: ally.x + HYPERION.range * 1.1, y: ally.y });
    sim.enemies = [target];
    ally.cooldown = 0;
    sim.step(0.05);
    assert.equal(sim.projectiles.length, 1, 'ally can target beyond its normal range');
    assert.ok(target.solarIllumination?.size > 0);
    assert.ok(Math.abs(ally.cooldown - 1 / (HYPERION.attacksPerSecond * SOLAR_EFFECTS.dawn.attackSpeedMultiplier)) < 0.001);
});
