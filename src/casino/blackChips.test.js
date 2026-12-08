import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../game/systems/Simulation.js';
import { MAP } from '../game/config.js';
import { enemyWaveDefinition } from '../game/enemies/compositions.js';
import { installEnemySystem } from '../enemySystem.js';
import { installSolarSkills, SOLAR_SKILLS } from '../solarSkills.js';
import { installDiceAbilities } from './diceAbilities.js';
import { DICE_CATALOG } from './diceDefinitions.js';
import { Hero } from '../game/entities/Hero.js';
import { BLACK_CHIP_RULES, bossChipReward, installBlackChips } from './blackChips.js';

function setup(saved = null) {
    globalThis.localStorage = { getItem: () => null };
    const sim = new Simulation(saved);
    const scene = { sim, restoredProgress: saved, persist() {}, ui: { render() {} } };
    installEnemySystem(scene); installBlackChips(scene);
    return { sim, scene };
}

test('every 25th wave ends in a boss, introducing then rotating all six new bosses', () => {
    const expected = ['madJester', 'pitBoss', 'queenSpades', 'rouletteTitan', 'fortuneDragon', 'houseKing', 'madJester'];
    for (let i = 0; i < expected.length; i++) {
        const wave = (i + 1) * 25;
        assert.equal(enemyWaveDefinition(wave).roster.at(-1), expected[i]);
        assert.equal(enemyWaveDefinition(wave - 1).roster.some(id => expected.includes(id)), false);
    }
});

test('boss black chips halve by encounter, run out on reruns, and survive saves', () => {
    const { sim } = setup();
    sim.wave = 25;
    const payouts = [];
    for (let i = 0; i < 6; i++) {
        const before = sim.economy.blackChips;
        const boss = sim.spawnEnemy('hydra', i);
        sim.damage(boss, boss.maxHP * 100);
        payouts.push(sim.economy.blackChips - before);
    }
    assert.deepEqual(payouts, [8, 4, 2, 1, 0, 0]);
    const generated = sim.spawnEnemy('hydra', 20, undefined, { generated: true, reward: 0 });
    sim.damage(generated, generated.maxHP * 100);
    assert.equal(sim.economy.blackChips, 15);
    const save = sim.snapshot();
    const restored = setup(save).sim;
    assert.equal(restored.economy.blackChips, 15);
    assert.equal(restored.economy.bossKills['25:hydra'], 6);
    assert.equal(bossChipReward(50, 0), 12);
    assert.equal(bossChipReward(50, 5), 0);
});

test('skill purchases use black chips and die levels, without spending regular chips', () => {
    const { sim, scene } = setup();
    sim.economy.gold = 1e6;
    const skills = installSolarSkills(scene);
    const fire = sim.place(MAP.summonSpots[0].x, MAP.summonSpots[0].y);
    sim.economy.gold = 0;
    sim.economy.blackChips = BLACK_CHIP_RULES.fireCosts[0];
    assert.equal(skills.status(fire, 'sunscorch'), 'need-level');
    fire.level = BLACK_CHIP_RULES.fireLevels[0];
    assert.equal(skills.buy(fire, 'sunscorch'), true);
    assert.equal(sim.economy.blackChips, 0);
    assert.equal(sim.economy.gold, 0);
    const ice = new Hero(sim.nextId++, fire.x + 50, fire.y, DICE_CATALOG[0].definition, 1);
    sim.towers.push(ice);
    const abilities = installDiceAbilities(scene);
    sim.economy.blackChips = BLACK_CHIP_RULES.diceCosts[0];
    assert.equal(abilities.buy(ice), false);
    ice.level = BLACK_CHIP_RULES.diceLevels[0];
    assert.equal(abilities.buy(ice), true);
    assert.equal(sim.economy.blackChips, 0);
    assert.equal(sim.economy.gold, 0);
    assert.equal(abilities.respec(ice), true);
    assert.equal(sim.economy.blackChips, BLACK_CHIP_RULES.diceCosts[0]);
    assert.equal(sim.economy.gold, 0);
});

test('respecializing an old save refunds only gold previously paid for skills', () => {
    const original = setup().sim;
    original.place(MAP.summonSpots[0].x, MAP.summonSpots[0].y);
    const saved = original.snapshot();
    saved.towers[0].skills = { purchased: ['sunscorch', 'awakening', 'blazingShots'], branch: 'sunfire' };
    const { sim, scene } = setup(saved);
    const skills = installSolarSkills(scene);
    const before = sim.economy.gold;
    assert.equal(skills.respec(sim.towers[0]), true);
    assert.equal(sim.economy.gold - before, SOLAR_SKILLS.blazingShots.cost);
    assert.equal(sim.economy.blackChips, 0);
});

test('black-only skill purchases stay black-only after saving and respecializing', () => {
    const { sim, scene } = setup();
    const skills = installSolarSkills(scene);
    const fire = sim.place(MAP.summonSpots[0].x, MAP.summonSpots[0].y);
    fire.level = BLACK_CHIP_RULES.fireLevels[2];
    sim.economy.gold = 0;
    sim.economy.blackChips = 13;
    for (const id of ['sunscorch', 'awakening', 'blazingShots']) assert.equal(skills.buy(fire, id), true);
    const saved = sim.snapshot();
    assert.deepEqual(saved.towers[0].skills.goldPaid, []);
    const restored = setup(saved);
    const restoredSkills = installSolarSkills(restored.scene);
    assert.equal(restoredSkills.respec(restored.sim.towers[0]), true);
    assert.equal(restored.sim.economy.gold, 0);
    assert.equal(restored.sim.economy.blackChips, BLACK_CHIP_RULES.fireCosts[2]);
});
