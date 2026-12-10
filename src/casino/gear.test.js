import test from 'node:test';
import assert from 'node:assert/strict';
import { Hero } from '../game/entities/Hero.js';
import { HYPERION } from '../game/config.js';
import { Economy } from '../game/systems/Economy.js';
import { traitMultiplier } from '../game/enemies/traits.js';
import { DICE_SPECIALTIES } from './diceDefinitions.js';
import { ROSTER_100 } from './roster100.js';
import { equipmentDamageMultiplier, installCasinoEquipment } from './equipment.js';
import { GEAR_RULES, bestGearTier, installGearProgression, mergeGear, normalizeGearInventory } from './gear.js';

function fixture(saved = null) {
    const hero = new Hero(1, 100, 100, HYPERION);
    let saves = 0;
    const sim = { towers: [hero], economy: new Economy(1000), progression: { highestCleared: saved?.progression?.highestCleared ?? 0, mode: 'push' },
        phase: 'intermission', wave: 15, path: { length: 900 }, events: [], damage() {}, notify() {}, emit(type, detail) { this.events.push({ type, ...detail }); },
        finishWave() { this.progression.highestCleared = Math.max(this.progression.highestCleared, this.wave); },
        spawnEnemy() { return { reward: 100 }; },
        snapshot() { return { progression: { ...this.progression }, towers: this.towers.map(h => ({ id: h.id })) }; } };
    const scene = { sim, restoredProgress: saved, persist: () => { saves++; }, ui: { render() {} } };
    installCasinoEquipment(scene); installGearProgression(scene);
    return { scene, sim, hero, saves: () => saves };
}

test('each die has one bounded specialty and multi-trait foes match it once', () => {
    assert.equal(Object.keys(DICE_SPECIALTIES).length, 12 + ROSTER_100.filter(die => die.traits.length).length);
    for (const [id, specialty] of Object.entries(DICE_SPECIALTIES)) {
        const modifier = { id: `die:${id}`, ...specialty };
        const first = specialty.traits[0];
        assert.ok(traitMultiplier({ traits: [first] }, [modifier]) >= 1);
        assert.equal(traitMultiplier({ traits: specialty.traits }, [modifier]),
            traitMultiplier({ traits: [first] }, [modifier]));
        assert.equal(traitMultiplier({ traits: ['unrelated'] }, [modifier]), 1);
    }
});

test('wave clears no longer generate chest rewards or pattern gear', () => {
    const { sim } = fixture();
    sim.finishWave();
    const inventory = sim.gearInventory;
    assert.equal(Object.values(inventory.weapons).reduce((sum, tiers) => sum + tiers[0], 0), 0);
    assert.equal(Object.hasOwn(inventory, 'claimedWaves'), false);
    assert.equal(sim.events.filter(event => event.type === 'gearChest').length, 0);
    sim.finishWave();
    sim.wave = 30; sim.finishWave();
    sim.progression.mode = 'farm'; sim.wave = 15; sim.finishWave();
    assert.equal(sim.events.filter(event => event.type === 'gearChest').length, 0);
    assert.equal(sim.spawnEnemy().reward, Math.ceil(100 * GEAR_RULES.farmRewardMultiplier));
});

test('two identical tier 1 items merge to tier 2, strengthen equipment, and survive reload', () => {
    const { sim, hero } = fixture();
    const inventory = sim.gearInventory;
    inventory.weapons.pair[0] = 2;
    assert.equal(mergeGear(inventory, 'weapons', 'pair', 1), true);
    assert.equal(mergeGear(inventory, 'weapons', 'pair', 1), false);
    assert.equal(bestGearTier(inventory, 'weapons', 'pair'), 2);
    assert.equal(sim.equipGear(hero.id, 'weapons', 'pair'), true);
    assert.equal(hero.equipment.weaponTier, 2);
    assert.ok(equipmentDamageMultiplier(hero.equipment) >= 2);
    assert.ok(traitMultiplier({ traits: ['fast'] }, hero.combatModifiers, 'attackSpeedBonus') > 1);
    const saved = sim.snapshot();
    const restored = fixture(saved);
    assert.deepEqual(restored.sim.gearInventory, inventory);
    assert.equal(restored.sim.gearInventory.weapons.pair[1], 1);
    assert.equal(Object.hasOwn(restored.sim.gearInventory, 'runes'), false);
});

test('legacy chest metadata is discarded and invalid merge requests are safe', () => {
    const inventory = normalizeGearInventory({ weapons: { pair: [1] }, claimedWaves: [15, 15, 16, -1],
        lastChest: { wave: 15, weapons: ['pair'] } });
    assert.equal(mergeGear(inventory, 'weapons', 'unknown', 1), false);
    assert.equal(mergeGear(inventory, 'weapons', 'pair', 6), false);
    assert.equal(Object.hasOwn(inventory, 'claimedWaves'), false);
    assert.equal(Object.hasOwn(inventory, 'lastChest'), false);
    assert.equal(inventory.weapons.pair[0], 1);
});
