import { isCoreDie } from './casino/coreRoster.js';
import { loadSave } from './game/systems/Save.js';
import { DICE_CATALOG, ROSTER_CATALOG } from './casino/diceDefinitions.js';
import { RARITIES } from './casino/roster100.js';

export const GOLD_CHIP_RULES = Object.freeze({ rewardEvery: 10, rewardAmount: 5, ticketCost: 4 });

// Fire Die remains the free starter. Legacy dice stay playable in old saves,
// while draws use the numbered 100-die collection.
export const SUMMONABLE_HEROES = ROSTER_CATALOG.filter(d => isCoreDie(d.id));
export const PLAYABLE_HEROES = Object.freeze([...DICE_CATALOG, ...ROSTER_CATALOG]);
export const DEFAULT_SUMMON_COST = 1;

export function goldChipRewardForWave(wave) {
    if (!Number.isSafeInteger(wave) || wave < 1) return 0;
    return wave % GOLD_CHIP_RULES.rewardEvery === 0 ? GOLD_CHIP_RULES.rewardAmount : 0;
}

export function installScrollProgression(scene, catalog = SUMMONABLE_HEROES) {
    const sim = scene.sim;
    let saved = scene.restoredProgress ?? null;
    if (!saved) try { saved = loadSave(localStorage); } catch { /* Local storage is optional. */ }
    sim.summonScrolls = Number.isSafeInteger(saved?.summonScrolls) && saved.summonScrolls >= 0 ? saved.summonScrolls : 0;
    sim.summonedHeroIds = Array.isArray(saved?.summonedHeroIds)
        ? [...new Set(saved.summonedHeroIds.filter(id => typeof id === 'string' && id.length <= 80))]
        : [];
    const unowned = () => catalog.filter(entry => !sim.summonedHeroIds.includes(entry.id));
    sim.buySummonTicket = () => {
        if (!unowned().length || !sim.economy.spendGoldChips(GOLD_CHIP_RULES.ticketCost)) return false;
        sim.summonScrolls++;
        sim.notify(`Ticket purchased for ${GOLD_CHIP_RULES.ticketCost} gold chips.`);
        scene.persist?.(); scene.ui?.render();
        return true;
    };
    const weight = entry => RARITIES[entry.rarity]?.weight ?? 1;
    sim.drawOdds = () => {
        const remaining = unowned(), total = remaining.reduce((sum, entry) => sum + weight(entry), 0);
        return { remaining: remaining.length, rarity: Object.fromEntries(Object.keys(RARITIES).map(rarity => [rarity,
            total ? remaining.filter(entry => entry.rarity === rarity).reduce((sum, entry) => sum + weight(entry), 0) / total : 0])) };
    };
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
    // Weighted rarity draw from unowned dice; one ticket always unlocks a new
    // die, and the UI shows the current probability of each rarity.
    sim.summonRandomHero = (random = Math.random) => {
        const remaining = unowned();
        if (!remaining.length || sim.summonScrolls < 1) return null;
        const value = Number(random());
        if (!Number.isFinite(value)) return null;
        const total = remaining.reduce((sum, entry) => sum + weight(entry), 0);
        let cursor = Math.min(.999999999999, Math.max(0, value)) * total;
        const hero = remaining.find(entry => (cursor -= weight(entry)) < 0) ?? remaining.at(-1);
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
            const reward = goldChipRewardForWave(wave);
            if (reward) {
                sim.economy.goldChips += reward;
                sim.notify(`First clear of wave ${wave}: +${reward} gold chips!`);
                sim.emit('goldChipReward', { wave, amount: reward });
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
