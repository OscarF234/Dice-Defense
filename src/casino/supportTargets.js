import { ROSTER_100 } from './roster100.js';

const roster = new Map(ROSTER_100.map(die => [die.id, die]));
const targeted = new Set(['Jade Dragon', 'Warden', 'Haste', 'Scope', 'Amplifier', 'Catalyst',
    'Conductor', 'Harmony', 'Relay', 'Tempo', 'Coupon', 'Cashback', 'Oracle']);

export function usesSupportTarget(hero) {
    if (!hero) return false;
    if (hero.definition.id === 'support') return true;
    if (hero.definition.id === 'hyperion') return ['radiantBlessing', 'eternalDawn']
        .some(id => hero.solarSkills?.purchased?.includes(id));
    const die = roster.get(hero.definition.id);
    return !!die && (targeted.has(die.name) || die.category === 6
        || die.category === 2 && (hero.diceSkills?.tier ?? 0) >= 2);
}

export const buffsDie = (source, target) => source !== target && source?.supportTargetId === target?.id;
export const supportTargets = (sim, source) => sim.towers.filter(target => buffsDie(source, target));
export const supportSources = (sim, target) => sim.towers.filter(source => buffsDie(source, target));

function clearBuffs(sim, sourceId) {
    for (const hero of sim.towers) for (const [key, status] of hero.statuses ?? [])
        if (status.diceSource === sourceId && (status.rosterAura || status.diceAura || key.startsWith('skill:'))) hero.statuses.delete(key);
}

export function installSupportTargets(scene) {
    const sim = scene.sim;
    const saved = new Map((scene.restoredProgress?.towers ?? []).map(hero => [hero.id, hero.supportTargetId]));
    for (const hero of sim.towers) {
        const id = saved.get(hero.id);
        if (Number.isSafeInteger(id) && id !== hero.id && sim.towers.some(target => target.id === id)) hero.supportTargetId = id;
    }
    sim.setSupportTarget = (sourceId, targetId) => {
        const source = sim.towers.find(hero => hero.id === sourceId);
        const target = sim.towers.find(hero => hero.id === targetId);
        if (!usesSupportTarget(source) || targetId != null && (!target || target === source)) return false;
        clearBuffs(sim, sourceId);
        source.supportTargetId = target?.id ?? null;
        sim.notify(target ? `${source.definition.name} now supports ${target.definition.name}.` : 'Buff target cleared.');
        scene.persist?.(); scene.ui?.render();
        return true;
    };
    const remove = sim.removeHero.bind(sim);
    sim.removeHero = id => {
        const hero = remove(id);
        if (hero) for (const source of sim.towers) if (source.supportTargetId === id) {
            clearBuffs(sim, source.id); source.supportTargetId = null;
        }
        return hero;
    };
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => {
        const save = snapshot();
        for (const raw of save.towers) {
            const source = sim.towers.find(hero => hero.id === raw.id);
            const target = supportTargets(sim, source)[0];
            if (target) raw.supportTargetId = target.id;
        }
        return save;
    };
}
