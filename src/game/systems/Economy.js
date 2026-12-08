import { GAME } from '../config.js';

export class Economy {
    constructor(gold = GAME.startingGold, credits = {}, goldChips = 0) {
        this.gold = gold; this.credits = credits;
        this.goldChips = Number.isSafeInteger(goldChips) && goldChips >= 0 ? goldChips : 0;
    }
    spend(cost) {
        if (!Number.isFinite(cost) || cost < 0 || this.gold < cost) return false;
        this.gold -= cost;
        return true;
    }
    spendGoldChips(cost) {
        if (!Number.isSafeInteger(cost) || cost < 0 || this.goldChips < cost) return false;
        this.goldChips -= cost;
        return true;
    }
    reward(wave, slot, amount) {
        const credited = this.credits[wave] ??= [];
        if (credited.includes(slot)) return false;
        credited.push(slot);
        this.gold += amount;
        return true;
    }
    // Only a completed wave makes its rewards available for a fresh farming cycle.
    complete(wave) { delete this.credits[wave]; }
}
