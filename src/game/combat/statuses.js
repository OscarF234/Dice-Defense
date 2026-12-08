// Source-keyed entries refresh rather than accumulate. No timers or listeners.
export function addStatus(entity, key, effect) {
    entity.statuses ??= new Map();
    const previous = entity.statuses.get(key);
    entity.statuses.set(key, { ...effect, remaining: Math.max(previous?.remaining ?? 0, effect.remaining) });
}
export function tickStatuses(entity, dt) {
    if (entity.controlImmunity > 0) entity.controlImmunity = Math.max(0, entity.controlImmunity - dt);
    if (!entity.statuses) return;
    for (const [key, effect] of entity.statuses) {
        effect.remaining -= dt;
        if (effect.remaining <= 0) entity.statuses.delete(key);
    }
}
export function strongestStatus(entity, field, fallback = 1, mode = 'min') {
    let value = fallback;
    for (const effect of entity?.statuses?.values() ?? []) {
        if (effect.remaining > 0 && Number.isFinite(effect[field])) value = Math[mode](value, effect[field]);
    }
    return value;
}
export const hasStatus = (entity, field) => [...(entity?.statuses?.values() ?? [])].some(e => e.remaining > 0 && e[field]);
export const isBurning = enemy => hasStatus(enemy, 'burning') || [...(enemy.solarBurns?.values() ?? [])].some(b => b.remaining > 0);
export function removeSourceEffects(sim, sourceId) {
    for (const entity of [...sim.towers, ...sim.enemies]) {
        for (const [key, status] of entity.statuses ?? []) if (status.sourceId === sourceId) entity.statuses.delete(key);
    }
}
