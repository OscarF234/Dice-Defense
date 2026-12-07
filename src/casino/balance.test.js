import test from 'node:test';
import assert from 'node:assert/strict';
import { HYPERION, WAVES } from '../game/config.js';
import { waveScaling } from '../game/enemies/scaling.js';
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
