import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../game/systems/Simulation.js';
import { Hero } from '../game/entities/Hero.js';
import { Path } from '../game/core/Path.js';
import { mapForBattlefieldLayout } from '../battlefieldLayout.js';
import { createChessGrid, selectPlaySpots } from '../chessGrid.js';
import { installEnemySystem } from '../enemySystem.js';
import { installSolarSkills } from '../solarSkills.js';
import { installDiceAbilities } from './diceAbilities.js';
import { installRosterAbilities } from './rosterAbilities.js';
import { installCasinoCriticals } from './criticals.js';
import { installAttackWeapons, weaponStats, weaponUpgradeCost, WEAPON_RULES } from './attackWeapons.js';
import { ROSTER_CATALOG, DICE_SKILLS } from './diceDefinitions.js';
import { HYPERION } from '../game/config.js';
import { CORE_DICE_IDS, isCoreDie, conversionTarget, skillPips } from './coreRoster.js';
import { ROSTER_100 } from './roster100.js';
import { migrateRosterSave, levelInvestment } from './rosterMigration.js';
import { enemyWaveDefinition, EnemyWaveManager, COMPOSITION_RULES } from '../game/enemies/compositions.js';
import { createDamageAggregator, enemyDisplayPosition } from './combatReadability.js';
import { addStatus } from '../game/combat/statuses.js';
import { applyCasinoBalance } from './balance.js';
import { strongestStatus } from '../game/combat/statuses.js';
import { applyContactStatus } from './attackDelivery.js';
import { waveScaling } from '../game/enemies/scaling.js';
import { installCasinoEquipment, POKER_WEAPONS } from './equipment.js';
import { activeAttackPattern } from './attackWeapons.js';

function setup(id = 'roster-dart', restoredProgress = {}) {
    applyCasinoBalance(); const sim = new Simulation();
    sim.path = new Path(mapForBattlefieldLayout({ version: 3, pixelWidth: 1920, pixelHeight: 820 }));
    const definition = id === 'hyperion' ? HYPERION : ROSTER_CATALOG.find(d => d.id === id).definition;
    const hero = new Hero(1, 200, 130, definition, 40); sim.towers = [hero]; sim.nextId = 2;
    const scene = { sim, restoredProgress, persist() {}, ui: { render() {} } };
    installEnemySystem(scene); installSolarSkills(scene); installDiceAbilities(scene); installRosterAbilities(scene);
    installCasinoEquipment(scene); installCasinoCriticals(scene); installAttackWeapons(scene); sim.rollCritical = () => 1;
    hero.cooldown = 999; sim.phase = 'combat';
    sim.economy.goldChips = 1000; sim.economy.blackChips = 1000;
    sim.economy.spendBlackChips = n => { if (sim.economy.blackChips < n) return false; sim.economy.blackChips -= n; return true; };
    return { sim, hero, scene };
}
function enemy(sim, progress = 150, type = 'chipling') {
    const e = sim.spawnEnemy(type, sim.enemies.length);
    e.progress = progress; Object.assign(e, sim.path.at(progress));
    Object.assign(e, { hp: 1e20, maxHP: 1e20, shield: 0, baseSpeed: 0, reward: 0 }); return e;
}
function strike(sim, hero, target) {
    return sim.impact({ sourceHeroId: hero.id, target, stats: hero.stats(), burst: false });
}
const step = (sim, duration) => { for (let i = 0; i < Math.ceil(duration / .05); i++) sim.step(.05); };

test('short route is substantially shorter and wider, with 16 legal strategic slots', () => {
    const old = new Path(mapForBattlefieldLayout({ version: 2, pixelWidth: 1920, pixelHeight: 820 }));
    const next = new Path(mapForBattlefieldLayout({ version: 3, pixelWidth: 1920, pixelHeight: 820 }));
    assert.ok(next.length < old.length * .6); assert.equal(next.config.pathWidth, 72);
    const slots = selectPlaySpots(createChessGrid(next)); assert.equal(slots.length, 16);
    assert.ok(slots.every(t => next.distanceTo(t.x, t.y) >= 60));
    assert.ok(slots.some(t => t.x > 352 && t.x < 896 && t.y < 448), 'inside-corner coverage exists');
});
test('structured endless waves have deterministic groups, breaks, bounded counts and scaled budgets', () => {
    for (const wave of [1, 10, 25, 67, 80, 115, 150, 500, 10000]) {
        const d = enemyWaveDefinition(wave), copy = enemyWaveDefinition(wave);
        assert.deepEqual(d.roster, copy.roster); assert.ok(d.count <= 36);
        assert.ok(d.sections.every(s => s.end - s.start <= 4));
        assert.ok(d.sections.every(s => d.intervalAt(s.end - 1) === COMPOSITION_RULES.groupPause));
        assert.equal(!!d.boss, wave % 25 === 0); assert.ok(d.purpose.length > 10);
        assert.ok(Number.isFinite(d.scaling.hp));
    }
    const manager = new EnemyWaveManager(); manager.start(115); const spawned = [];
    for (let t = 0; t < 100; t += .05) manager.update(.05, (slot, id) => spawned.push([slot, id]));
    assert.deepEqual(spawned.map(a => a[1]), manager.definition.roster);
});
test('all historical IDs map to one of 30 active dice', () => {
    assert.equal(CORE_DICE_IDS.size, 30);
    for (const die of ROSTER_100) assert.ok(isCoreDie(conversionTarget(die.id)), die.id);
    assert.equal(conversionTarget('roster-flame-dragon'), 'hyperion');
    assert.equal(conversionTarget('roster-thunder-dragon'), 'roster-lightning');
});
test('roster migration archives originals, preserves strongest levels, refunds duplicate levels and runs once', () => {
    const first = { heroId: 'roster-thunder-dragon', level: 20, equipment: { weapon: 3 }, diceSkills: { tier: 2 }, diceBlackPaid: [0, 1] };
    const second = { heroId: 'roster-lightning', level: 12, diceSkills: { tier: 1 }, diceBlackPaid: [0] };
    const save = { gold: 100, blackChips: 8, towers: [], storedDice: { [first.heroId]: first, [second.heroId]: second }, summonedHeroIds: [first.heroId, second.heroId] };
    const migrated = migrateRosterSave(save);
    assert.equal(migrated.storedDice['roster-lightning'].level, 20);
    assert.equal(migrated.storedDice['roster-lightning'].diceSkills.tier, 1);
    assert.equal(migrated.gold, 100 + levelInvestment(12));
    assert.equal(migrated.blackChips, 22); // Epic costs: 4 + 10.
    assert.deepEqual(migrated.rosterArchive[first.heroId], first);
    assert.deepEqual(migrated.summonedHeroIds, ['roster-lightning']);
    assert.deepEqual(migrateRosterSave(migrated), migrated);
    assert.equal(save.gold, 100, 'input backup remains untouched');
});
test('every active die has up to six pip stages and behavior descriptions', () => {
    for (const id of CORE_DICE_IDS) if (id !== 'hyperion') {
        assert.equal(DICE_SKILLS[id].length, 5, id);
        assert.ok(DICE_SKILLS[id].every(n => n.op && n.cadence >= 3 && n.description.length > 20));
        assert.equal(skillPips({ definition: { id }, diceSkills: { tier: 5 } }), 6);
    }
});
test('specialization is explicit, exclusive, persisted, and refundable between pushes', () => {
    const { sim, hero, scene } = setup('roster-frost'); sim.phase = 'ready';
    assert.equal(scene.diceAbilities.buy(hero), true); assert.equal(scene.diceAbilities.buy(hero), true);
    assert.equal(scene.diceAbilities.buy(hero), false);
    assert.equal(scene.diceAbilities.buy(hero, 'shatter'), true);
    assert.equal(hero.diceSkills.specialization, 'shatter');
    assert.equal(sim.snapshot().towers[0].diceSkills.specialization, 'shatter');
    const paid = sim.economy.blackChips;
    sim.phase = 'combat'; assert.equal(scene.diceAbilities.respec(hero), false);
    sim.phase = 'ready'; assert.equal(scene.diceAbilities.respec(hero), true);
    assert.ok(sim.economy.blackChips > paid); assert.equal(hero.diceSkills.specialization, null);
});
test('skill secondary projectiles never recursively trigger skill or weapon hits', () => {
    const { sim, hero } = setup(); hero.diceSkills.tier = 1;
    const first = enemy(sim), second = enemy(sim, 170);
    for (let i = 0; i < 5; i++) strike(sim, hero, first);
    const secondary = sim.projectiles.find(p => p.secondaryAttack);
    assert.ok(secondary); const hits = hero.roster.coreHits;
    assert.equal(sim.impact(secondary).hit, true); assert.equal(hero.roster.coreHits, hits);
    assert.equal(secondary.target, second); assert.equal(sim.projectiles.filter(p => p.secondaryAttack).length, 1);
});
test('all core skills execute against real enemies without recursion or invalid damage', () => {
    for (const id of CORE_DICE_IDS) {
        if (id === 'hyperion') continue;
        const { sim, hero } = setup(id); hero.diceSkills.tier = 5;
        const target = enemy(sim); enemy(sim, 175); enemy(sim, 195);
        for (let n = 0; n < 30; n++) strike(sim, hero, target);
        step(sim, 3);
        assert.ok(sim.enemies.every(e => Number.isFinite(e.hp)), id);
        assert.ok(sim.projectiles.length <= 180, id);
        assert.ok(sim.rosterZones.length <= 48, id);
    }
});
test('permanent weapons unlock once, upgrade pattern mechanics, switch freely, and persist', () => {
    const { sim, hero } = setup(); sim.phase = 'ready';
    assert.equal(sim.unlockAttackWeapon('surge'), true); const gold = sim.economy.goldChips;
    assert.equal(sim.unlockAttackWeapon('surge'), false); assert.equal(sim.economy.goldChips, gold);
    assert.equal(sim.equipAttackWeapon(hero.id, 'surge'), true); assert.equal(sim.equipAttackWeapon(hero.id, null), true);
    assert.equal(sim.equipAttackWeapon(hero.id, 'surge'), true); assert.equal(sim.economy.goldChips, gold);
    assert.equal(sim.upgradeAttackWeapon('surge'), true); assert.equal(sim.economy.goldChips, gold - weaponUpgradeCost(1));
    assert.ok(weaponStats('surge', 2).duration > weaponStats('surge', 1).duration);
    assert.ok(weaponStats('surge', 2).interval < weaponStats('surge', 1).interval);
    assert.ok(weaponStats('wave', 5).distance > weaponStats('wave', 1).distance);
    assert.ok(weaponStats('fragmentation', 5).fragments > weaponStats('fragmentation', 1).fragments);
    const save = sim.snapshot(), restored = setup('roster-dart', save);
    assert.equal(restored.sim.attackWeapons.surge, 2); assert.equal(restored.hero.patternWeapon, 'surge');
});
test('Surge stays stationary, ticks repeatedly, carries frost slow, expires and cannot retrigger itself', () => {
    const { sim, hero } = setup('roster-frost'); sim.unlockAttackWeapon('surge'); sim.phase='ready';sim.equipAttackWeapon(hero.id,'surge');sim.phase='combat';
    const first = enemy(sim), other = enemy(sim, 175); for (let i = 0; i < 3; i++) strike(sim, hero, first);
    assert.equal(sim.attackFields.length, 1); const field = sim.attackFields[0], point = { x: field.x, y: field.y };
    const hp = other.hp; step(sim, 1.3);
    assert.deepEqual({ x: field.x, y: field.y }, point); assert.ok(other.hp < hp);
    assert.ok([...other.statuses.values()].some(s => s.moveSpeedMultiplier < 1));
    assert.equal(hero.patternRuntime.hits, 3);
    step(sim, 2); assert.equal(sim.attackFields.length, 0);
});
test('Wave follows corners and damages an enemy at most once', () => {
    const { sim, hero } = setup(); sim.unlockAttackWeapon('wave'); sim.phase='ready';sim.equipAttackWeapon(hero.id,'wave');sim.phase='combat';
    const first = enemy(sim, 220), next = enemy(sim, 360); for (let i = 0; i < 3; i++) strike(sim, hero, first);
    const field = sim.attackFields[0]; step(sim, .7);
    assert.deepEqual({ x: field.x, y: field.y }, sim.path.at(field.progress));
    assert.ok(field.hit.has(next.id)); const hp = next.hp;
    step(sim, .25); assert.equal(next.hp, hp); assert.ok(field.progress > 350);
    sim.resetBattle(); assert.equal(sim.attackFields.length, 0);
});
test('Fragmentation produces finite distinct secondary targets, with no second crit or fragments', () => {
    const { sim, hero } = setup(); sim.unlockAttackWeapon('fragmentation'); sim.phase='ready';sim.equipAttackWeapon(hero.id,'fragmentation');sim.phase='combat';
    const first = enemy(sim); enemy(sim, 170); enemy(sim, 190);
    for (let i = 0; i < 3; i++) strike(sim, hero, first);
    const fragments = sim.projectiles.filter(p => p.secondaryAttack === 'fragment');
    assert.equal(fragments.length, 2); assert.equal(new Set(fragments.map(p => p.target.id)).size, 2);
    sim.rollCritical = () => 0;
    for (const p of fragments) { sim.impact(p); assert.equal(p.critical, false); }
    assert.equal(sim.projectiles.filter(p => p.secondaryAttack === 'fragment').length, 2);
    assert.equal(hero.patternRuntime.hits, 3);
});
test('respecialization removes lingering zones, secondary projectiles, weapon fields and support effects', () => {
    const { sim, hero, scene } = setup('roster-lightning'); hero.diceSkills.tier = 2;
    const target = enemy(sim); enemy(sim, 170);
    for (let i = 0; i < 4; i++) strike(sim, hero, target);
    assert.ok(sim.rosterZones.length); sim.attackFields.push({ owner: hero.id });
    sim.phase = 'ready'; assert.equal(scene.diceAbilities.respec(hero), true);
    assert.equal(sim.rosterZones.length, 0); assert.equal(sim.attackFields.length, 0);
    assert.ok([...target.statuses.values()].every(s => s.diceSource !== hero.id));
});
test('damage aggregation sums rapid hits, separates crits and bounds output', () => {
    const shown = [], numbers = createDamageAggregator(e => shown.push(e));
    for (let i = 0; i < 40; i++) numbers.add({ enemyId: 1, amount: 5, x: 10, y: 20 });
    numbers.add({ enemyId: 1, amount: 50, critical: true, x: 10, y: 20 });
    numbers.update(.15); assert.equal(shown.length, 1); assert.equal(shown[0].critical, true);
    numbers.update(.2); assert.equal(shown[1].amount, 200); assert.equal(shown[1].count, 40);
    for (let id = 0; id < 1000; id++) numbers.add({ enemyId: id, amount: 1, x: 0, y: 0 });
    assert.equal(numbers.size, 96); numbers.update(1); assert.equal(shown.length, 6);
    numbers.clear(); assert.equal(numbers.size, 0);
});
test('cosmetic lanes never change actual enemy pathfinding or combat coordinates', () => {
    const { sim } = setup(), e = enemy(sim); e.slot = 0; const before = { x: e.x, y: e.y, progress: e.progress };
    const point = enemyDisplayPosition(e, sim.path); assert.ok(Math.hypot(point.x - e.x, point.y - e.y) <= 13.001);
    assert.deepEqual({ x: e.x, y: e.y, progress: e.progress }, before);
});
test('support skill pulses improve existing auras without stacking on refresh', () => {
    const { sim, hero } = setup('roster-haste'); hero.diceSkills.tier = 1;
    const ally = new Hero(2,250,130,ROSTER_CATALOG.find(d => d.id === 'roster-dart').definition);
    sim.towers.push(ally); hero.supportTargetId = ally.id;
    addStatus(ally,'innate-aura',{diceHaste:1.3,remaining:20}); const target = enemy(sim);
    for(let i=0;i<5;i++) strike(sim,hero,target);
    assert.ok(Math.abs(strongestStatus(ally,'diceHaste',1,'max')-1.42)<1e-9);
    for(let i=0;i<10;i++) strike(sim,hero,target);
    assert.ok(Math.abs(strongestStatus(ally,'diceHaste',1,'max')-1.42)<1e-9);
});
test('signature gravity extends its own impact displacement and respects recovery on the next impact', () => {
    const { sim, hero } = setup('roster-gravity'); hero.diceSkills.tier=5; hero.roster.coreHits=9;
    const target=enemy(sim,500); strike(sim,hero,target);
    assert.equal(target.progress,455); strike(sim,hero,target); assert.equal(target.progress,455);
});
test('weapon elemental contact refreshes existing Sunscorch, poison and stronger frost instead of duplicating them', () => {
    const {sim,hero,scene}=setup('hyperion'); scene.solarSkills.buy(hero,'sunscorch');
    const target=enemy(sim); applyContactStatus(sim,hero,target); applyContactStatus(sim,hero,target);
    assert.equal(target.solarBurns.size,1); assert.ok(![...target.statuses.values()].some(s=>s.rosterDot));
    const frost=setup('roster-frost'), f=enemy(frost.sim); strike(frost.sim,frost.hero,f);
    const strength=strongestStatus(f,'moveSpeedMultiplier'); applyContactStatus(frost.sim,frost.hero,f);
    assert.equal(strongestStatus(f,'moveSpeedMultiplier'),strength);
    const venom=setup('roster-venom'), v=enemy(venom.sim); strike(venom.sim,venom.hero,v);applyContactStatus(venom.sim,venom.hero,v);
    assert.equal([...v.statuses.values()].filter(s=>s.dotKind==='poison').length,1);
});
test('preparing a build resets the attempt and temporary effects while retaining kill credits and progression', () => {
    const {sim}=setup(); sim.economy.credits[1]=[0,1];sim.progression.highestCleared=0;
    enemy(sim);sim.prepareBuild();
    assert.equal(sim.phase,'ready');assert.equal(sim.paused,true);assert.equal(sim.enemies.length,0);
    assert.deepEqual(sim.economy.credits[1],[0,1]);assert.equal(sim.progression.highestCleared,0);
});
test('late scaling stays exponential without an exponentially increasing grind requirement', () => {
    applyCasinoBalance();
    assert.ok(Math.abs(waveScaling(102).hp/waveScaling(101).hp-1.185)<1e-9);
    assert.ok(waveScaling(1000).hp>waveScaling(500).hp);
    // Affordable DPS growth from the gold curve closely tracks late enemy HP.
    const affordable = 1.32 ** (Math.log(1.28)/Math.log(1.5));
    assert.ok(1.185/affordable<1.002);
});

test('all paid poker hands activate their delivery without a second collection purchase', () => {
    for (let index=1;index<POKER_WEAPONS.length;index++) {
        const {sim,hero}=setup();sim.phase='ready';
        assert.equal(sim.buyPokerWeapon(hero.id,index),true);
        const expected=POKER_WEAPONS[index].attackPattern;
        assert.equal(activeAttackPattern(hero,sim.attackWeapons).id,expected);
        assert.deepEqual(sim.attackWeapons,{},'poker pattern is not a duplicate unlock');
        const target=enemy(sim); enemy(sim,170); enemy(sim,185); sim.phase='combat';
        for(let n=0;n<3;n++) strike(sim,hero,target);
        assert.ok(sim.events.some(e=>e.type==='weaponProc'&&e.pattern===expected),POKER_WEAPONS[index].name);
        if(expected==='fragmentation') {
            assert.equal(sim.projectiles.filter(p=>p.secondaryAttack==='fragment').length,2);
            const fragment=sim.projectiles.find(p=>p.secondaryAttack==='fragment');sim.impact(fragment);
            assert.equal(hero.patternRuntime.hits,3,'fragment does not reenter weapons');
        } else assert.equal(sim.attackFields[0].id,expected);
        sim.phase='ready';sim.buyPokerWeapon(hero.id,0);
        assert.equal(activeAttackPattern(hero,sim.attackWeapons),null);assert.equal(sim.attackFields.length,0);
    }
});

test('collection overrides a poker pattern once, tiers strengthen it, and returning to poker is free', () => {
    const {sim,hero}=setup();sim.phase='ready';sim.buyPokerWeapon(hero.id,2);
    hero.equipment.weaponTier=4;sim.refreshEquipment(hero);
    assert.deepEqual(activeAttackPattern(hero,sim.attackWeapons),{id:'surge',level:4,source:'poker',name:'Two Pair'});
    sim.unlockAttackWeapon('wave');const gold=sim.economy.goldChips;
    sim.equipAttackWeapon(hero.id,'wave');assert.equal(activeAttackPattern(hero,sim.attackWeapons).id,'wave');
    const target=enemy(sim);sim.phase='combat';for(let n=0;n<3;n++)strike(sim,hero,target);
    assert.deepEqual(sim.attackFields.map(f=>f.id),['wave']);
    sim.phase='ready';sim.equipAttackWeapon(hero.id,null);
    assert.equal(activeAttackPattern(hero,sim.attackWeapons).id,'surge');assert.equal(sim.economy.goldChips,gold);
    assert.equal(sim.attackFields.length,0);
});
