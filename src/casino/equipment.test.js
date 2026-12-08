import test from 'node:test';
import assert from 'node:assert/strict';
import { Hero } from '../game/entities/Hero.js';
import { HYPERION } from '../game/config.js';
import { Economy } from '../game/systems/Economy.js';
import { traitMultiplier } from '../game/enemies/traits.js';
import { resolveDamage } from '../game/combat/damage.js';
import { ACTIVE_RUNE_LIMIT, POKER_WEAPONS, SYMBOL_RUNES, installCasinoEquipment,
    equipmentDamageMultiplier, equipmentDirectMultiplier, equipmentPurchaseCost, normalizeEquipment } from './equipment.js';

function fixture(restored = null) {
    const hero = new Hero(1, 100, 100, HYPERION), notifications = [], hits = [];
    let saves = 0, renders = 0;
    const sim = {
        towers: [hero], economy: new Economy(10000, {}, 10), path: { length: 900 },
        notify: text => notifications.push(text),
        damage(enemy, amount, context) { hits.push({ enemy, amount, context }); return amount; },
        place(x, y) { const placed = new Hero(2, x, y, HYPERION); this.towers.push(placed); return placed; },
        deployHero(x, y) { return this.place(x, y); },
        snapshot() { return { towers: this.towers.map(tower => ({ id: tower.id, level: tower.level })) }; }
    };
    const scene = { sim, restoredProgress: restored, persist: () => { saves++; },
        ui: { render: () => { renders++; } } };
    installCasinoEquipment(scene);
    return { scene, hero, sim, hits, notifications, counts: () => ({ saves, renders }) };
}

test('paid weapons double base damage, cost gold chips, and retain situational effects', () => {
    assert.ok(POKER_WEAPONS.slice(1).every(item => item.cost === 3 && item.baseDamage === 1));
    assert.ok(SYMBOL_RUNES.every(item => item.cost === 500 && item.baseDamage === .02));
    assert.equal(new Set(POKER_WEAPONS.slice(1).map(item => item.description)).size, POKER_WEAPONS.length - 1);
    const { hero, sim } = fixture();
    const base = hero.stats().damage;
    assert.equal(sim.buyPokerWeapon(1, 5), true); // Flush can be chosen first.
    assert.equal(sim.economy.gold, 10000);
    assert.equal(sim.economy.goldChips, 7);
    assert.equal(hero.stats().damage, base * 2);
    assert.equal(traitMultiplier({ traits: ['flying'] }, hero.combatModifiers), 1.25);
    assert.equal(traitMultiplier({ traits: ['normal'] }, hero.combatModifiers), 1);
    assert.equal(sim.buyPokerWeapon(1, 1), true);
    assert.equal(hero.stats().damage, base * 2);
    assert.equal(traitMultiplier({ traits: ['fast'] }, hero.combatModifiers, 'attackSpeedBonus'), 1.2);
    assert.equal(traitMultiplier({ traits: ['flying'] }, hero.combatModifiers), 1);
    assert.equal(sim.buyPokerWeapon(1, 5), true);
    assert.equal(sim.economy.goldChips, 3); // Already owned; switching is free.
    assert.equal(equipmentPurchaseCost(hero.equipment, 'weapons', POKER_WEAPONS[2]), 5);
    assert.deepEqual(hero.equipment.ownedWeapons, [0, 5, 1]);
    assert.equal(sim.buyPokerWeapon(1, 5), false);
});

test('regular chips cannot replace gold chips for weapon purchases', () => {
    const { hero, sim } = fixture();
    sim.economy.goldChips = 2;
    const base = hero.stats().damage;
    assert.equal(sim.buyPokerWeapon(1, 1), false);
    assert.equal(sim.economy.gold, 10000);
    assert.equal(hero.stats().damage, base);
    sim.economy.goldChips = 3;
    assert.equal(sim.buyPokerWeapon(1, 1), true);
    assert.equal(sim.economy.goldChips, 0);
    assert.equal(hero.stats().damage, base * 2);
});

test('only three purchased runes can be active, and swapping changes combat effects', () => {
    const { hero, sim, counts } = fixture();
    const base = hero.stats().damage;
    for (const id of ['cherry', 'bell', 'star', 'diamond']) assert.equal(sim.buySymbolRune(1, id), true);
    assert.equal(hero.equipment.runes.length, 4);
    assert.deepEqual(hero.equipment.activeRunes, ['cherry', 'bell', 'star']);
    assert.equal(hero.stats().damage, base * 1.06);
    assert.equal(traitMultiplier({ traits: ['armored'] }, hero.combatModifiers), 1);
    assert.equal(sim.toggleSymbolRune(1, 'star'), true);
    assert.equal(sim.toggleSymbolRune(1, 'diamond'), true);
    assert.deepEqual(hero.equipment.activeRunes, ['cherry', 'bell', 'diamond']);
    assert.equal(traitMultiplier({ traits: ['armored'] }, hero.combatModifiers), 1.15);
    assert.equal(traitMultiplier({ traits: ['boss'] }, hero.combatModifiers), 1);
    assert.equal(sim.toggleSymbolRune(1, 'star'), false);
    assert.equal(sim.economy.gold, 4064);
    assert.equal(equipmentPurchaseCost(hero.equipment, 'runes', SYMBOL_RUNES[1]), 5249);
    assert.deepEqual(counts(), { saves: 6, renders: 6 });
    const second = sim.deployHero(200, 200);
    assert.deepEqual(second.equipment, { weapon: 0, ownedWeapons: [0], runes: [], activeRunes: [] });
    assert.equal(second.stats().damage, base);
});

test('late-path weapon and low-health rune only strengthen matching direct hits', () => {
    const { hero, sim, hits } = fixture();
    assert.equal(sim.buyPokerWeapon(1, 4), true);
    assert.equal(sim.buySymbolRune(1, 'seven'), true);
    const enemy = { progress: 650, hp: 30, maxHP: 100 };
    sim.damage(enemy, 100, { sourceHeroId: hero.id, kind: 'projectile' });
    assert.equal(hits.at(-1).amount, 145);
    sim.damage(enemy, 100, { sourceHeroId: hero.id, kind: 'burn' });
    assert.equal(hits.at(-1).amount, 100);
    sim.damage({ progress: 100, hp: 100, maxHP: 100 }, 100, { sourceHeroId: hero.id, kind: 'projectile' });
    assert.equal(hits.at(-1).amount, 100);
    sim.damage(enemy, 100, { sourceHeroId: 999, kind: 'projectile' });
    assert.equal(hits.at(-1).amount, 100);
    assert.equal(equipmentDirectMultiplier(hero.equipment, enemy, 900), 1.45);
});

test('regeneration counter is conditional and previous saves retain purchased equipment', () => {
    const restored = { towers: [{ id: 1, equipment: { weapon: 2, runes: ['lemon', 'cherry', 'bell', 'star', 'unknown'] } }] };
    const { hero, sim } = fixture(restored);
    assert.deepEqual(hero.equipment, {
        weapon: 2, ownedWeapons: [0, 1, 2], runes: ['lemon', 'cherry', 'bell', 'star'],
        activeRunes: ['lemon', 'cherry', 'bell']
    });
    const scorch = hero.combatModifiers.find(modifier => modifier.id === 'symbol:lemon');
    assert.deepEqual(scorch.traits, ['regenerating']);
    assert.equal(scorch.onHitStatus.burning, true);
    assert.equal(traitMultiplier({ traits: ['regenerating'] }, hero.combatModifiers), 1.12);
    assert.equal(traitMultiplier({ traits: ['normal'] }, hero.combatModifiers), 1);
    assert.equal(equipmentDamageMultiplier(hero.equipment), 2.06);
    assert.equal(sim.buyPokerWeapon(1, 0), true);
    assert.equal(sim.economy.gold, 10000);
    const saved = sim.snapshot();
    assert.deepEqual(fixture(saved).hero.equipment, hero.equipment);
    assert.deepEqual(normalizeEquipment({ weapon: 999, runes: ['seven', 'seven', null] }),
        { weapon: 0, ownedWeapons: [0], runes: ['seven'], activeRunes: ['seven'] });
    assert.equal(ACTIVE_RUNE_LIMIT, 3);
});

test('shield and armor builds affect real damage resolution only for their intended enemies', () => {
    const { hero, sim } = fixture();
    const target = (traits, shield = 0) => ({ alive: true, traits, hp: 100, maxHP: 100,
        shield, definition: { abilities: traits.includes('armored')
            ? [{ id: 'armor', physicalReduction: .5 }] : [], resistances: {} } });
    sim.buyPokerWeapon(1, 2);
    const shielded = target(['shielded'], 50);
    resolveDamage(shielded, 20, { damageType: 'physical' }, hero);
    assert.equal(shielded.shield, 24); // 20 damage * 1.3 shield specialty.
    const ordinary = target(['normal'], 50);
    resolveDamage(ordinary, 20, { damageType: 'physical' }, hero);
    assert.equal(ordinary.shield, 30);
    sim.buyPokerWeapon(1, 3);
    const armored = target(['armored']);
    resolveDamage(armored, 20, { damageType: 'physical' }, hero);
    assert.equal(armored.hp, 84.375); // 25% damage and 25% armor pierce.
    const unarmored = target(['normal']);
    resolveDamage(unarmored, 20, { damageType: 'physical' }, hero);
    assert.equal(unarmored.hp, 80);
});
