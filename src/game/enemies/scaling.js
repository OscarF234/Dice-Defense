import { WAVES } from '../config.js';
import { ENEMY_RULES } from './archetypes.js';

export const ENEMY_SCALING = { baseHP: 36, baseSpeed: 54, baseGold: 9, rewardMultiplier: 1, maxNumber: 1e250, lateFromWave: 100, lateHPGrowth: 1.185 };
const power = (base, exponent) => Math.exp(Math.min(Math.log(ENEMY_SCALING.maxNumber), Math.max(0, exponent) * Math.log(base)));
export function waveScaling(wave) {
    const n = Math.max(0, Math.floor(wave) - 1);
    // Keep the early curve, then match long-term affordable level growth. This
    // avoids requiring exponentially more Farm repetitions forever.
    const early = Math.min(n, ENEMY_SCALING.lateFromWave - 1), late = n - early;
    return { hp: Math.min(ENEMY_SCALING.maxNumber, power(WAVES.hpGrowth, early) * power(ENEMY_SCALING.lateHPGrowth, late)), speed: Math.min(WAVES.maxSpeedMultiplier, 1 + n * WAVES.speedGrowth), reward: power(WAVES.rewardGrowth, n) };
}
export function scaledEnemyStats(definition, scaling) {
    return {
        maxHP: Math.min(ENEMY_SCALING.maxNumber, ENEMY_SCALING.baseHP * scaling.hp * definition.hpMultiplier * (definition.boss ? ENEMY_RULES.bossMultiplier : 1)),
        speed: ENEMY_SCALING.baseSpeed * scaling.speed * definition.speedMultiplier,
        reward: Math.round(Math.min(ENEMY_SCALING.maxNumber, ENEMY_SCALING.baseGold * scaling.reward * definition.goldMultiplier * ENEMY_SCALING.rewardMultiplier))
    };
}
