import { HYPERION, WAVES } from '../game/config.js';
import { DICE_CATALOG, ROSTER_CATALOG, DICE_SKILLS } from './diceDefinitions.js';
import { DICE_LEVEL_BALANCE as LEVEL } from './rosterBalance.js';

// Casino progression: HP, rewards, damage, upgrade costs, skills and slot
// unlocks all compound. Enemy count and movement speed retain safety caps.
export const CASINO_BALANCE = Object.freeze({
    // Catch up with compounding level prices around the midgame. Wave 1 stays
    // unchanged; both Regular and Farm kills use this shared reward curve.
    waveRewardGrowth: 1.28,
    upgradeBaseCost: LEVEL.cost,
    upgradeCostGrowth: LEVEL.costGrowth,
    upgradeDamageGrowth: LEVEL.damageGrowth,
    tileUnlockBase: 90,
    tileUnlockGrowth: 1.60,
    // Retained only to refund skill purchases made before black-chip pricing.
    skillBaseCost: 150,
    skillCostGrowth: 2.2,
    maxCost: 1e250
});

export const casinoTileUnlockCost = purchased => Math.ceil(Math.min(CASINO_BALANCE.maxCost,
    CASINO_BALANCE.tileUnlockBase * CASINO_BALANCE.tileUnlockGrowth ** Math.max(0, purchased)));

export function applyCasinoBalance() {
    WAVES.rewardGrowth = CASINO_BALANCE.waveRewardGrowth;
    HYPERION.upgrade.cost = CASINO_BALANCE.upgradeBaseCost;
    HYPERION.upgrade.costGrowth = CASINO_BALANCE.upgradeCostGrowth;
    HYPERION.upgrade.damageGrowth = CASINO_BALANCE.upgradeDamageGrowth;
    HYPERION.upgrade.speedGrowth = LEVEL.speedGrowth;
    HYPERION.upgrade.maxAttacksPerSecond = HYPERION.attacksPerSecond * LEVEL.maxCadenceMultiplier;
    HYPERION.upgrade.maxBurstMultiplier = LEVEL.fireBurstCap;
    for (const die of [...DICE_CATALOG, ...ROSTER_CATALOG]) {
        die.definition.upgrade.cost = CASINO_BALANCE.upgradeBaseCost;
        die.definition.upgrade.costGrowth = CASINO_BALANCE.upgradeCostGrowth;
        die.definition.upgrade.damageGrowth = CASINO_BALANCE.upgradeDamageGrowth;
        die.definition.upgrade.speedGrowth = LEVEL.speedGrowth;
        die.definition.upgrade.maxAttacksPerSecond = die.definition.attacksPerSecond * LEVEL.maxCadenceMultiplier;
    }
    for (const nodes of Object.values(DICE_SKILLS)) nodes.forEach((node, tier) => {
        node.cost = CASINO_BALANCE.skillBaseCost * CASINO_BALANCE.skillCostGrowth ** tier;
    });
}

export function applyCasinoTileBalance(sim) {
    Object.defineProperty(sim, 'tileUnlockCost', { configurable: true,
        get: () => casinoTileUnlockCost(sim.altars.length) });
}
