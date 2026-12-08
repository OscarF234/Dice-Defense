// Additive chance, multiplicative damage. Guaranteed critical abilities already
// provide their own damage multiplier and never receive this bonus twice.
export const CRITICAL_RULES = Object.freeze({ baseChance: .05, multiplier: 2, maxChance: .75 });

export function installCasinoCriticals(scene) {
    if (scene.casinoCriticalsInstalled) return;
    scene.casinoCriticalsInstalled = true;
    const sim = scene.sim, impact = sim.impact.bind(sim);
    sim.rollCritical ??= () => Math.random();
    sim.impact = projectile => {
        const source = sim.towers.find(hero => hero.id === projectile.sourceHeroId);
        if (source && projectile.target?.alive && !projectile.normalCritResolved) {
            projectile.normalCritResolved = true;
            const guaranteed = projectile.rouletteFace === 0
                || source.definition.id === 'luck' && projectile.burst;
            if (guaranteed || projectile.critical) projectile.critical = true;
            else {
                const stats = projectile.stats;
                const chance = Math.max(0, Math.min(CRITICAL_RULES.maxChance,
                    stats.critChance ?? source.stats().critChance ?? CRITICAL_RULES.baseChance));
                if (sim.rollCritical() < chance) {
                    projectile.critical = true;
                    projectile.stats = { ...stats, damage: stats.damage * CRITICAL_RULES.multiplier };
                }
            }
        }
        return impact(projectile);
    };
}
