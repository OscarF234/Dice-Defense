import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME } from './src/game/config.js';
import { Simulation } from './src/game/systems/Simulation.js';
import { loadSave } from './src/game/systems/Save.js';
import { GOLD_CHIP_RULES, goldChipRewardForWave, installScrollProgression } from './src/scrollProgression.js';

function setup(saved = null, storage = { getItem: () => null }, catalog) {
    globalThis.localStorage = storage;
    const sim = new Simulation(saved);
    const scene = { sim, persist() {} };
    installScrollProgression(scene, catalog);
    return sim;
}

function clear(sim, wave) {
    sim.wave = wave;
    sim.phase = 'combat';
    sim.progression.highestReached = Math.max(sim.progression.highestReached, wave);
    sim.finishWave();
}

test('first clears award five gold chips every ten waves', () => {
    assert.equal(goldChipRewardForWave(9), 0);
    assert.equal(goldChipRewardForWave(10), 5);
    assert.equal(goldChipRewardForWave(25), 0);
    assert.equal(goldChipRewardForWave(50), 5);
    assert.equal(goldChipRewardForWave(100), 5);
    assert.equal(goldChipRewardForWave(0), 0);
});

test('only a first clear pays gold chips; replaying a wave cannot pay twice', () => {
    const sim = setup();
    sim.progression.highestCleared = 9;
    clear(sim, 10);
    assert.equal(sim.economy.goldChips, 5);
    assert.equal(sim.summonScrolls, 0);
    clear(sim, 10);
    assert.equal(sim.economy.goldChips, 5);
    sim.progression.highestCleared = 24;
    clear(sim, 25);
    assert.equal(sim.economy.goldChips, 5);
    sim.progression.highestCleared = 49;
    clear(sim, 50);
    assert.equal(sim.economy.goldChips, 10);
    assert.equal(sim.events.filter(event => event.type === 'goldChipReward').length, 2);
});

test('ticket purchases cost four gold chips and preserve existing save balances', () => {
    const sim = setup();
    sim.progression.highestCleared = 9;
    clear(sim, 10);
    assert.equal(sim.buySummonTicket(), true);
    assert.equal(sim.economy.goldChips, 1);
    const saved = sim.snapshot();
    assert.equal(saved.summonScrolls, 1);
    assert.equal(saved.goldChips, 1);
    const storage = { getItem: key => key === GAME.saveKey ? JSON.stringify(saved) : null };
    const restored = setup(loadSave(storage), storage);
    assert.equal(restored.summonScrolls, 1);
    assert.equal(restored.economy.goldChips, 1);
    assert.equal(restored.buySummonTicket(), false);
    clear(restored, 10);
    assert.equal(restored.summonScrolls, 1);
    assert.equal(restored.economy.goldChips, 1);

    delete saved.goldChips;
    const oldStorage = { getItem: () => JSON.stringify(saved) };
    const legacy = setup(loadSave(oldStorage), oldStorage);
    assert.equal(legacy.summonScrolls, 1);
    assert.equal(legacy.economy.goldChips, 0);
    assert.equal(GOLD_CHIP_RULES.ticketCost, 4);
});

test('future roster entries can be summoned once for their configured scroll cost', () => {
    const catalog = [{ id: 'future-hero', name: 'Future Hero', scrollCost: 2 }];
    const sim = setup(null, { getItem: () => null }, catalog);
    sim.summonScrolls = 1;
    assert.equal(sim.summonHero('future-hero'), false);
    sim.summonScrolls = 3;
    assert.equal(sim.summonHero('missing'), false);
    assert.equal(sim.summonHero('future-hero'), true);
    assert.equal(sim.summonScrolls, 1);
    assert.deepEqual(sim.summonedHeroIds, ['future-hero']);
    assert.equal(sim.summonHero('future-hero'), false);
    const saved = sim.snapshot();
    const storage = { getItem: () => JSON.stringify(saved) };
    const restored = setup(loadSave(storage), storage, catalog);
    assert.equal(restored.summonScrolls, 1);
    assert.deepEqual(restored.summonedHeroIds, ['future-hero']);
});
