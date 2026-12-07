import { WAVES } from '../config.js';
import { ENEMY_ARCHETYPES } from './archetypes.js';
import { waveScaling } from './scaling.js';

export const WAVE_COMPOSITIONS = [
    { id: 'meadowHost', name: 'Meadow Host', from: 1, types: ['slime', 'satyr'] },
    { id: 'coinRush', name: 'Coin Rush', from: 32, types: ['coinScarab', 'satyr', 'goblin'] },
    { id: 'shieldedRush', name: 'Shielded Rush', from: 60, types: ['shieldGuardian', 'satyr'] },
    { id: 'mirrorCourt', name: 'Mirror Court', from: 85, types: ['mirrorWisp', 'shieldGuardian', 'phantom'] },
    { id: 'bannerMarch', name: 'Banner March', from: 175, types: ['bannerSquire', 'goblin', 'darkPriest'] },
    { id: 'regeneratingFormation', name: 'Regenerating Formation', from: 240, types: ['troll', 'darkPriest', 'aegisBearer'] },
    { id: 'rookWall', name: 'Rook Wall', from: 290, types: ['rookSentinel', 'stoneGolem', 'aegisBearer'] },
    { id: 'undeadProcession', name: 'Undead Procession', from: 380, types: ['phantom', 'cursedSpirit', 'necromancer'] },
    { id: 'armoredAdvance', name: 'Armored Advance', from: 240, types: ['stoneGolem', 'minotaur', 'aegisBearer'] }
];
export const COMPOSITION_RULES = { bossEvery: 25, themedEvery: 3, legacyShareEvery: 4 };

export function enemyWaveDefinition(number) {
    const n = Math.max(0, number - 1);
    const baseCount = Math.min(WAVES.maxCount, WAVES.startingCount + Math.floor(n * WAVES.countPerWave));
    const interval = Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - n * WAVES.intervalDecay);
    const unlocked = Object.values(ENEMY_ARCHETYPES).filter(d => !d.boss && number >= d.unlockWave);
    const themes = WAVE_COMPOSITIONS.filter(c => number >= c.from);
    const theme = themes[Math.floor(number / COMPOSITION_RULES.themedEvery) % themes.length];
    const bosses = Object.values(ENEMY_ARCHETYPES).filter(d => d.boss && number >= d.unlockWave);
    const boss = number % COMPOSITION_RULES.bossEvery === 0 && bosses.length
        ? bosses[(number / COMPOSITION_RULES.bossEvery - 1) % bosses.length] : null;
    const roster = [];
    // A deterministic roster keeps retry reward slots stable and makes previews exact.
    for (let slot = 0; slot < baseCount; slot++) {
        let id;
        if (boss && slot === baseCount - 1) id = boss.id;
        else if (number < 21) id = number >= 4 && (slot + 1) % WAVES.fastEvery === 0 ? 'satyr' : 'slime';
        else if (slot % COMPOSITION_RULES.legacyShareEvery === 0) id = unlocked[(Math.floor(slot / COMPOSITION_RULES.legacyShareEvery) + number) % unlocked.length].id;
        else if (number % COMPOSITION_RULES.themedEvery === 0) {
            const pool = theme.types.filter(type => ENEMY_ARCHETYPES[type].unlockWave <= number);
            id = pool[(slot + number) % pool.length];
        } else {
            id = unlocked[(slot + number) % unlocked.length].id;
        }
        roster.push(id);
    }
    // Goblin entries expand into actual groups. Bound all scheduled reward slots
    // to the existing save format's 90-slot limit and retain a boss at the end.
    const expanded = roster.flatMap(id => Array(ENEMY_ARCHETYPES[id].abilities.find(a => a.id === 'horde')?.groupSize ?? 1).fill(id));
    const scheduled = expanded.slice(0, WAVES.maxCount);
    if (boss) scheduled[scheduled.length - 1] = boss.id;
    const preview = [...new Set(scheduled)].map(id => ({ id, count: scheduled.filter(type => type === id).length }));
    return { number, count: scheduled.length, interval, scaling: waveScaling(number), roster: scheduled, preview,
        composition: number % COMPOSITION_RULES.themedEvery === 0 ? theme.name : 'Mixed Host',
        typeAt: slot => scheduled[slot],
        intervalAt: slot => interval * (ENEMY_ARCHETYPES[scheduled[slot]]?.abilities.find(a => a.id === 'horde')?.spawnIntervalMultiplier ?? 1) };
}

export class EnemyWaveManager {
    start(number) { this.definition = enemyWaveDefinition(number); this.spawned = 0; this.clock = 0; this.escaped = 0; }
    update(dt, spawn) {
        this.clock -= dt;
        while (this.spawned < this.definition.count && this.clock <= 0) {
            const slot = this.spawned++;
            spawn(slot, this.definition.typeAt(slot), this.definition.scaling);
            this.clock += this.definition.intervalAt(slot);
        }
    }
    remaining(alive) { return this.definition.count - this.spawned + alive; }
    complete(alive) { return this.spawned === this.definition.count && alive === 0; }
}
