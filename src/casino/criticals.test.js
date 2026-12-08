import test from 'node:test';
import assert from 'node:assert/strict';
import { Hero } from '../game/entities/Hero.js';
import { HYPERION } from '../game/config.js';
import { Simulation } from '../game/systems/Simulation.js';
import { installEnemySystem } from '../enemySystem.js';
import { installCasinoEquipment, equipmentCritChance, normalizeEquipment, gearTierFactor } from './equipment.js';
import { CRITICAL_RULES, installCasinoCriticals } from './criticals.js';

function fixture(id = 'hyperion') {
    const hero = new Hero(1, 250, 250, { ...HYPERION, id });
    const sim = new Simulation(); sim.towers = [hero];
    const scene = { sim, ui: { render() {} }, persist() {} };
    installEnemySystem(scene); installCasinoEquipment(scene); installCasinoCriticals(scene);
    const enemy = sim.spawnEnemy('chipling', 0);
    Object.assign(enemy, { x: 280, y: 250, hp: 1e8, maxHP: 1e8, shield: 0 });
    const shot = (options = {}) => ({ sourceHeroId: hero.id, target: enemy,
        stats: { ...hero.stats(), damage: 100 }, damageType: 'fire', burst: false, ...options });
    return { scene, sim, hero, enemy, shot };
}

test('normal attacks have exactly 5% base chance and emit doubled yellow-crit events', () => {
    const { sim, hero, shot } = fixture();
    assert.equal(hero.stats().critChance, .05);
    for (let i = 0; i < 100; i++) { sim.rollCritical = () => i / 100; sim.impact(shot()); }
    const hits = sim.events.filter(event => event.type === 'hit');
    assert.equal(hits.length, 100);
    assert.equal(hits.filter(hit => hit.critical).length, 5);
    assert.ok(hits.filter(hit => hit.critical).every(hit => hit.amount === 200));
    assert.ok(hits.filter(hit => !hit.critical).every(hit => hit.amount === 100));
});

test('equipped crit gear adds chance, scales with merges, and persists through loadouts', () => {
    const { hero, sim, shot } = fixture();
    hero.equipment = normalizeEquipment({ weapon: 9, runes: ['star', 'seven'], activeRunes: ['star', 'seven'] });
    const expected = .05 + .08 + .03 + .05;
    assert.ok(Math.abs(hero.stats().critChance - expected) < 1e-12);
    sim.rollCritical = () => .20;
    sim.impact(shot()); assert.equal(sim.events.filter(e => e.type === 'hit').at(-1).critical, true);
    hero.equipment.activeRunes = [];
    assert.equal(hero.stats().critChance, .13);
    sim.impact(shot()); assert.equal(sim.events.filter(e => e.type === 'hit').at(-1).critical, false);
    hero.equipment = normalizeEquipment({ weapon: 9, weaponTier: 2, runes: ['seven'], activeRunes: ['seven'], runeTiers: { seven: 2 } });
    assert.ok(Math.abs(hero.stats().critChance - (.05 + (.08 + .05) * gearTierFactor(2))) < 1e-12);
    const saved = sim.snapshot().towers[0].equipment;
    assert.equal(equipmentCritChance(saved), hero.stats().critChance);
    assert.equal(equipmentCritChance({ weapon: 9, weaponTier: 6,
        runes: ['star', 'seven'], activeRunes: ['star', 'seven'], runeTiers: { star: 6, seven: 6 } }), CRITICAL_RULES.maxChance);
    hero.equipment = normalizeEquipment({ weapon: 0, runes: ['seven'], activeRunes: [] });
    assert.equal(hero.stats().critChance, .05, 'owned but unequipped items grant no chance');
});

test('crits respect shields and armor and never apply a second time to status ticks', () => {
    const { sim, enemy, shot } = fixture();
    sim.rollCritical = () => 0;
    enemy.shield = 150;
    const before = enemy.hp;
    sim.impact(shot());
    assert.equal(enemy.shield, 0); assert.equal(enemy.hp, before - 50);
    assert.equal(sim.events.filter(e => e.type === 'hit').at(-1).critical, true);
    for (const kind of ['burn', 'poison', 'trail']) {
        sim.damage(enemy, 100, { sourceHeroId: 1, damageType: 'fire', kind });
        assert.equal(sim.events.filter(e => e.type === 'hit').at(-1).amount, 100);
        assert.equal(sim.events.filter(e => e.type === 'hit').at(-1).critical, false);
    }
    const armored = sim.spawnEnemy('ironChip', 1), hp = armored.hp;
    sim.impact(shot({ target: armored, damageType: 'physical' }));
    assert.equal(armored.hp, hp);
});

test('guaranteed crit attacks keep their original multipliers and installation is idempotent', () => {
    for (const id of ['luck', 'roulette']) {
        const { scene, sim, shot } = fixture(id);
        installCasinoCriticals(scene);
        sim.rollCritical = () => { throw new Error('Guaranteed crits must not roll again'); };
        const projectile = shot({ burst: id === 'luck', rouletteFace: id === 'roulette' ? 0 : undefined });
        sim.impact(projectile);
        assert.equal(projectile.stats.damage, 100);
        assert.equal(sim.events.filter(e => e.type === 'hit').at(-1).critical, true);
    }
    const { scene, sim, shot } = fixture(); installCasinoCriticals(scene);
    sim.rollCritical = () => 0;
    const projectile = shot(); sim.impact(projectile);
    assert.equal(projectile.stats.damage, 200);
});
