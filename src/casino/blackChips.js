import { ENEMY_ARCHETYPES } from '../game/enemies/archetypes.js';
export const validBossKillKey = key => {
    const match = /^(\d+):([A-Za-z][A-Za-z0-9]*)$/.exec(key);
    return !!match && Number.isSafeInteger(Number(match[1])) && Number(match[1]) > 0 && !!ENEMY_ARCHETYPES[match[2]]?.boss;
};
// Boss chips are an earned, finite replay reward for each 25-wave encounter.
// Values and skill gates are kept together so progression can be tuned here.
export const BLACK_CHIP_RULES = Object.freeze({
    bossEvery: 25,
    firstReward: 8,
    rewardPerMilestone: 4,
    diceCosts: [2, 5, 11, 18, 28],
    diceLevels: [3, 7, 12, 17, 23],
    fireCosts: [2, 4, 7, 12, 20],
    fireLevels: [2, 5, 8, 12, 17]
});
const raritySkillScale = { Common: [1, 0], Rare: [1.5, 1], Epic: [2, 2], Legendary: [3, 3], Mythic: [4, 5] };
export const diceSkillCost = (hero, index) => Math.ceil(BLACK_CHIP_RULES.diceCosts[index]
    * (raritySkillScale[hero?.definition?.rarity]?.[0] ?? 1));
export const diceSkillLevel = (hero, index) => BLACK_CHIP_RULES.diceLevels[index]
    + (raritySkillScale[hero?.definition?.rarity]?.[1] ?? 0);

export const bossChipReward = (wave, priorKills) => {
    if (!Number.isSafeInteger(wave) || wave < BLACK_CHIP_RULES.bossEvery
        || wave % BLACK_CHIP_RULES.bossEvery || !Number.isSafeInteger(priorKills) || priorKills < 0) return 0;
    const base = BLACK_CHIP_RULES.firstReward
        + (wave / BLACK_CHIP_RULES.bossEvery - 1) * BLACK_CHIP_RULES.rewardPerMilestone;
    return Math.floor(base / 2 ** Math.min(priorKills, 1024));
};

export function installBlackChips(scene) {
    const sim = scene.sim, saved = scene.restoredProgress;
    const valid = saved?.blackChips;
    sim.economy.blackChips = Number.isSafeInteger(valid) && valid >= 0 ? valid : 0;
    sim.economy.bossKills = Object.create(null);
    for (const [key, value] of Object.entries(saved?.bossKills ?? {})) {
        if (validBossKillKey(key)
            && Number.isSafeInteger(value) && value >= 0) sim.economy.bossKills[key] = value;
    }
    sim.economy.spendBlackChips = amount => {
        if (!Number.isSafeInteger(amount) || amount < 0 || sim.economy.blackChips < amount) return false;
        sim.economy.blackChips -= amount;
        return true;
    };
    const damage = sim.damage.bind(sim);
    sim.damage = (enemy, amount, context) => {
        const wasAlive = enemy.alive;
        const result = damage(enemy, amount, context);
        if (wasAlive && !enemy.alive && enemy.definition?.boss && !enemy.generated
            && sim.wave % BLACK_CHIP_RULES.bossEvery === 0) {
            const key = `${sim.wave}:${enemy.definition.id}`;
            const prior = sim.economy.bossKills[key] ?? 0;
            const reward = bossChipReward(sim.wave, prior);
            sim.economy.bossKills[key] = prior + 1;
            sim.economy.blackChips += reward;
            if (reward) sim.emit('blackChipReward', { x: enemy.x, y: enemy.y, amount: reward });
            scene.persist?.();
        }
        return result;
    };
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => ({ ...snapshot(), blackChips: sim.economy.blackChips,
        bossKills: { ...sim.economy.bossKills } });
}
