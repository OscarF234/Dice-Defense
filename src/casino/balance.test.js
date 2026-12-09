import test from 'node:test';
import assert from 'node:assert/strict';
import { HYPERION, WAVES } from '../game/config.js';
import { waveScaling, scaledEnemyStats, ENEMY_SCALING } from '../game/enemies/scaling.js';
import { enemyWaveDefinition } from '../game/enemies/compositions.js';
import { ENEMY_ARCHETYPES } from '../game/enemies/archetypes.js';
import { GEAR_RULES } from './gear.js';
import { Economy } from '../game/systems/Economy.js';
import { DICE_CATALOG, DICE_SKILLS } from './diceDefinitions.js';
import { CASINO_BALANCE, applyCasinoBalance, applyCasinoTileBalance, casinoTileUnlockCost } from './balance.js';
import { BLACK_CHIP_RULES } from './blackChips.js';

test('casino progression compounds HP, chip rewards, upgrades, skills and slots', () => {
    applyCasinoBalance();
    assert.equal(WAVES.rewardGrowth, CASINO_BALANCE.waveRewardGrowth);
    assert.ok(waveScaling(25).hp > waveScaling(10).hp);
    assert.ok(waveScaling(25).reward > waveScaling(10).reward);
    assert.equal(waveScaling(3).reward / waveScaling(2).reward, CASINO_BALANCE.waveRewardGrowth);
    assert.equal(HYPERION.upgrade.costGrowth, CASINO_BALANCE.upgradeCostGrowth);
    assert.equal(HYPERION.upgrade.cost, CASINO_BALANCE.upgradeBaseCost);
    assert.ok(CASINO_BALANCE.upgradeCostGrowth > CASINO_BALANCE.waveRewardGrowth);
    assert.ok(CASINO_BALANCE.upgradeCostGrowth > CASINO_BALANCE.upgradeDamageGrowth);
    for (const costs of [BLACK_CHIP_RULES.diceCosts, BLACK_CHIP_RULES.fireCosts])
        assert.ok(costs.every((cost, tier) => tier === 0 || cost > costs[tier - 1]));
    assert.ok(DICE_CATALOG.every(die => die.definition.upgrade.costGrowth === CASINO_BALANCE.upgradeCostGrowth));
    assert.ok(Object.values(DICE_SKILLS).every(nodes => nodes.every((node, tier) =>
        node.cost === CASINO_BALANCE.skillBaseCost * CASINO_BALANCE.skillCostGrowth ** tier)));
    const sim = { altars: [] };
    applyCasinoTileBalance(sim);
    assert.equal(sim.tileUnlockCost, 90);
    sim.altars.push({}); assert.equal(sim.tileUnlockCost, casinoTileUnlockCost(1));
    sim.altars.push({}); assert.ok(sim.tileUnlockCost > casinoTileUnlockCost(1));
    // A solo die eventually needs a few repeat clears or a new gear tier.
    const soloGrowth = CASINO_BALANCE.upgradeDamageGrowth **
        (Math.log(CASINO_BALANCE.waveRewardGrowth) / Math.log(CASINO_BALANCE.upgradeCostGrowth));
    assert.ok(soloGrowth < WAVES.hpGrowth && soloGrowth > 1.1);
});

test('midgame chip drops fund upgrades in several Farm clears and preserve reward credits', () => {
    applyCasinoBalance();
    const payout = (wave, growth) => {
        const definition = enemyWaveDefinition(wave);
        return definition.roster.reduce((total, id) => total + Math.ceil(scaledEnemyStats(
            ENEMY_ARCHETYPES[id], { ...definition.scaling, reward: definition.budget * growth ** (wave - 1) }
        ).reward * GEAR_RULES.farmRewardMultiplier), 0);
    };
    assert.equal(payout(1, CASINO_BALANCE.waveRewardGrowth), payout(1, 1.20));
    for (const wave of [67, 70]) {
        const before = payout(wave, 1.20), after = payout(wave, CASINO_BALANCE.waveRewardGrowth);
        const level50 = Math.ceil(HYPERION.upgrade.cost * HYPERION.upgrade.costGrowth ** 49);
        const clears = level50 / after;
        assert.ok(after > before * 60, `wave ${wave} needs a meaningful payout increase`);
        assert.ok(clears > 5 && clears < 14, `wave ${wave}: ${clears} clears for level 50`);
    }
    const oldLevel44 = Math.ceil(95 * 1.60 ** 43);
    const newLevel44 = Math.ceil(HYPERION.upgrade.cost * HYPERION.upgrade.costGrowth ** 43);
    assert.ok(newLevel44 < oldLevel44 * .1, 'late-level upgrades need a substantial cost reduction');
    const amount = scaledEnemyStats(ENEMY_ARCHETYPES.chipling, waveScaling(70)).reward;
    const economy = new Economy(0);
    assert.equal(economy.reward(70, 0, amount), true);
    assert.equal(economy.reward(70, 0, amount), false);
    assert.equal(economy.gold, amount);
    economy.complete(70);
    assert.equal(economy.reward(70, 0, amount), true);
    assert.equal(economy.gold, amount * 2);
});

test('regular chip drops retain 35% of their previous value before integer rounding', () => {
    applyCasinoBalance(); applyCasinoBalance();
    assert.equal(ENEMY_SCALING.rewardMultiplier, .35);
    for (const wave of [1, 25, 70, 100]) for (const id of ['chipling', 'cardSwarm', 'madJester']) {
        const definition = ENEMY_ARCHETYPES[id], scaling = waveScaling(wave);
        const previous = ENEMY_SCALING.baseGold * scaling.reward * definition.goldMultiplier;
        assert.equal(scaledEnemyStats(definition, scaling).reward, Math.round(previous * .35));
    }
});
