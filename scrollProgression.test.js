import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME } from './src/game/config.js';
import { Simulation } from './src/game/systems/Simulation.js';
import { loadSave } from './src/game/systems/Save.js';
import { installScrollProgression, scrollRewardForWave } from './src/scrollProgression.js';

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

test('scroll milestones add at overlapping waves and ignore ordinary waves', () => {
    assert.equal(scrollRewardForWave(9), 0);
    assert.equal(scrollRewardForWave(10), 1);
    assert.equal(scrollRewardForWave(25), 10);
    assert.equal(scrollRewardForWave(50), 11);
    assert.equal(scrollRewardForWave(100), 11);
    assert.equal(scrollRewardForWave(0), 0);
});

test('only a first clear pays scrolls; replaying a wave cannot pay twice', () => {
    const sim = setup();
    sim.progression.highestCleared = 9;
    clear(sim, 10);
    assert.equal(sim.summonScrolls, 1);
    clear(sim, 10);
    assert.equal(sim.summonScrolls, 1);
    sim.progression.highestCleared = 24;
    clear(sim, 25);
    assert.equal(sim.summonScrolls, 11);
    sim.progression.highestCleared = 49;
    clear(sim, 50);
    assert.equal(sim.summonScrolls, 22);
    assert.equal(sim.events.filter(event => event.type === 'scrollReward').length, 3);
});

test('scroll balance persists through existing saves without retroactive milestone rewards', () => {
    const sim = setup();
    sim.progression.highestCleared = 9;
    clear(sim, 10);
    const saved = sim.snapshot();
    assert.equal(saved.summonScrolls, 1);
    const storage = { getItem: key => key === GAME.saveKey ? JSON.stringify(saved) : null };
    const restored = setup(loadSave(storage), storage);
    assert.equal(restored.summonScrolls, 1);
    clear(restored, 10);
    assert.equal(restored.summonScrolls, 1);

    delete saved.summonScrolls;
    const oldStorage = { getItem: () => JSON.stringify(saved) };
    assert.equal(setup(loadSave(oldStorage), oldStorage).summonScrolls, 0);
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
