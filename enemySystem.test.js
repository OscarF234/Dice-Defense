import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from './src/game/systems/Simulation.js';
import { GAME, MAP } from './src/game/config.js';
import { Projectile } from './src/game/entities/Projectile.js';
import { loadSave } from './src/game/systems/Save.js';
import { installEnemySystem } from './src/enemySystem.js';
import { installSolarSkills } from './src/solarSkills.js';
import { ENEMY_ARCHETYPES, ENEMY_RULES } from './src/game/enemies/archetypes.js';
import { enemyWaveDefinition, EnemyWaveManager } from './src/game/enemies/compositions.js';
import { ENEMY_SCALING, waveScaling } from './src/game/enemies/scaling.js';
import { tickEnemyAbilities } from './src/game/enemies/abilities.js';
import { addStatus, tickStatuses, strongestStatus, hasStatus } from './src/game/combat/statuses.js';
import { selectTarget } from './src/game/combat/targeting.js';

function setup(wave = 1, solar = false) {
    globalThis.localStorage = { getItem: () => null };
    const sim = new Simulation(); installEnemySystem({ sim });
    const scene = { sim, persist() {} };
    if (solar) installSolarSkills(scene);
    sim.economy.gold = 1e8;
    const hero = sim.place(340, 290);
    sim.wave = wave; sim.phase = 'combat';
    sim.waves.update = () => {}; sim.waves.complete = () => false;
    hero.cooldown = 1e6;
    return { sim, hero, scene };
}
function atHero(sim, hero) {
    return sim.path.segments.reduce((best, s) => Math.hypot(s.a.x - hero.x, s.a.y - hero.y) < best.distance
        ? { progress: s.start, distance: Math.hypot(s.a.x - hero.x, s.a.y - hero.y) } : best, { progress: 0, distance: Infinity }).progress;
}
function spawn(sim, type, hero = sim.towers[0]) {
    const e = sim.spawnEnemy(type, sim.enemies.length, waveScaling(sim.wave), { progress: atHero(sim, hero) });
    e.baseSpeed = 0; return e;
}
function advance(sim, seconds) { for (let t = 0; t < seconds - 1e-8; t += .05) { sim.step(.05); sim.events.length = 0; } }
const close = (a, b) => assert.ok(Math.abs(a - b) <= Math.max(1e-8, Math.abs(b) * 1e-10), `${a} != ${b}`);

test('the first live-system escape fails immediately and enters automatic Farm', () => {
    const { sim, hero } = setup(6);
    sim.progression.highestCleared = 5;
    const escaped = spawn(sim, 'slime');
    escaped.progress = sim.path.length;
    spawn(sim, 'slime');
    addStatus(hero, 'weakening', { remaining: 5, attackSpeedMultiplier: .5 });
    const gold = sim.economy.gold;
    sim.step(.05);
    assert.equal(sim.progression.highestCleared, 5);
    assert.equal(sim.progression.nextPush, 6);
    assert.equal(sim.progression.mode, 'farm');
    assert.equal(sim.phase, 'intermission');
    assert.equal(sim.message, 'Wave failed.');
    assert.equal(sim.economy.gold, gold);
    assert.equal(sim.enemies.length, 0);
    assert.equal(hero.statuses.size, 0);
    assert.equal(sim.events.filter(event => event.type === 'defeat').length, 1);
    assert.equal(sim.events.some(event => event.type === 'clear'), false);
});

test('all active and legacy archetypes spawn, scale with waves and follow the path', () => {
    assert.equal(Object.keys(ENEMY_ARCHETYPES).length, 60);
    const { sim } = setup();
    for (const d of Object.values(ENEMY_ARCHETYPES)) {
        const low = sim.spawnEnemy(d.id, 0, waveScaling(1)), high = sim.spawnEnemy(d.id, 1, waveScaling(400));
        close(high.maxHP / low.maxHP, waveScaling(400).hp);
        close(low.maxHP, ENEMY_SCALING.baseHP * d.hpMultiplier * (d.boss ? ENEMY_RULES.bossMultiplier : 1));
        assert.ok(high.reward > low.reward); assert.deepEqual(high.traits, d.traits);
        low.update(.5, sim.path); assert.ok(low.progress > 0); assert.ok(sim.path.distanceTo(low.x, low.y) < 1e-6);
        low.progress = sim.path.length - 1; low.update(1, sim.path);
        assert.deepEqual({ x: low.x, y: low.y }, MAP.sanctuary);
        assert.ok(Number.isFinite(sim.spawnEnemy(d.id, 2, waveScaling(100000)).maxHP));
    }
    const hp = Object.values(ENEMY_ARCHETYPES).filter(d => !d.boss).map(d => d.hpMultiplier);
    assert.ok(Math.max(...hp) / Math.min(...hp) < 2.5);
});

test('trait bonuses deduplicate, add across different IDs, and do not grant classified abilities', () => {
    const { sim, hero } = setup(); const e = spawn(sim, 'stoneGolem'); e.hp = e.maxHP = 1000; e.traits.push('regenerating');
    hero.combatModifiers = [{ id: 'one', traits: ['armored', 'regenerating'], damageBonus: .5 }, { id: 'one', traits: ['armored'], damageBonus: .5 }];
    const blocked = sim.damage(e, 100, { sourceHeroId: hero.id, damageType: 'physical' });
    assert.equal(blocked.blocked, 'armor');
    close(blocked.applied, 0);
    // Check specialty deduplication with damage that passes the current armor
    // rule; unpierced physical shots are blocked before reaching HP.
    close(sim.damage(e, 100, { sourceHeroId: hero.id, damageType: 'fire' }).applied, 150);
    assert.equal(e.abilityState.regeneration, undefined);
    hero.combatModifiers.push({ id: 'two', traits: ['armored'], damageBonus: .25 });
    close(sim.damage(e, 100, { sourceHeroId: hero.id, damageType: 'magical' }).applied, 175);
});

test('damage orders trait bonuses, piercing, defenses, shields and HP correctly', () => {
    const { sim, hero } = setup(); const e = spawn(sim, 'stoneGolem'); e.hp = e.maxHP = 1000; e.shield = 50;
    addStatus(e, 'phase', { remaining: 2, damageReduction: .5 });
    hero.combatModifiers = [{ id: 'armor', traits: ['armored'], damageBonus: .5 }];
    const hit = sim.damage(e, 100, { sourceHeroId: hero.id, damageType: 'physical', armorPiercing: .5 });
    close(hit.absorbed, 50); close(hit.applied, 100 * 1.5 * .81 * .5 - 50);
    assert.equal(sim.damage(e, NaN).hit, false);
});

test('shield scales, absorbs area damage and regrows after a delay', () => {
    const { sim } = setup(100); const e = spawn(sim, 'shieldGuardian'); const hp = e.hp;
    close(e.shieldMax, e.maxHP * .38); sim.damage(e, e.shieldMax / 2, { kind: 'area' }); assert.equal(e.hp, hp);
    const shield = e.shield; advance(sim, 3); close(e.shield, shield); advance(sim, 4); assert.ok(e.shield > shield);
    sim.damage(e, e.shield + e.maxHP * .1); close(e.hp, hp * .9);
});

test('Satyr sprint expires; Minotaur charge requires damage and respects cooldown', () => {
    const { sim } = setup(); const satyr = spawn(sim, 'satyr'); satyr.baseSpeed = 50;
    advance(sim, 2.1); assert.ok(satyr.speed > 50); advance(sim, 1.8); close(satyr.speed, 50);
    const e = spawn(sim, 'minotaur'); sim.damage(e, e.maxHP * .2); assert.ok(e.abilityState.charge.active > 0);
    const clock = e.abilityState.charge.clock; sim.damage(e, e.maxHP * .2); assert.equal(e.abilityState.charge.clock, clock);
});

test('regeneration scales with max HP and burning suppresses it at every wave', () => {
    for (const wave of [1, 100, 400]) {
        const { sim } = setup(wave); const e = spawn(sim, 'troll'); e.hp *= .5;
        advance(sim, 1); close(e.hp / e.maxHP, .518);
        addStatus(e, 'burn', { burning: true, remaining: 2 }); const hp = e.hp; advance(sim, 1); close((e.hp - hp) / e.maxHP, .0018);
    }
});

test('Harpy evades one projectile on cooldown, prevents Sunscorch on miss, and takes area damage', () => {
    const { sim, hero, scene } = setup(10, true); const e = spawn(sim, 'harpy');
    for (const id of ['sunscorch', 'awakening', 'blazingShots']) scene.solarSkills.buy(hero, id);
    advance(sim, 2.1); const before = e.hp;
    const shot = () => Object.assign(new Projectile(sim.nextId++, hero, e, hero.stats(), false), { sourceHeroId: hero.id });
    sim.impact(shot()); close(e.hp, before); assert.equal(e.solarBurns?.size ?? 0, 0);
    sim.impact(shot()); assert.ok(e.hp < before); assert.ok(e.solarBurns.has(hero.id));
    const hp = e.hp; sim.damage(e, 1, { kind: 'area' }); close(e.hp, hp - 1);
});

test('Priest heals nearby living allies and never itself or dead enemies', () => {
    const { sim } = setup(); const priest = spawn(sim, 'darkPriest'), ally = spawn(sim, 'slime'), dead = spawn(sim, 'slime');
    priest.hp *= .5; ally.hp *= .5; dead.hp = 0; dead.alive = false; const hp = priest.hp;
    advance(sim, 2.1); close(priest.hp, hp); close(ally.hp, ally.maxHP * .59); assert.equal(dead.hp, 0);
});

test('Phantom phase reduces damage without immunity and expires', () => {
    const { sim } = setup(20); const e = spawn(sim, 'phantom');
    advance(sim, 2.1); close(sim.damage(e, 10).applied, 4.5); advance(sim, 2.5); close(sim.damage(e, 10).applied, 10);
});

test('Spirit aura follows distance without accumulation and disappears immediately on death', () => {
    const { sim, hero } = setup(100); const e = spawn(sim, 'cursedSpirit'); const speed = hero.stats().attacksPerSecond;
    advance(sim, 1); close(hero.stats().attacksPerSecond, speed * .78); advance(sim, 1); close(hero.stats().attacksPerSecond, speed * .78);
    e.progress = 0; Object.assign(e, sim.path.at(0)); advance(sim, .2); close(hero.stats().attacksPerSecond, speed);
    e.progress = atHero(sim, hero); Object.assign(e, sim.path.at(e.progress)); advance(sim, .1);
    sim.damage(e, e.maxHP * 2); close(hero.stats().attacksPerSecond, speed);
});

test('Mimic splits only once; children inherit scaled HP and cannot award gold', () => {
    const { sim } = setup(100); const parent = spawn(sim, 'mimic'); const gold = sim.economy.gold;
    sim.damage(parent, parent.maxHP * 2); const children = sim.enemies.filter(e => e.generated); assert.equal(children.length, 2);
    for (const e of children) { close(e.maxHP, parent.maxHP * .32); assert.ok(Math.abs(e.progress - parent.progress) <= 8); sim.damage(e, e.maxHP * 2); }
    assert.equal(sim.enemies.filter(e => e.generated).length, 2); assert.equal(sim.economy.gold, gold + parent.reward);
});

test('Aegis formation applies only strongest protection and cleans up on source death', () => {
    const { sim } = setup(100); const a = spawn(sim, 'aegisBearer'), b = spawn(sim, 'aegisBearer'), e = spawn(sim, 'slime');
    advance(sim, .5); close(sim.damage(e, 10).applied, 7.8);
    sim.damage(a, a.maxHP * 3); close(sim.damage(e, 10).applied, 7.8);
    sim.damage(b, b.maxHP * 3); close(sim.damage(e, 10).applied, 10);
});

test('Shapeshifter adapts to dominant damage type with a cap and keeps other types viable', () => {
    const { sim } = setup(100); const e = spawn(sim, 'shapeshifter');
    for (let i = 0; i < 60; i++) sim.damage(e, 1, { damageType: 'magical' });
    assert.equal(e.abilityState.adaptive.type, 'magical'); assert.equal(e.abilityState.adaptive.resistance, .5);
    close(sim.damage(e, 10, { damageType: 'magical' }).applied, 5); close(sim.damage(e, 10, { damageType: 'physical' }).applied, 10);
});

test('Chrono Wraith affects both factions periodically and effects expire outside range', () => {
    const { sim, hero } = setup(100); const wraith = spawn(sim, 'chronoWraith'), ally = spawn(sim, 'slime'); const speed = hero.stats().attacksPerSecond;
    advance(sim, 2.1); close(hero.stats().attacksPerSecond, speed * .75); close(strongestStatus(ally, 'speedMultiplier', 1, 'max'), 1.28);
    wraith.progress = 0; Object.assign(wraith, sim.path.at(0)); advance(sim, .2);
    close(hero.stats().attacksPerSecond, speed); close(strongestStatus(ally, 'speedMultiplier', 1, 'max'), 1);
});

test('Necromancer minions are capped, cannot recursively summon and award zero gold', () => {
    const { sim } = setup(400); spawn(sim, 'necromancer'); const gold = sim.economy.gold;
    const generated = sim.spawnGenerated.bind(sim);
    sim.spawnGenerated = (...args) => { const enemy = generated(...args); if (enemy) enemy.baseSpeed = 0; return enemy; };
    advance(sim, 45); const minions = sim.enemies.filter(e => e.generated); assert.equal(minions.length, 4);
    for (const e of minions) { assert.ok(e.abilitiesDisabled); sim.damage(e, e.maxHP * 2); }
    assert.equal(sim.economy.gold, gold); advance(sim, 9); assert.ok(sim.enemies.filter(e => e.generated).length <= 4);
});

test('Hydra crosses multiple thresholds once, summons scaled serpents and regenerates', () => {
    const { sim } = setup(100); const e = spawn(sim, 'hydra'); sim.damage(e, e.maxHP * .65);
    assert.equal(sim.enemies.filter(e => e.generated).length, 6);
    assert.ok(sim.enemies.filter(e => e.generated).every(e => e.serpent && e.reward === 0));
    tickEnemyAbilities(sim, e, .05); assert.equal(sim.enemies.filter(e => e.generated).length, 6);
    const hp = e.hp; advance(sim, 1); assert.ok(e.hp > hp);
});

test('Cyclops telegraphs a temporary slow and its effect expires', () => {
    const { sim, hero } = setup(100); spawn(sim, 'cyclops'); const speed = hero.stats().attacksPerSecond;
    advance(sim, 3.1); assert.ok(hasStatus(hero, 'telegraph')); advance(sim, 1); close(hero.stats().attacksPerSecond, speed * .4);
    advance(sim, 2.5); close(hero.stats().attacksPerSecond, speed);
});

test('Medusa stun and curse expire, and control immunity prevents repeated petrification', () => {
    const { sim, hero } = setup(100); const e = spawn(sim, 'medusa'); const damage = hero.stats().damage;
    advance(sim, 2.1); close(hero.stats().damage, damage * .82); advance(sim, 2); assert.ok(hasStatus(hero, 'telegraph'));
    advance(sim, 1); assert.ok(hasStatus(hero, 'stunned')); assert.ok(hero.controlImmunity > 0);
    const attacks = hero.attacks; hero.cooldown = 0; advance(sim, .5); assert.equal(hero.attacks, attacks);
    advance(sim, 1.5); assert.equal(hasStatus(hero, 'stunned'), false); close(hero.stats().damage, damage);
    e.abilityState.petrify.clock = 0; advance(sim, .05); assert.equal(e.abilityState.petrify.pending, null);
});

test('Cerberus transitions immediately and correctly skips phases on large hits', () => {
    const { sim } = setup(100); const e = spawn(sim, 'cerberus');
    sim.damage(e, e.maxHP * .4); assert.equal(e.phase, 2); close(sim.damage(e, 10).applied, 7.2);
    sim.damage(e, e.maxHP * .5); assert.equal(e.phase, 3); const hp = e.hp; advance(sim, 1); assert.ok(e.hp > hp);
    const second = spawn(sim, 'cerberus'); sim.damage(second, second.maxHP * .8); assert.equal(second.phase, 3);
});

test('source-keyed statuses refresh once and expire; all targeting modes accept multiple traits', () => {
    const entity = {}; for (let i = 0; i < 100; i++) addStatus(entity, 'slow', { remaining: 1, attackSpeedMultiplier: .5 });
    assert.equal(entity.statuses.size, 1); tickStatuses(entity, 1.1); assert.equal(entity.statuses.size, 0);
    const hero = { x: 0, y: 0 }, a = { alive: true, x: 1, y: 0, progress: 10, hp: 100, speed: 1, traits: ['armored'] }, b = { alive: true, x: 2, y: 0, progress: 20, hp: 20, speed: 2, traits: ['flying', 'beast'] };
    for (const [mode, expected] of [['first', b], ['last', a], ['highestHP', a], ['lowestHP', b], ['fastest', b], ['armored', a], ['flying', b]]) assert.equal(selectTarget(hero, [a, b], 10, mode), expected);
    assert.equal(selectTarget(hero, [a, b], 10, 'trait', 'beast'), b);
});

test('future burn/shield bonuses, attack cadence and on-hit statuses share the reusable modifier pipeline', () => {
    const { sim, hero } = setup(50); const e = spawn(sim, 'shieldGuardian');
    hero.combatModifiers = [{ id: 'future', traits: ['shielded'], burnBonus: .5, shieldDamageBonus: .5, attackSpeedBonus: .5,
        onHitStatus: { name: 'Marked', remaining: 2, burning: true } }];
    const shield = e.shield;
    sim.damage(e, 10, { sourceHeroId: hero.id, kind: 'burn' }); close(shield - e.shield, 22.5); assert.equal(e.statuses.size, 0);
    sim.damage(e, 10, { sourceHeroId: hero.id, kind: 'projectile' }); assert.equal(e.statuses.size, 1);
    hero.cooldown = 0; hero.update(.05, sim.enemies, () => {});
    close(hero.cooldown, 1 / (hero.stats().attacksPerSecond * 1.5));
});

test('automatic Farm intermissions compose with the current manual Push altar flow', () => {
    const sim = new Simulation(); sim.economy.gold = 10000; sim.place(340, 290);
    const reset = sim.resetBattle.bind(sim), finish = sim.finishWave.bind(sim);
    sim.resetBattle = () => { reset(); sim.phase = 'ready'; };
    sim.finishWave = () => { finish(); if (sim.phase === 'intermission') sim.phase = 'ready'; };
    installEnemySystem({ sim });
    sim.progression.highestCleared = 5; sim.switchMode('farm', 3); assert.equal(sim.phase, 'intermission');
    sim.startWave(); sim.finishWave(); assert.equal(sim.phase, 'intermission');
    sim.switchMode('push'); assert.equal(sim.phase, 'ready');
});

test('mixed waves use deterministic reward slots and introduce all 36 active types', () => {
    const seen = new Set();
    for (let wave = 1; wave <= 550; wave++) {
        const d = enemyWaveDefinition(wave); assert.deepEqual(d.roster, enemyWaveDefinition(wave).roster); assert.ok(d.count <= 90);
        for (const id of d.roster) { seen.add(id); assert.ok(ENEMY_ARCHETYPES[id].unlockWave <= wave); }
        if (wave >= 30) assert.ok(new Set(d.roster).size > 1);
    }
    assert.equal(seen.size, 36);
    const goblins = Array.from({ length: 40 }, (_, i) => enemyWaveDefinition(i + 10)).find(d => d.roster.includes('cardSwarm'));
    assert.ok(goblins.intervalAt(goblins.roster.indexOf('cardSwarm')) < goblins.interval);
    const waves = new EnemyWaveManager(); waves.start(450); const spawned = [];
    for (let i = 0; i < 1000 && waves.spawned < waves.definition.count; i++) waves.update(.05, (slot, type) => spawned.push([slot, type]));
    assert.equal(spawned.length, waves.definition.count);
});

test('existing Sunscorch suppresses Troll regeneration; Solar Burst damages grouped shields once', () => {
    const { sim, hero, scene } = setup(20, true); const troll = spawn(sim, 'troll');
    for (const id of ['sunscorch', 'awakening', 'blazingShots']) scene.solarSkills.buy(hero, id);
    troll.hp *= .5;
    sim.impact(Object.assign(new Projectile(sim.nextId++, hero, troll, hero.stats(), false), { sourceHeroId: hero.id }));
    assert.ok(troll.solarBurns.has(hero.id)); const hp = troll.hp; advance(sim, .25); close((troll.hp - hp) / troll.maxHP, .018 * .1 * .25);
    const primary = spawn(sim, 'shieldGuardian'), neighbor = spawn(sim, 'shieldGuardian');
    const first = primary.shield, other = neighbor.shield, stats = hero.stats();
    sim.impact(Object.assign(new Projectile(sim.nextId++, hero, primary, stats, true), { sourceHeroId: hero.id }));
    close(first - primary.shield, stats.damage * stats.burstMultiplier); close(other - neighbor.shield, stats.damage * stats.burstMultiplier * stats.splashRatio);
});

test('existing upgraded projectiles can damage and defeat every archetype', () => {
    for (const type of Object.keys(ENEMY_ARCHETYPES)) {
        const { sim, hero } = setup(); const e = spawn(sim, type); hero.level = 40;
        sim.impact(Object.assign(new Projectile(sim.nextId++, hero, e, hero.stats(), true), { sourceHeroId: hero.id })); assert.equal(e.alive, false, type);
    }
});

test('repeated Farm clears remain stable and save/load preserves progression and retry credits', () => {
    const sim = new Simulation(); installEnemySystem({ sim }); sim.economy.gold = 1e12;
    for (const spot of MAP.summonSpots) { const h = sim.place(spot.x, spot.y); h.level = 40; }
    sim.progression.highestCleared = 30; sim.progression.highestReached = 31; sim.switchMode('farm', 25);
    let clears = 0; const finish = sim.finishWave.bind(sim); sim.finishWave = () => { clears++; finish(); };
    for (let i = 0; i < 12000 && clears < 4; i++) { sim.update(.1); sim.events.length = 0; }
    assert.ok(clears >= 4); assert.equal(sim.progression.mode, 'farm'); assert.equal(sim.progression.farmWave, 25); assert.equal(sim.baseHP, GAME.baseHP);
    const e = sim.spawnEnemy('slime', 2, waveScaling(25)); sim.damage(e, e.maxHP * 2); const gold = sim.economy.gold;
    sim.resetBattle(); const repeat = sim.spawnEnemy('slime', 2, waveScaling(25)); sim.damage(repeat, repeat.maxHP * 2); assert.equal(sim.economy.gold, gold);
    const saved = loadSave({ getItem: () => JSON.stringify(sim.snapshot()) }); assert.ok(saved);
    const restored = new Simulation(saved); installEnemySystem({ sim: restored }); assert.deepEqual(restored.progression, sim.progression);
    assert.equal(restored.economy.gold, sim.economy.gold); assert.deepEqual(restored.waves.definition.roster, sim.waves.definition.roster);
});
