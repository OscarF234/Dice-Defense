import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../game/systems/Simulation.js';
import { Hero } from '../game/entities/Hero.js';
import { installEnemySystem } from '../enemySystem.js';
import { installDiceAbilities } from './diceAbilities.js';
import { installRosterAbilities } from './rosterAbilities.js';
import { DICE_CATALOG, ROSTER_CATALOG } from './diceDefinitions.js';
import { installSupportTargets, usesSupportTarget } from './supportTargets.js';
import { applyDiceDebuff } from '../game/combat/diceDebuffs.js';
import { hasStatus } from '../game/combat/statuses.js';

function setup(names, saved = null) {
    const catalog = [...DICE_CATALOG, ...ROSTER_CATALOG];
    const sim = new Simulation();
    sim.towers = names.map((name, i) => new Hero(i + 1, i * 500, 100,
        catalog.find(die => die.name === name || die.id === name).definition));
    sim.towers.forEach(hero => { hero.cooldown = 1e6; });
    sim.removeHero = id => {
        const hero = sim.towers.find(hero => hero.id === id);
        sim.towers = sim.towers.filter(hero => hero.id !== id);
        return hero;
    };
    const scene = { sim, restoredProgress: saved, persist() {}, ui: { render() {} } };
    installEnemySystem(scene); installSupportTargets(scene); installDiceAbilities(scene); installRosterAbilities(scene);
    sim.phase = 'combat'; sim.waves.update = () => {}; sim.waves.complete = () => false;
    return { sim, scene };
}

test('chosen buffs cross the board, affect only their target, and clear immediately on retarget', () => {
    const { sim } = setup(['Haste', 'Dart', 'Sniper']);
    const [source, first, second] = sim.towers;
    const a = first.stats().attacksPerSecond, b = second.stats().attacksPerSecond;
    sim.step(.05); assert.equal(first.stats().attacksPerSecond, a);
    assert.equal(sim.setSupportTarget(source.id, first.id), true);
    sim.step(.05); assert.ok(first.stats().attacksPerSecond > a);
    assert.equal(second.stats().attacksPerSecond, b);
    source.x = 2000; first.x = 3000;
    sim.step(.05); assert.ok(first.stats().attacksPerSecond > a);
    sim.setSupportTarget(source.id, second.id);
    assert.equal(first.stats().attacksPerSecond, a);
    sim.step(.05); assert.ok(second.stats().attacksPerSecond > b);
    sim.setSupportTarget(source.id, null);
    assert.equal(second.stats().attacksPerSecond, b);
    assert.equal(sim.setSupportTarget(source.id, source.id), false);
    assert.equal(sim.setSupportTarget(first.id, second.id), false);
});

test('Heart targets one die regardless of distance and respects Nullify', () => {
    const { sim } = setup(['support', 'Dart', 'Sniper']);
    const [heart, first, second] = sim.towers;
    const base = first.stats().attacksPerSecond, other = second.stats().attacksPerSecond;
    sim.setSupportTarget(heart.id, first.id); sim.step(.05);
    assert.ok(first.stats().attacksPerSecond > base);
    assert.equal(second.stats().attacksPerSecond, other);
    applyDiceDebuff(sim, { id: 999, x: 0, y: 0 }, heart, 'nullify'); sim.step(.05);
    assert.equal(first.stats().attacksPerSecond, base);
});

test('Coupon and Cashback apply discounts only to the chosen die across the board', () => {
    const { sim } = setup(['Coupon', 'Cashback', 'Dart', 'Sniper']);
    const [coupon, cashback, target, other] = sim.towers;
    sim.economy.gold = 100000;
    sim.setSupportTarget(coupon.id, target.id); sim.setSupportTarget(cashback.id, target.id);
    let cost = target.upgradeCost, before = sim.economy.gold;
    assert.equal(sim.upgrade(target.id), true);
    assert.equal(before - sim.economy.gold, cost - Math.floor(cost * .12) - Math.floor(cost * .08));
    cost = other.upgradeCost; before = sim.economy.gold;
    assert.equal(sim.upgrade(other.id), true);
    assert.equal(before - sim.economy.gold, cost);
});

test('Warden protects only the chosen die and removes its debuffs at any distance', () => {
    const { sim } = setup(['Warden', 'Dart', 'Sniper']);
    const [warden, target, other] = sim.towers, enemy = { id: 999, x: 0, y: 0 };
    applyDiceDebuff(sim, enemy, target, 'weaken');
    sim.setSupportTarget(warden.id, target.id); sim.step(.05);
    assert.equal(hasStatus(target, 'damageMultiplier'), false);
    assert.equal(applyDiceDebuff(sim, enemy, target, 'slow'), false);
    assert.equal(applyDiceDebuff(sim, enemy, other, 'slow'), true);
});

test('support links survive save/restore and movement, and clear when a linked die is removed', () => {
    const { sim } = setup(['Haste', 'Dart']);
    const [source, target] = sim.towers;
    sim.setSupportTarget(source.id, target.id);
    source.x = 1000; target.x = 0;
    const save = sim.snapshot();
    assert.equal(save.towers[0].supportTargetId, target.id);
    const restored = setup(['Haste', 'Dart'], save).sim;
    assert.equal(restored.towers[0].supportTargetId, target.id);
    restored.step(.05); restored.removeHero(target.id);
    assert.equal(restored.towers[0].supportTargetId, null);
    assert.equal(restored.setSupportTarget(source.id, 1234), false);
    assert.equal(usesSupportTarget({ definition: { id: 'roster-flame-dragon' }, diceSkills: { tier: 2 } }), true);
});

test('Oracle improves only the selected roster die rolls across the board', () => {
    const { sim } = setup(['Oracle', 'Loaded', 'Lucky']);
    const [oracle, loaded, lucky] = sim.towers;
    sim.setSupportTarget(oracle.id, loaded.id); sim.rollDie = () => 4;
    const target = sim.spawnEnemy('slime', 0);
    Object.assign(target, { x: loaded.x + 30, y: loaded.y, hp: 1e7, maxHP: 1e7, baseSpeed: 0 });
    target.update = () => {};
    loaded.cooldown = 0; sim.step(.01);
    assert.equal(loaded.roster.lastRoll, 5);
    target.x = lucky.x + 30; target.y = lucky.y;
    lucky.cooldown = 0; sim.step(.01);
    assert.equal(lucky.roster.lastRoll, 4);
});

test('Conductor assists the chosen legacy die rather than an unselected die', () => {
    const { sim } = setup(['Conductor', 'ice', 'Dart']);
    const [conductor, ice, dart] = sim.towers;
    sim.setSupportTarget(conductor.id, ice.id);
    const first = sim.spawnEnemy('slime', 0), second = sim.spawnEnemy('slime', 1);
    Object.assign(first, { x: 500, y: 200, hp: 1e7, maxHP: 1e7, shield: 0 });
    Object.assign(second, { x: 530, y: 200, hp: 1e7, maxHP: 1e7, shield: 0 });
    const strike = hero => sim.impact({ sourceHeroId: hero.id, target: first, stats: hero.stats(), burst: false, damageType: hero.definition.damageType });
    strike(dart); assert.equal(second.hp, 1e7);
    strike(ice); assert.ok(second.hp < 1e7);
});
