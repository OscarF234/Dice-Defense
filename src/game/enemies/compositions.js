import { WAVES } from '../config.js';
import { ENEMY_ARCHETYPES } from './archetypes.js';
import { waveScaling } from './scaling.js';
import { CASINO_ENEMIES } from './casinoRoster.js';

export const WAVE_COMPOSITIONS = [
    { id: 'opening', name: 'Opening Hand', from: 1, types: ['chipling', 'rushToken', 'cardSwarm'] },
    { id: 'barriers', name: 'Barrier Rush', from: 20, types: ['ironChip', 'barrierDie', 'rushToken'] },
    { id: 'disruption', name: 'Trick Table', from: 55, types: ['stunImp', 'timeThief', 'grandJester', 'cardSwarm'] },
    { id: 'shuffle', name: 'Shuffled Deck', from: 75, types: ['shuffleKnight', 'grandJester', 'ironChip'] },
    { id: 'support', name: 'House Formation', from: 115, types: ['royalGuardian', 'darkMedic', 'stunImp', 'cardSwarm'] },
    { id: 'undead', name: 'Haunted Hand', from: 130, types: ['reanimator', 'ghostCard', 'silencePhantom'] },
    { id: 'chaos', name: 'High Stakes', from: 145, types: ['chaosOrb', 'fortuneBeast', 'cardMagician', 'corruptionWisp'] }
];
export const COMPOSITION_RULES = { bossEvery: 25, themedEvery: 3, legacyShareEvery: 4 };

export function enemyWaveDefinition(number) {
    const n = Math.max(0, number - 1);
    const baseCount = Math.min(WAVES.maxCount, WAVES.startingCount + Math.floor(n * WAVES.countPerWave));
    const interval = Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - n * WAVES.intervalDecay);
    const unlocked = CASINO_ENEMIES.filter(d => !d.boss && number >= d.unlockWave);
    const themes = WAVE_COMPOSITIONS.filter(c => number >= c.from);
    const theme = themes[Math.floor(number / COMPOSITION_RULES.themedEvery) % themes.length];
    const bosses = CASINO_ENEMIES.filter(d => d.boss && number >= d.unlockWave);
    const boss = number % COMPOSITION_RULES.bossEvery === 0 && bosses.length
        ? bosses[(number / COMPOSITION_RULES.bossEvery - 1) % CASINO_ENEMIES.filter(d => d.boss).length] : null;
    const introduced = unlocked.find(d => d.unlockWave === number);
    const roster = [];
    // A deterministic roster keeps retry reward slots stable and makes previews exact.
    for (let slot = 0; slot < baseCount; slot++) {
        let id;
        if (boss && slot === baseCount - 1) id = boss.id;
        else if (introduced && slot < 2) id = introduced.id;
        else if (slot % COMPOSITION_RULES.legacyShareEvery === 0) id = unlocked[(Math.floor(slot / COMPOSITION_RULES.legacyShareEvery) + number) % unlocked.length].id;
        else if (number % COMPOSITION_RULES.themedEvery === 0) {
            const pool = theme.types.filter(type => ENEMY_ARCHETYPES[type].unlockWave <= number);
            id = pool[(slot + number) % pool.length];
        } else {
            id = unlocked[(slot + number) % unlocked.length].id;
        }
        roster.push(id);
    }
    // Horde entries expand into actual groups. Bound all scheduled reward slots
    // to the existing save format's 90-slot limit and retain a boss at the end.
    const expanded = roster.flatMap(id => Array(ENEMY_ARCHETYPES[id].abilities.find(a => a.id === 'horde')?.groupSize ?? 1).fill(id));
    const scheduled = expanded.slice(0, WAVES.maxCount);
    if (introduced && !scheduled.includes(introduced.id)) scheduled[0] = introduced.id;
    if (boss) scheduled[scheduled.length - 1] = boss.id;
    const preview = [...new Set(scheduled)].map(id => ({ id, count: scheduled.filter(type => type === id).length }));
    return { number, count: scheduled.length, interval, scaling: waveScaling(number), roster: scheduled, preview,
        introduced: introduced?.id ?? null,
        composition: introduced ? `Introducing ${introduced.name}` : number % COMPOSITION_RULES.themedEvery === 0 ? theme.name : 'Mixed Host',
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
