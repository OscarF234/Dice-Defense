import test from 'node:test';
import assert from 'node:assert/strict';
import { Hero } from '../game/entities/Hero.js';
import { HYPERION } from '../game/config.js';
import { DICE_CATALOG, ROSTER_CATALOG } from './diceDefinitions.js';
import { applyCasinoBalance } from './balance.js';
import { DICE_LEVEL_BALANCE, ROSTER_BALANCE } from './rosterBalance.js';
import { encounter } from '../../scripts/benchmark-dice.mjs';

test('every die pays the same normal upgrade price at every tested level', () => {
    applyCasinoBalance();
    const definitions = [HYPERION, ...DICE_CATALOG.map(d => d.definition), ...ROSTER_CATALOG.map(d => d.definition)];
    for (const level of [1, 2, 5, 10, 25, 50, 100, 500]) {
        const expected = Math.ceil(DICE_LEVEL_BALANCE.cost * DICE_LEVEL_BALANCE.costGrowth ** (level - 1));
        for (const definition of definitions) {
            assert.equal(new Hero(1, 0, 0, definition, level).upgradeCost, expected, `${definition.name}, level ${level}`);
        }
    }
});

test('rapid and heavy dice retain comparable level growth after attack-speed caps', () => {
    applyCasinoBalance();
    for (const level of [10, 50, 100]) for (const die of ROSTER_CATALOG) {
        const hero = new Hero(1, 0, 0, die.definition), first = hero.stats(1), later = hero.stats(level);
        const growth = later.damage * later.attacksPerSecond / (first.damage * first.attacksPerSecond);
        const expected = 1.32 ** (level - 1) * Math.min(4, 1.045 ** (level - 1));
        assert.ok(Math.abs(growth / expected - 1) < 1e-10, die.name);
    }
    assert.equal(new Hero(1, 0, 0, HYPERION, 100).stats().burstMultiplier, 3.5);
});

test('Thunder Dragon beats Fire against flying groups without replacing its boss niche', () => {
    for (const level of [1, 10, 25]) {
        const fire = encounter('hyperion', { level, type: 'harpy', count: 5 });
        const thunder = encounter('roster-thunder-dragon', { level, type: 'harpy', count: 5 });
        assert.ok(thunder.dps > fire.dps * 1.3, `Flying group at level ${level}: ${thunder.dps} vs ${fire.dps}`);
        const fireBoss = encounter('hyperion', { level, type: 'hydra' });
        const thunderBoss = encounter('roster-thunder-dragon', { level, type: 'hydra' });
        assert.ok(fireBoss.dps > thunderBoss.dps * .9, `Regenerating boss at level ${level}`);
    }
});

test('specialists contribute through boss damage, control and allied support', () => {
    const options = { level: 10 };
    assert.ok(encounter('roster-sniper', { ...options, type: 'hydra' }).dps
        > encounter('hyperion', { ...options, type: 'hydra' }).dps * 1.5);
    assert.ok(encounter('roster-frost', { ...options, type: 'satyr' }).controlUptime > .75);
    assert.ok(encounter('roster-haste', { ...options, allies: true }).dps
        > encounter('roster-haste', { ...options, allies: true, supportTarget: false }).dps);
});

test('the entire roster has an explicit role and a useful direct-damage floor', () => {
    assert.equal(Object.keys(ROSTER_BALANCE).length, 100);
    const fire = encounter('hyperion', { level: 10 }).dps;
    for (const die of ROSTER_CATALOG) {
        const result = encounter(die.id, { level: 10, seconds: 24 });
        assert.ok(result.dps >= fire * .5, `${die.name}: ${result.dps} vs Fire ${fire}`);
    }
});
