import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../game/systems/Simulation.js';
import { Hero } from '../game/entities/Hero.js';
import { HYPERION } from '../game/config.js';
import { installEnemySystem } from '../enemySystem.js';
import { installSolarSkills } from '../solarSkills.js';
import { installDiceAbilities } from './diceAbilities.js';
import { installRosterAbilities } from './rosterAbilities.js';
import { ROSTER_CATALOG } from './diceDefinitions.js';
import { ROSTER_ABILITY_BALANCE } from './rosterBalance.js';
import { CASINO_ENEMIES } from '../game/enemies/casinoRoster.js';
import { ENEMY_ARCHETYPES } from '../game/enemies/archetypes.js';
import { ENEMY_ABILITIES } from '../game/enemies/abilities.js';
import { enemyWaveDefinition } from '../game/enemies/compositions.js';
import { DICE_DEBUFFS, applyDiceDebuff, consumeMisroll } from '../game/combat/diceDebuffs.js';
import { addStatus, hasStatus } from '../game/combat/statuses.js';
import { visibleStatuses, createStatusVisuals } from './statusVisuals.js';
import { enemyArtUrl } from './enemyArt.js';
import { statSync, readFileSync } from 'node:fs';
import { validBossKillKey } from './blackChips.js';

function game(names = ['Frost', 'Haste']) {
    globalThis.localStorage = { getItem: () => null };
    const sim = new Simulation();
    sim.towers = names.map((name, i) => Object.assign(new Hero(i + 1, 256 + i * 64, 256,
        ROSTER_CATALOG.find(d => d.name === name)?.definition ?? HYPERION), { slotId: i + 1, cooldown: 1e6 }));
    sim.nextId = 100;
    sim.gridTiles = sim.towers.map(h => ({ id: h.slotId, x: h.x, y: h.y, unlocked: true }));
    sim.gridTiles.push({ id: 999, x: 384, y: 256, unlocked: false });
    const scene = { sim, persist() {}, ui: { render() {} } };
    installEnemySystem(scene); installSolarSkills(scene); installDiceAbilities(scene); installRosterAbilities(scene);
    sim.phase = 'combat'; sim.waves.update = () => {}; sim.waves.complete = () => false;
    const generated = sim.spawnGenerated.bind(sim);
    sim.spawnGenerated = (...args) => { const e = generated(...args); if (e) e.baseSpeed = 0; return e; };
    return sim;
}
function spawn(sim, type) {
    const e = sim.spawnEnemy(type, sim.enemies.length);
    Object.assign(e, { x: 280, y: 256, baseSpeed: 0, maxHP: 1e7, hp: 1e7 });
    // Use a path progress near the dice so update() keeps the cast in range.
    const nearest = sim.path.segments.reduce((best, s) => Math.hypot(s.a.x - 280, s.a.y - 256) < best.d ? { d: Math.hypot(s.a.x - 280, s.a.y - 256), p: s.start } : best, { d: Infinity, p: 0 });
    e.progress = nearest.p;
    Object.assign(e, sim.path.at(e.progress));
    // Keep the fixture independent of map geometry.
    sim.towers.forEach((h, i) => { h.x = e.x + 36 + i * 64; h.y = e.y + 25; });
    sim.gridTiles.forEach((t, i) => { if (sim.towers[i]) Object.assign(t, { x: sim.towers[i].x, y: sim.towers[i].y }); });
    return e;
}
function advance(sim, seconds) { for (let t = 0; t < seconds - 1e-8; t += .05) sim.step(.05); }

test('36 new enemies have registered abilities, unique cartoon art, and gradual first appearances', () => {
    assert.equal(CASINO_ENEMIES.length, 36);
    assert.equal(new Set(CASINO_ENEMIES.map(e => e.id)).size, 36);
    assert.equal(new Set(CASINO_ENEMIES.map(enemyArtUrl)).size, 36);
    const seen = new Set();
    for (let wave = 1; wave <= 150; wave++) {
        const definition = enemyWaveDefinition(wave);
        for (const id of definition.roster) { assert.ok(ENEMY_ARCHETYPES[id].unlockWave <= wave); seen.add(id); }
    }
    assert.equal(seen.size, 36);
    for (const e of CASINO_ENEMIES) {
        const art = new URL(enemyArtUrl(e));
        assert.ok(statSync(art).size > 1000, 'Each enemy has its own packaged illustration');
        assert.equal(readFileSync(art).toString('ascii', 8, 12), 'WEBP');
        assert.ok(enemyWaveDefinition(e.unlockWave).roster.includes(e.id), `${e.name} appears when introduced`);
        assert.ok(e.abilities.every(a => ENEMY_ABILITIES[a.id]));
        if (e.boss) assert.ok(validBossKillKey(`${e.unlockWave}:${e.id}`));
    }
});

test('Nullify and Silence suspend chosen upgrade support and restore it after expiry', () => {
    const sim = game(['Frost', 'Coupon', 'Cashback']), e = spawn(sim, 'chipling'), [hero, coupon, cashback] = sim.towers;
    coupon.supportTargetId = hero.id; cashback.supportTargetId = hero.id;
    sim.economy.gold = 1e8;
    let cost = hero.upgradeCost, before = sim.economy.gold;
    assert.equal(sim.upgrade(hero.id), true);
    assert.equal(before - sim.economy.gold, cost - Math.floor(cost * .12) - Math.floor(cost * .08));
    applyDiceDebuff(sim, e, coupon, 'nullify'); applyDiceDebuff(sim, e, cashback, 'silence');
    cost = hero.upgradeCost; before = sim.economy.gold;
    assert.equal(sim.upgrade(hero.id), true); assert.equal(before - sim.economy.gold, cost);
    advance(sim, 3.1);
    cost = hero.upgradeCost; before = sim.economy.gold;
    assert.equal(sim.upgrade(hero.id), true);
    assert.equal(before - sim.economy.gold, cost - Math.floor(cost * .12) - Math.floor(cost * .08));
});

test('status graphics animate, respect reduced motion, and remove expired badges', () => {
    const sim = game(), source = spawn(sim, 'chipling');
    applyDiceDebuff(sim, source, sim.towers[0], 'stun');
    let calls = [], destroyed = 0;
    const g = new Proxy({}, { get: (_, method) => (...args) => { calls.push([method, ...args]); return g; } });
    const text = { setOrigin() { return this; }, setDepth() { return this; }, setText() { return this; }, setPosition() { return this; }, setColor() { return this; }, destroy() { destroyed++; } };
    const scene = { sim, reducedMotion: false, add: { graphics: () => g, text: () => text } };
    const visuals = createStatusVisuals(scene);
    visuals.update(0); const initial = JSON.stringify(calls); calls = [];
    visuals.update(500); assert.notEqual(JSON.stringify(calls), initial);
    scene.reducedMotion = true; calls = []; visuals.update(0); const still = JSON.stringify(calls);
    calls = []; visuals.update(500); assert.equal(JSON.stringify(calls), still);
    sim.towers[0].statuses.clear(); visuals.update(550); assert.equal(destroyed, 1);
    visuals.destroy();
});

test('all ten shared debuffs apply, show a status cue, and expire or consume three rolls', () => {
    for (const id of Object.keys(DICE_DEBUFFS)) {
        const sim = game(), e = spawn(sim, 'chipling'), hero = sim.towers[0];
        assert.equal(applyDiceDebuff(sim, e, hero, id), true, id);
        assert.ok(visibleStatuses(hero).some(s => s.id === id), id);
        if (id === 'misroll') {
            assert.equal(consumeMisroll(hero, 6), 5); assert.equal(consumeMisroll(hero, 1), 1);
            assert.equal(consumeMisroll(hero, 4), 3); assert.equal(consumeMisroll(hero, 6), 6);
            assert.equal(hasStatus(hero, 'misroll'), false);
        } else { advance(sim, DICE_DEBUFFS[id].duration + .1); assert.equal([...hero.statuses.values()].some(s => s.debuff === id), false, id); }
    }
});

test('Weaken, Slow, Obscure and Jam change real combat stats and attacks without stacking permanently', () => {
    const sim = game(['Frost']), e = spawn(sim, 'chipling'), h = sim.towers[0], before = h.stats();
    for (const id of ['weaken', 'slow', 'obscure']) applyDiceDebuff(sim, e, h, id);
    assert.equal(h.stats().damage, before.damage * .75);
    assert.equal(h.stats().attacksPerSecond, before.attacksPerSecond * .7);
    assert.equal(h.stats().range, before.range * .75);
    h.cooldown = .2; applyDiceDebuff(sim, e, h, 'jam'); assert.equal(h.cooldown, 1.7);
    advance(sim, 5.1); assert.deepEqual(h.stats(), before);
});

test('Silence keeps basic attacks but suppresses Frost effects, and Nullify removes support buffs', () => {
    const sim = game(), e = spawn(sim, 'chipling'), [frost, haste] = sim.towers;
    haste.supportTargetId = frost.id;
    advance(sim, .1); assert.ok(frost.stats().attacksPerSecond > frost.definition.attacksPerSecond);
    applyDiceDebuff(sim, e, haste, 'nullify'); advance(sim, .1);
    assert.equal(frost.stats().attacksPerSecond, frost.definition.attacksPerSecond);
    applyDiceDebuff(sim, e, frost, 'silence'); frost.cooldown = 0;
    sim.step(.05); assert.ok(sim.projectiles.length);
    const shot = sim.projectiles.find(p => p.sourceHeroId === frost.id); assert.ok(shot);
    const hp = e.hp; sim.impact(shot); assert.ok(e.hp < hp);
    assert.equal(hasStatus(e, 'moveSpeedMultiplier'), false);
});

test('Corrupt halves incoming bonuses and Warden protects dice from disruption', () => {
    const sim = game(['Frost', 'Amplifier', 'Warden']), e = spawn(sim, 'chipling'), [frost, amp, warden] = sim.towers;
    amp.supportTargetId = frost.id;
    warden.x = 2000; advance(sim, .1);
    const base = frost.definition.damage;
    const boost = ROSTER_ABILITY_BALANCE.amplifier;
    assert.ok(Math.abs(frost.stats().damage - base * boost) < 1e-8);
    applyDiceDebuff(sim, e, frost, 'corrupt'); assert.ok(Math.abs(frost.stats().damage - base * (1 + (boost - 1) / 2)) < 1e-8);
    warden.supportTargetId = frost.id; advance(sim, .1);
    assert.equal(applyDiceDebuff(sim, e, frost, 'stun'), false);
    assert.equal(hasStatus(frost, 'buffEffectiveness'), false);
});

test('Shuffle is temporary, never uses locked slots, and snapshots retain original positions', () => {
    const sim = game(), e = spawn(sim, 'shuffleKnight');
    const originals = sim.towers.map(({ id, x, y, slotId }) => ({ id, x, y, slotId }));
    e.abilityState.shuffle.clock = 0; advance(sim, 1.2);
    assert.equal(sim.towers[0].slotId, originals[1].slotId);
    assert.equal(sim.towers[1].slotId, originals[0].slotId);
    assert.ok(sim.towers.every(h => h.slotId !== 999));
    assert.deepEqual(sim.snapshot().towers.map(({ id, x, y, slotId }) => ({ id, x, y, slotId })), originals);
    assert.equal(sim.move(sim.towers[0].id, 384, 256), false);
    advance(sim, 4.1);
    assert.deepEqual(sim.towers.map(({ id, x, y, slotId }) => ({ id, x, y, slotId })), originals);
    e.abilityState.shuffle.clock = 0; advance(sim, 1.2); sim.resetBattle();
    assert.deepEqual(sim.towers.map(({ id, x, y, slotId }) => ({ id, x, y, slotId })), originals);
});

test('flying enemies ignore ground damage and puddles while direct attacks still land', () => {
    const sim = game(['Glue']), e = spawn(sim, 'wingedJoker'), h = sim.towers[0];
    const hp = e.hp;
    assert.equal(sim.damage(e, 100, { kind: 'mine', groundEffect: true }).hit, false);
    assert.equal(e.hp, hp);
    sim.impact({ sourceHeroId: h.id, target: e, stats: h.stats(), burst: false });
    assert.ok(e.hp < hp); assert.equal(hasStatus(e, 'moveSpeedMultiplier'), false);
});

test('decoys absorb three hits, expire, and cannot generate chips', () => {
    const sim = game(), e = spawn(sim, 'mirrorPhantom');
    e.abilityState.decoy.clock = 0; advance(sim, .8);
    const decoy = sim.enemies.find(v => v.illusion); assert.ok(decoy);
    const chips = sim.economy.gold;
    for (let i = 0; i < 3; i++) sim.damage(decoy, 100, { kind: 'projectile' });
    assert.equal(decoy.alive, false); assert.equal(sim.economy.gold, chips);
    e.abilityState.decoy.clock = 0; advance(sim, .8); advance(sim, 6.1);
    assert.equal(sim.enemies.some(v => v.alive && v.illusion), false);
});

test('bosses telegraph phases, summon distinct soldiers, and change rules at HP thresholds', () => {
    const sim = game(), queen = spawn(sim, 'queenSpades');
    queen.abilityState.royalHand.clock = 0; advance(sim, .8);
    const soldiers = sim.enemies.filter(e => e.summonerId === queen.id);
    assert.equal(new Set(soldiers.map(e => e.type)).size, 4);
    assert.ok(soldiers.every(e => e.reward === 0 && !e.abilitiesDisabled));
    assert.ok(hasStatus(queen, 'damageReduction'));
    const titan = spawn(sim, 'rouletteTitan');
    for (let phase = 1; phase <= 4; phase++) {
        titan.abilityState.fateWheel.clock = 0; advance(sim, 1.4); assert.equal(titan.phase, phase);
        assert.ok(titan.lastAbility.startsWith('WHEEL:'), 'Current phase replaces the cast warning');
    }
    assert.ok(sim.events.some(e => e.type === 'enemyTelegraph' && e.name.startsWith('NEXT:')));
    const king = spawn(sim, 'houseKing');
    king.hp = king.maxHP * .6; advance(sim, .1); assert.equal(king.phase, 2);
    king.hp = king.maxHP * .2; advance(sim, .1); assert.equal(king.phase, 3);
});
