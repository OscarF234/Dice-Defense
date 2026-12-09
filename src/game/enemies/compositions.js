import { WAVES } from '../config.js';
import { ENEMY_ARCHETYPES } from './archetypes.js';
import { waveScaling } from './scaling.js';
import { CASINO_ENEMIES } from './casinoRoster.js';

// Templates describe a challenge, not individual wave HP. All participants use
// the same exponential wave curve; enemy quantity stays bounded at late waves.
export const WAVE_COMPOSITIONS = [
    { id: 'opening', name: 'Opening Hand', from: 1, types: ['chipling', 'rushToken'], purpose: 'Cover the bends and catch the runners.' },
    { id: 'armored', name: 'Armored March', from: 15, types: ['ironChip', 'chipling'], purpose: 'Armor penetration and focused fire.' },
    { id: 'shielded', name: 'Shielded Rush', from: 20, types: ['barrierDie', 'rushToken'], purpose: 'Break barriers before the runners arrive.' },
    { id: 'regrowth', name: 'Regenerating Horde', from: 25, types: ['regrowthSlime', 'darkMedic', 'chipling'], purpose: 'Burns suppress healing; focus the medic.' },
    { id: 'swarm', name: 'Swarm Assault', from: 10, countMultiplier: 1.25, types: ['cardSwarm', 'splitterDie'], purpose: 'Area attacks and multiple-target coverage.' },
    { id: 'disruption', name: 'Disruption Wave', from: 45, types: ['stunImp', 'timeThief', 'silencePhantom'], purpose: 'Spread the defense and protect key dice.' },
    { id: 'reinforced', name: 'Reinforced Formation', from: 115, types: ['ironChip', 'royalGuardian', 'darkMedic'], purpose: 'Prioritize support behind the armor.' },
    { id: 'mixed', name: 'Mixed Assault', from: 35, types: ['wingedJoker', 'barrierDie', 'rushToken', 'ghostCard'], purpose: 'Balance shield breaking, air coverage and control.' },
    { id: 'undead', name: 'Undead Procession', from: 130, types: ['ghostCard', 'reanimator', 'silencePhantom'], purpose: 'Disrupt summoners and cover phased enemies.' },
    { id: 'adaptive', name: 'House Advantage', from: 145, types: ['chaosOrb', 'fortuneBeast', 'cardMagician'], purpose: 'Mix damage types and suppress regeneration.' }
];
export const COMPOSITION_RULES = { bossEvery: 25, themedEvery: 1, legacyShareEvery: 6,
    maxCount: 36, startingCount: 7, countPerWave: .24, groupSize: 4,
    interval: 1.05, minInterval: .78, groupPause: 2.4, swarmInterval: .64,
    budgetCompensationCap: 4, hpBudgetExponent: .75 };

export function enemyWaveDefinition(number) {
    number = Math.max(1, Math.floor(number));
    const n = number - 1, rules = COMPOSITION_RULES;
    const oldCount = Math.min(WAVES.maxCount, WAVES.startingCount + Math.floor(n * WAVES.countPerWave));
    const referenceCount = rules.startingCount + Math.floor(n * rules.countPerWave);
    const interval = Math.max(rules.minInterval, rules.interval - n * .0015);
    const unlocked = CASINO_ENEMIES.filter(d => !d.boss && number >= d.unlockWave);
    const themes = WAVE_COMPOSITIONS.filter(c => number >= c.from);
    const theme = themes[(number - 1) % themes.length];
    const pool = theme.types.filter(id => ENEMY_ARCHETYPES[id]?.unlockWave <= number);
    const count = Math.min(rules.maxCount, Math.ceil(referenceCount * (theme.countMultiplier ?? 1)));
    const frontline = pool.filter(id => !ENEMY_ARCHETYPES[id].traits.includes('support'));
    const support = pool.filter(id => ENEMY_ARCHETYPES[id].traits.includes('support'));
    const eligible = CASINO_ENEMIES.filter(d => d.boss && number >= d.unlockWave);
    const boss = number % rules.bossEvery === 0 ? eligible[(number / rules.bossEvery - 1) % eligible.length] : null;
    const introduced = unlocked.find(d => d.unlockWave === number);
    const scheduled = [], sections = [], intervals = [];
    // Four-enemy formations make the challenge legible. The rear member is a
    // support when available, with a breathing gap before the next formation.
    for (let start = 0, group = 0; start < count; start += rules.groupSize, group++) {
        const end = Math.min(count, start + rules.groupSize);
        sections.push({ name: group === 0 ? 'Scouts' : end === count ? boss ? 'Boss escort' : 'Final formation' : 'Main formation', start, end });
        for (let slot = start; slot < end; slot++) {
            const fighters = frontline.length ? frontline : pool;
            let id = fighters[(group + (slot - start >= 2 ? 1 : 0)) % fighters.length];
            if (group === 0 && slot - start < 2) id = slot === 0 || number < 5 ? 'chipling' : 'rushToken';
            if (group > 0 && slot === end - 1 && support.length) id = support[(group - 1) % support.length];
            if (slot > 0 && slot % rules.legacyShareEvery === 0) id = unlocked[(number + group) % unlocked.length].id;
            if (introduced && slot === 1) id = introduced.id;
            if (boss && slot === count - 1) id = boss.id;
            scheduled.push(id);
            intervals.push(slot === end - 1 ? rules.groupPause : ENEMY_ARCHETYPES[id].traits.includes('swarm') ? rules.swarmInterval : interval);
        }
    }
    const budget = Math.min(rules.budgetCompensationCap, Math.max(1, oldCount / count));
    const scaling = waveScaling(number);
    scaling.hp *= budget ** rules.hpBudgetExponent; scaling.reward *= budget;
    const preview = [...new Set(scheduled)].map(id => ({ id, count: scheduled.filter(type => type === id).length }));
    return { number, count, interval, scaling, roster: scheduled, preview, sections, boss: boss?.id ?? null,
        purpose: theme.purpose, budget, introduced: introduced?.id ?? null,
        composition: theme.name, typeAt: slot => scheduled[slot], intervalAt: slot => intervals[slot] };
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
