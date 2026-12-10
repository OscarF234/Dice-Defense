import test from 'node:test';
import assert from 'node:assert/strict';
import { Hero } from '../game/entities/Hero.js';
import { HYPERION } from '../game/config.js';
import { Economy } from '../game/systems/Economy.js';
import { traitMultiplier } from '../game/enemies/traits.js';
import { resolveDamage } from '../game/combat/damage.js';
import { POKER_ATTACK_PATTERNS, POKER_WEAPONS, installCasinoEquipment,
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

test('poker hands are the sole attack pattern gear and paid gear doubles die power', () => {
    assert.equal(POKER_ATTACK_PATTERNS['high-card'], undefined);
    assert.equal(POKER_ATTACK_PATTERNS.pair, 'fragmentation');
    assert.equal(POKER_ATTACK_PATTERNS.straight, 'wave');
    assert.equal(POKER_ATTACK_PATTERNS.flush, 'surge');
    assert.ok(POKER_WEAPONS.slice(1).every(item => item.cost === 3 && item.baseDamage === 1));
    assert.equal(new Set(POKER_WEAPONS.slice(1).map(item => item.description)).size, POKER_WEAPONS.length - 1);
    const { hero, sim } = fixture(), base = hero.stats().damage;
    assert.equal(sim.buyPokerWeapon(1, 5), true);
    assert.equal(sim.economy.gold, 10000);
    assert.equal(sim.economy.goldChips, 7);
    assert.equal(hero.stats().damage, base * 2);
    assert.equal(traitMultiplier({ traits: ['flying'] }, hero.combatModifiers), 1.25);
    assert.equal(traitMultiplier({ traits: ['normal'] }, hero.combatModifiers), 1);
    assert.equal(sim.buyPokerWeapon(1, 1), true);
    assert.equal(traitMultiplier({ traits: ['fast'] }, hero.combatModifiers, 'attackSpeedBonus'), 1.2);
    assert.equal(traitMultiplier({ traits: ['flying'] }, hero.combatModifiers), 1);
    assert.equal(sim.economy.goldChips, 3);
    assert.equal(equipmentPurchaseCost(hero.equipment, 'weapons', POKER_WEAPONS[2]), 5);
    assert.deepEqual(hero.equipment.ownedWeapons, [0, 5, 1]);
    assert.equal(sim.buyPokerWeapon(1, 5), true, 'switching to owned poker gear costs nothing');
    assert.equal(sim.buyPokerWeapon(1, 5), false, 'equipping the active hand again is a no-op');
});

test('regular chips cannot replace gold chips for poker gear purchases', () => {
    const { hero, sim } = fixture(), base = hero.stats().damage;
    sim.economy.goldChips = 2;
    assert.equal(sim.buyPokerWeapon(1, 1), false);
    assert.equal(sim.economy.gold, 10000);
    assert.equal(hero.stats().damage, base);
    sim.economy.goldChips = 3;
    assert.equal(sim.buyPokerWeapon(1, 1), true);
    assert.equal(sim.economy.goldChips, 0);
    assert.equal(hero.stats().damage, base * 2);
});

test('late-path poker bonus strengthens only matching direct hits', () => {
    const { hero, sim, hits } = fixture();
    assert.equal(sim.buyPokerWeapon(1, 4), true);
    const enemy = { progress: 650, hp: 30, maxHP: 100 };
    sim.damage(enemy, 100, { sourceHeroId: hero.id, kind: 'projectile' });
    assert.equal(hits.at(-1).amount, 125);
    sim.damage(enemy, 100, { sourceHeroId: hero.id, kind: 'burn' });
    assert.equal(hits.at(-1).amount, 100);
    sim.damage({ progress: 100, hp: 100, maxHP: 100 }, 100, { sourceHeroId: hero.id, kind: 'projectile' });
    assert.equal(hits.at(-1).amount, 100);
    sim.damage(enemy, 100, { sourceHeroId: 999, kind: 'projectile' });
    assert.equal(hits.at(-1).amount, 100);
    assert.equal(equipmentDirectMultiplier(hero.equipment, enemy, 900), 1.25);
});

test('older saves preserve purchased hands and discard retired rune bonuses', () => {
    const restored = { towers: [{ id: 1, equipment: { weapon: 2, runes: ['lemon', 'cherry'], activeRunes: ['lemon'] } }] };
    const { hero, sim } = fixture(restored);
    assert.deepEqual(hero.equipment, { weapon: 2, ownedWeapons: [0, 1, 2] });
    assert.equal(hero.combatModifiers.some(modifier => modifier.id?.startsWith('symbol:')), false);
    assert.equal(equipmentDamageMultiplier(hero.equipment), 2);
    assert.equal(sim.buyPokerWeapon(1, 0), true);
    const saved = sim.snapshot();
    assert.deepEqual(fixture(saved).hero.equipment, hero.equipment);
    assert.deepEqual(normalizeEquipment({ weapon: 999, runes: ['seven', 'seven', null] }),
        { weapon: 0, ownedWeapons: [0] });
    assert.deepEqual(sim.deployHero(200, 200).equipment, { weapon: 0, ownedWeapons: [0] });
});

test('poker gear effects respect shields and armor', () => {
    const { hero, sim } = fixture();
    const target = (traits, shield = 0) => ({ alive: true, traits, hp: 100, maxHP: 100,
        shield, definition: { abilities: traits.includes('armored')
            ? [{ id: 'armor', physicalReduction: .5 }] : [], resistances: {} } });
    sim.buyPokerWeapon(1, 2);
    const shielded = target(['shielded'], 50);
    resolveDamage(shielded, 20, { damageType: 'physical' }, hero);
    assert.equal(shielded.shield, 24);
    const ordinary = target(['normal'], 50);
    resolveDamage(ordinary, 20, { damageType: 'physical' }, hero);
    assert.equal(ordinary.shield, 30);
    sim.buyPokerWeapon(1, 3);
    const armored = target(['armored']);
    resolveDamage(armored, 20, { damageType: 'physical' }, hero);
    assert.equal(armored.hp, 84.375);
    const unarmored = target(['normal']);
    resolveDamage(unarmored, 20, { damageType: 'physical' }, hero);
    assert.equal(unarmored.hp, 80);
});
