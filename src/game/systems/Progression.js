import { GAME } from '../config.js';

export class Progression {
    constructor(saved = {}) {
        this.highestReached = saved.highestReached ?? 0;
        this.highestCleared = saved.highestCleared ?? 0;
        this.mode = saved.mode === 'farm' ? 'farm' : 'push';
        this.farmWave = this.clampFarm(saved.farmWave ?? 1);
    }
    clampFarm(wave) { return Math.max(1, Math.min(Math.floor(wave) || 1, Math.max(1, this.highestCleared))); }
    safeWave() { return this.clampFarm(this.highestCleared - GAME.farm.safetyOffset); }
    get nextPush() { return this.highestCleared + 1; }
    get nextWave() { return this.mode === 'push' ? this.nextPush : this.farmWave; }
    enterFarm(wave = this.safeWave()) { this.mode = 'farm'; this.farmWave = this.clampFarm(wave); }
    fallback() { this.farmWave = this.clampFarm(this.farmWave - GAME.farm.fallbackStep); }
    clear(wave) { this.highestCleared = Math.max(this.highestCleared, wave); }
}
