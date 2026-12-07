import test from 'node:test';
import assert from 'node:assert/strict';
import { Hero } from '../game/entities/Hero.js';
import { HYPERION } from '../game/config.js';
import { Economy } from '../game/systems/Economy.js';
import { traitMultiplier } from '../game/enemies/traits.js';
import { DICE_SPECIALTIES } from './diceDefinitions.js';
import { ROSTER_100 } from './roster100.js';
import { equipmentDamageMultiplier, installCasinoEquipment } from './equipment.js';
import { GEAR_RULES, bestGearTier, chestDrops, grantChest,
    installGearProgression, mergeGear, normalizeGearInventory } from './gear.js';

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

test('chests contain balanced gear quantities and only first milestone clears grant them', () => {
    assert.equal(chestDrops(14), null);
    const { sim, saves } = fixture();
    sim.finishWave();
    const inventory = sim.gearInventory;
    assert.equal(inventory.claimedWaves[0], 15);
    assert.equal(Object.values(inventory.weapons).reduce((sum, tiers) => sum + tiers[0], 0), GEAR_RULES.weaponsPerChest);
    assert.equal(Object.values(inventory.runes).reduce((sum, tiers) => sum + tiers[0], 0), GEAR_RULES.runesPerChest);
    assert.equal(sim.events.filter(event => event.type === 'gearChest').length, 1);
    assert.equal(saves(), 1);
    sim.finishWave();
    assert.equal(sim.events.filter(event => event.type === 'gearChest').length, 1);
    sim.wave = 30; sim.finishWave();
    assert.deepEqual(inventory.claimedWaves, [15, 30]);
    sim.progression.mode = 'farm'; sim.wave = 15; sim.finishWave();
    assert.deepEqual(inventory.claimedWaves, [15, 30]);
    assert.equal(sim.spawnEnemy().reward, Math.ceil(100 * GEAR_RULES.farmRewardMultiplier));
});

test('two identical tier 1 items merge to tier 2, strengthen equipment, and survive reload', () => {
    const { sim, hero } = fixture();
    const inventory = sim.gearInventory;
    inventory.weapons.pair[0] = 2;
    inventory.runes.star[0] = 2;
    assert.equal(mergeGear(inventory, 'weapons', 'pair', 1), true);
    assert.equal(mergeGear(inventory, 'runes', 'star', 1), true);
    assert.equal(mergeGear(inventory, 'runes', 'star', 1), false);
    assert.equal(bestGearTier(inventory, 'weapons', 'pair'), 2);
    assert.equal(sim.equipGear(hero.id, 'weapons', 'pair'), true);
    assert.equal(sim.equipGear(hero.id, 'runes', 'star'), true);
    assert.equal(hero.equipment.weaponTier, 2);
    assert.equal(hero.equipment.runeTiers.star, 2);
    assert.ok(equipmentDamageMultiplier(hero.equipment) > 1.06);
    assert.ok(traitMultiplier({ traits: ['boss'] }, hero.combatModifiers) > 1.18);
    const saved = sim.snapshot();
    const restored = fixture(saved);
    assert.deepEqual(restored.sim.gearInventory, inventory);
    assert.equal(restored.sim.gearInventory.weapons.pair[1], 1);
    assert.equal(restored.sim.gearInventory.runes.star[1], 1);
});

test('claimed chest state and invalid merge requests are safe', () => {
    const inventory = normalizeGearInventory();
    assert.equal(grantChest(inventory, 15, () => 0)?.weapons.length, GEAR_RULES.weaponsPerChest);
    assert.equal(grantChest(inventory, 15, () => 0), null);
    assert.equal(mergeGear(inventory, 'weapons', 'unknown', 1), false);
    assert.equal(mergeGear(inventory, 'weapons', 'pair', 6), false);
    assert.equal(normalizeGearInventory({ claimedWaves: [15, 15, 16, -1] }).claimedWaves.length, 1);
});
