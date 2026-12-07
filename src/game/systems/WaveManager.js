import { WAVES } from '../config.js';

export function waveDefinition(number) {
    const n = number - 1;
    return {
        number, count: Math.min(WAVES.maxCount, WAVES.startingCount + Math.floor(n * WAVES.countPerWave)),
        interval: Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - n * WAVES.intervalDecay),
        scaling: { hp: WAVES.hpGrowth ** n, speed: Math.min(WAVES.maxSpeedMultiplier, 1 + n * WAVES.speedGrowth), reward: WAVES.rewardGrowth ** n },
        typeAt: slot => number >= WAVES.fastFromWave && (slot + 1) % WAVES.fastEvery === 0 ? 'fast' : 'normal'
    };
}

export class WaveManager {
    start(number) {
        this.definition = waveDefinition(number);
        this.spawned = 0;
        this.clock = 0;
        this.escaped = 0;
    }
    update(dt, spawn) {
        this.clock -= dt;
        while (this.spawned < this.definition.count && this.clock <= 0) {
            const slot = this.spawned++;
            spawn(slot, this.definition.typeAt(slot), this.definition.scaling);
            this.clock += this.definition.interval;
        }
    }
    remaining(alive) { return this.definition.count - this.spawned + alive; }
    complete(alive) { return this.spawned === this.definition.count && alive === 0; }
}
