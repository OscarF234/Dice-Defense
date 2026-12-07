import { HYPERION, WAVES } from '../game/config.js';
import { DICE_CATALOG, DICE_SKILLS } from './diceDefinitions.js';

// Casino progression: HP, rewards, damage, upgrade costs, skills and slot
// unlocks all compound. Enemy count and movement speed retain safety caps.
export const CASINO_BALANCE = Object.freeze({
    waveRewardGrowth: 1.27,
    upgradeCostGrowth: 1.36,
    upgradeDamageGrowth: 1.32,
    tileUnlockBase: 90,
    tileUnlockGrowth: 1.22,
    skillBaseCost: 75,
    skillCostGrowth: 2,
    maxCost: 1e250
});

export const casinoTileUnlockCost = purchased => Math.ceil(Math.min(CASINO_BALANCE.maxCost,
    CASINO_BALANCE.tileUnlockBase * CASINO_BALANCE.tileUnlockGrowth ** Math.max(0, purchased)));

export function applyCasinoBalance() {
    WAVES.rewardGrowth = CASINO_BALANCE.waveRewardGrowth;
    HYPERION.upgrade.costGrowth = CASINO_BALANCE.upgradeCostGrowth;
    HYPERION.upgrade.damageGrowth = CASINO_BALANCE.upgradeDamageGrowth;
    for (const die of DICE_CATALOG) {
        die.definition.upgrade.costGrowth = CASINO_BALANCE.upgradeCostGrowth;
        die.definition.upgrade.damageGrowth = CASINO_BALANCE.upgradeDamageGrowth;
    }
    for (const nodes of Object.values(DICE_SKILLS)) nodes.forEach((node, tier) => {
        node.cost = CASINO_BALANCE.skillBaseCost * CASINO_BALANCE.skillCostGrowth ** tier;
    });
}

export function applyCasinoTileBalance(sim) {
    Object.defineProperty(sim, 'tileUnlockCost', { configurable: true,
        get: () => casinoTileUnlockCost(sim.altars.length) });
}
