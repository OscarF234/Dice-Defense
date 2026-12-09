import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation } from '../game/systems/Simulation.js';
import { Hero } from '../game/entities/Hero.js';
import { installEnemySystem } from '../enemySystem.js';
import { installScrollProgression, SUMMONABLE_HEROES, PLAYABLE_HEROES } from '../scrollProgression.js';
import { DICE_COMBAT_DESCRIPTIONS, DICE_SKILLS, ROSTER_CATALOG } from './diceDefinitions.js';
import { ROSTER_100, RARITIES } from './roster100.js';
import { installDiceAbilities } from './diceAbilities.js';
import { installRosterAbilities } from './rosterAbilities.js';
import { diceSkillCost, diceSkillLevel } from './blackChips.js';

function setup(names = [], saved = null) {
    globalThis.localStorage = { getItem: () => null };
    const sim = new Simulation();
    sim.towers = names.map((name, i) => {
        const die = ROSTER_CATALOG.find(entry => entry.name === name);
        return new Hero(i + 1, 250 + i * 20, 250, die.definition);
    });
    const scene = { sim, restoredProgress: saved, persist() {}, ui: { render() {} } };
    installEnemySystem(scene);
    installDiceAbilities(scene);
    installRosterAbilities(scene);
    installScrollProgression(scene);
    return { sim, heroes: sim.towers };
}
function foe(sim, id = 'slime', x = 300, y = 250) {
    const enemy = sim.spawnEnemy(id, sim.enemies.length);
    Object.assign(enemy, { x, y, hp: 10000, maxHP: 10000, shield: 0 });
    return enemy;
}
function strike(sim, hero, enemy, roll = 3) {
    return sim.impact({ sourceHeroId: hero.id, target: enemy, damageType: hero.definition.damageType,
        stats: hero.stats(), burst: false, rosterRoll: roll });
}

test('the collection has 100 unique dice with equal level prices and rarity skill gates', () => {
    assert.equal(ROSTER_100.length, 100);
    assert.deepEqual(ROSTER_100.map(die => die.number), Array.from({ length: 100 }, (_, i) => i + 1));
    assert.equal(new Set(ROSTER_100.map(die => die.id)).size, 100);
    assert.equal(SUMMONABLE_HEROES.length, 29);
    assert.ok(PLAYABLE_HEROES.length > SUMMONABLE_HEROES.length);
    assert.ok(ROSTER_CATALOG.every(die => die.definition.id === die.id
        && die.art.url.endsWith('.webp')
        && readFileSync(new URL(die.art.url)).toString('ascii', 0, 4) === 'RIFF'));
    assert.ok(RARITIES.Common.weight > RARITIES.Mythic.weight);
    const common = ROSTER_CATALOG.find(die => die.rarity === 'Common');
    const mythic = ROSTER_CATALOG.find(die => die.rarity === 'Mythic');
    assert.equal(mythic.definition.upgrade.cost, common.definition.upgrade.cost);
    assert.ok(diceSkillCost({ definition: mythic.definition }, 0) > diceSkillCost({ definition: common.definition }, 0));
    assert.ok(diceSkillLevel({ definition: mythic.definition }, 0) > diceSkillLevel({ definition: common.definition }, 0));
    assert.ok(ROSTER_100.every(die => DICE_COMBAT_DESCRIPTIONS[die.id] === die.ability
        && [3, 5].includes(DICE_SKILLS[die.id].length)
        && DICE_SKILLS[die.id].every(skill => skill.name.length > 2
            && skill.description.length > 20 && skill.cost > 0)));
});

test('rarity odds are visible, draws have no duplicates, and the new roster saves', () => {
    const { sim } = setup();
    const odds = sim.drawOdds();
    assert.equal(odds.remaining, 29);
    assert.ok(odds.rarity.Common > odds.rarity.Mythic);
    assert.ok(Math.abs(Object.values(odds.rarity).reduce((a, b) => a + b, 0) - 1) < 1e-9);
    sim.summonScrolls = 29;
    const drawn = Array.from({ length: 29 }, () => sim.summonRandomHero(() => 0)?.id);
    assert.equal(new Set(drawn).size, 29);
    assert.equal(sim.summonRandomHero(() => 0), null);
    assert.equal(sim.summonScrolls, 0);
    const save = sim.snapshot();
    assert.deepEqual(new Set(save.summonedHeroIds), new Set(SUMMONABLE_HEROES.map(die => die.id)));
    assert.equal(setup([], save).sim.summonedHeroIds.length, 29);
});

test('splash, chain, slow, and silence use the live enemy combat system', () => {
    const { sim, heroes: [cannon, lightning, frost, silence] } = setup(['Cannon', 'Lightning', 'Frost', 'Silence']);
    const first = foe(sim), second = foe(sim, 'satyr', 330), third = foe(sim, 'troll', 355);
    const secondHP = second.hp;
    assert.equal(strike(sim, cannon, first).hit, true);
    assert.ok(second.hp < secondHP);
    const thirdHP = third.hp;
    strike(sim, lightning, first);
    assert.ok(third.hp < thirdHP);
    strike(sim, frost, second);
    assert.ok([...second.statuses.values()].some(effect => effect.moveSpeedMultiplier < 1));
    strike(sim, silence, third);
    assert.ok([...third.statuses.values()].some(effect => effect.silenced));
    third.hp = third.maxHP / 2;
    for (const hero of sim.towers) hero.cooldown = 100;
    sim.phase = 'combat';
    const hp = third.hp; sim.step(.05);
    assert.equal(third.hp, hp);
});

test('economy bonuses are capped and generated enemies never award chips', () => {
    const { sim, heroes: [mint] } = setup(['Mint']);
    const enemy = foe(sim); enemy.hp = 1;
    const before = sim.economy.gold;
    strike(sim, mint, enemy);
    const earned = sim.economy.gold - before;
    assert.ok(earned >= enemy.reward && earned <= enemy.reward * 1.3);
    const generated = foe(sim); generated.generated = true; generated.reward = 0; generated.hp = 1;
    const after = sim.economy.gold;
    strike(sim, mint, generated);
    assert.equal(sim.economy.gold, after);
    sim.progression.mode = 'farm';
    const farmed = foe(sim); farmed.hp = 1;
    const beforeFarm = sim.economy.gold;
    sim.events.length = 0;
    strike(sim, mint, farmed);
    assert.ok(sim.economy.gold - beforeFarm <= farmed.reward * 1.12);
});

test('hex curses spread again when an affected enemy is defeated', () => {
    const { sim, heroes: [hex] } = setup(['Hex']);
    const victim = foe(sim), next = foe(sim, 'satyr', 325);
    strike(sim, hex, victim);
    victim.hp = 1;
    sim.damage(victim, 1, { sourceHeroId: hex.id });
    assert.ok([...next.statuses.values()].some(effect => effect.hex));
});

test('aerial tracking lets Scatter and Bee hits reach flying dodge enemies', () => {
    for (const name of ['Scatter', 'Bee']) {
        const { sim, heroes: [hero] } = setup([name]);
        const flying = foe(sim, 'harpy');
        assert.equal(strike(sim, hero, flying).hit, true, name);
        assert.ok(flying.hp < flying.maxHP, name);
    }
});

test('every new die can land a hit without changing enemy or save schemas', () => {
    for (const die of ROSTER_100) {
        const { sim, heroes: [hero] } = setup([die.name]);
        const target = foe(sim), nearby = foe(sim, 'satyr', 330);
        const result = strike(sim, hero, target, 6);
        assert.equal(result.hit, true, die.name);
        assert.ok(target.hp < target.maxHP, die.name);
        assert.ok(nearby.hp <= nearby.maxHP, die.name);
        assert.equal(sim.snapshot().towers[0].id, hero.id);
    }
});

test('repeated pull hits share a recovery window instead of pinning an enemy every frame', () => {
    const { sim, heroes: [portal] } = setup(['Portal']);
    const target = foe(sim); target.progress = 1000;
    for (let i = 0; i < 12; i++) strike(sim, portal, target);
    assert.equal(target.progress, 950);
    for (const status of target.statuses.values()) status.remaining = 0;
    strike(sim, portal, target);
    assert.equal(target.progress, 900);
});

test('economy dice earn capped Farm bonuses only for newly credited kills', () => {
    const { sim, heroes: [mint] } = setup(['Mint']);
    sim.progression.mode = 'farm';
    const target = foe(sim); target.slot = 0; target.hp = 1; target.reward = 100;
    const before = sim.economy.gold;
    strike(sim, mint, target);
    assert.equal(sim.economy.gold - before, 112);
    const retry = foe(sim); retry.slot = 0; retry.hp = 1; retry.reward = 100;
    const paid = sim.economy.gold;
    strike(sim, mint, retry);
    assert.equal(sim.economy.gold, paid, 'Failed-wave retry slots cannot repeat the bonus');
});
