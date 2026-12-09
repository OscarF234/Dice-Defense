// Only permanent upgrades belong to the collection. Attack counters, temporary
// buffs, targets, projectiles and wave-specific ability charge never do.
const copy = value => JSON.parse(JSON.stringify(value));
const fields = ['skills', 'diceSkills', 'diceBlackPaid', 'diceGoldPaid', 'equipment', 'patternWeapon'];

export function captureDiceProgress(hero) {
    const progress = { heroId: hero.definition.id, level: hero.level };
    if (hero.solarSkills) progress.skills = { ...hero.solarSkills,
        blackPaid: hero.solarBlackPaid ?? [], goldPaid: hero.solarGoldPaid ?? [] };
    for (const field of fields.filter(field => field !== 'skills'))
        if (hero[field] != null) progress[field] = hero[field];
    return copy(progress);
}

export function validStoredDie(id, raw, playable) {
    return playable.has(id) && raw && typeof raw === 'object' && !Array.isArray(raw)
        && raw.heroId === id && Number.isSafeInteger(raw.level) && raw.level >= 1 && raw.level <= 1000;
}

export function restoreStoredDice(raw, playable) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return new Map();
    return new Map(Object.entries(raw).filter(([id, progress]) => validStoredDie(id, progress, playable))
        .map(([id, progress]) => [id, copy(Object.fromEntries(['heroId', 'level', ...fields]
            .filter(field => progress[field] != null).map(field => [field, progress[field]])))]));
}

export function clearRemovedDieEffects(sim, id) {
    if (sim.attackFields) sim.attackFields = sim.attackFields.filter(f => f.owner !== id);
    sim.projectiles = sim.projectiles.filter(projectile => projectile.sourceHeroId !== id);
    for (const entity of [...sim.enemies, ...sim.towers]) {
        entity.solarBurns?.delete(id);
        entity.solarIllumination?.delete(id);
        entity.dicePoisons?.delete(id);
        entity.diceMagnetCooldowns?.delete(id);
        for (const [key, status] of entity.statuses ?? [])
            if (status.diceSource === id || status.sourceId === id) entity.statuses.delete(key);
    }
}
