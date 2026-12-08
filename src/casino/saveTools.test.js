import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME, MAP } from '../game/config.js';
import { SAVE_KEYS, clearProgress, exportSaveText, installImportedSave,
    validateImportedSave } from './saveTools.js';

const tiles = [{ id: 21, x: 32, y: 96 }, { id: 22, x: 96, y: 96 }];
const sample = () => ({ version: GAME.saveVersion, mapId: MAP.id, gridVersion: 1,
    gold: 420, goldChips: 5, progression: { highestCleared: 15, highestReached: 15, mode: 'push', farmWave: 1 },
    credits: {}, unlockedTiles: [21], towers: [{ id: 1, heroId: 'hyperion', level: 3,
        x: 32, y: 96, slotId: 21 }], summonScrolls: 2, summonedHeroIds: [],
    gearInventory: { weapons: {}, runes: {}, claimedWaves: [15] } });
function storage() {
    const values = new Map();
    return { values, getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}

test('exported and raw saves validate with a readable progress preview', () => {
    const save = sample();
    const exported = exportSaveText(save);
    assert.equal(validateImportedSave(exported, tiles).ok, true);
    assert.deepEqual(validateImportedSave(exported, tiles).summary,
        { wave: 15, chips: 420, goldChips: 5, blackChips: 0, dice: 1, tiles: 1 });
    assert.equal(validateImportedSave(JSON.stringify(save), tiles).ok, true);
    assert.equal(validateImportedSave('{broken', tiles).ok, false);
});

test('import rejects wrong maps, impossible tiles, duplicate dice and corrupt reward records', () => {
    const check = candidate => validateImportedSave(JSON.stringify(candidate), tiles).ok;
    assert.equal(check({ ...sample(), mapId: 'unknown' }), false);
    assert.equal(check({ ...sample(), unlockedTiles: [999] }), false);
    const duplicate = sample(); duplicate.towers.push({ ...duplicate.towers[0], id: 2, slotId: 22 });
    duplicate.unlockedTiles.push(22);
    assert.equal(check(duplicate), false);
    assert.equal(check({ ...sample(), credits: { 15: [-1] } }), false);
    assert.equal(check({ ...sample(), gold: -1 }), false);
    assert.equal(check({ ...sample(), goldChips: -1 }), false);
});

test('import replaces both active save keys and reset removes only those keys', () => {
    const store = storage(), save = sample();
    store.setItem('unrelated', 'keep');
    assert.equal(installImportedSave(store, save), true);
    assert.deepEqual(JSON.parse(store.getItem(SAVE_KEYS[0])), save);
    assert.deepEqual(JSON.parse(store.getItem(SAVE_KEYS[1])), save);
    assert.equal(clearProgress(store), true);
    assert.equal(store.getItem(SAVE_KEYS[0]), null);
    assert.equal(store.getItem(SAVE_KEYS[1]), null);
    assert.equal(store.getItem('unrelated'), 'keep');
});

test('failed import restores the previous save keys', () => {
    const store = storage();
    store.setItem(SAVE_KEYS[0], 'old base'); store.setItem(SAVE_KEYS[1], 'old board');
    const set = store.setItem; let fail = true;
    store.setItem = (key, value) => {
        if (key === SAVE_KEYS[0] && fail) { fail = false; throw new Error('storage full'); }
        return set(key, value);
    };
    assert.equal(installImportedSave(store, sample()), false);
    assert.equal(store.getItem(SAVE_KEYS[0]), 'old base');
    assert.equal(store.getItem(SAVE_KEYS[1]), 'old board');
});
