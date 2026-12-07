import { loadSave } from './game/systems/Save.js';
import { DICE_CATALOG } from './casino/diceDefinitions.js';

// Both milestones apply when a wave is divisible by 10 and 25 (50, 100, ...).
export const SCROLL_REWARDS = Object.freeze({
    minorEvery: 10,
    minorAmount: 1,
    majorEvery: 25,
    majorAmount: 10
});

// Fire Die is the free starter. Other dice use the shared catalog.
export const SUMMONABLE_HEROES = Object.freeze(DICE_CATALOG);
export const DEFAULT_SUMMON_COST = 1;

export function scrollRewardForWave(wave) {
    if (!Number.isSafeInteger(wave) || wave < 1) return 0;
    return (wave % SCROLL_REWARDS.minorEvery === 0 ? SCROLL_REWARDS.minorAmount : 0)
        + (wave % SCROLL_REWARDS.majorEvery === 0 ? SCROLL_REWARDS.majorAmount : 0);
}

export function installScrollProgression(scene, catalog = SUMMONABLE_HEROES) {
    const sim = scene.sim;
    let saved = scene.restoredProgress ?? null;
    if (!saved) try { saved = loadSave(localStorage); } catch { /* Local storage is optional. */ }
    sim.summonScrolls = Number.isSafeInteger(saved?.summonScrolls) && saved.summonScrolls >= 0 ? saved.summonScrolls : 0;
    sim.summonedHeroIds = Array.isArray(saved?.summonedHeroIds)
        ? [...new Set(saved.summonedHeroIds.filter(id => typeof id === 'string' && id.length <= 80))]
        : [];
    sim.summonHero = id => {
        const hero = catalog.find(entry => entry.id === id);
        const cost = hero?.scrollCost ?? DEFAULT_SUMMON_COST;
        if (!hero || !Number.isSafeInteger(cost) || cost < 1 || sim.summonedHeroIds.includes(id) || sim.summonScrolls < cost) return false;
        sim.summonScrolls -= cost;
        sim.summonedHeroIds.push(id);
        sim.notify(`${hero.name} joined your roster!`);
        sim.emit('heroSummoned', { id });
        scene.persist?.();
        return true;
    };
    // Uniform draw from dice the player has not obtained. One earned ticket
    // always yields a new die; all odds are visible in the collection UI.
    sim.summonRandomHero = (random = Math.random) => {
        const remaining = catalog.filter(entry => !sim.summonedHeroIds.includes(entry.id));
        if (!remaining.length || sim.summonScrolls < 1) return null;
        const value = Number(random());
        if (!Number.isFinite(value)) return null;
        const hero = remaining[Math.min(remaining.length - 1, Math.max(0, Math.floor(value * remaining.length)))];
        sim.summonScrolls--;
        sim.summonedHeroIds.push(hero.id);
        sim.notify(`${hero.name} joined your roster!`);
        sim.emit('heroSummoned', { id: hero.id });
        scene.persist?.();
        return hero;
    };

    const originalFinishWave = sim.finishWave.bind(sim);
    sim.finishWave = () => {
        const wave = sim.wave;
        const previousRecord = sim.progression.highestCleared;
        const result = originalFinishWave();
        if (wave > previousRecord && sim.progression.highestCleared >= wave) {
            const reward = scrollRewardForWave(wave);
            if (reward) {
                sim.summonScrolls += reward;
                sim.notify(`First clear of wave ${wave}: +${reward} summon scroll${reward === 1 ? '' : 's'}!`);
                sim.emit('scrollReward', { wave, amount: reward });
                scene.persist?.();
            }
        }
        return result;
    };

    const originalSnapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => ({ ...originalSnapshot(), summonScrolls: sim.summonScrolls,
        summonedHeroIds: [...sim.summonedHeroIds] });

    return sim;
}
