import { Projectile } from '../game/entities/Projectile.js';
import { addStatus } from '../game/combat/statuses.js';

// Secondary deliveries enter damage exactly once and never re-enter the normal
// impact/skill/weapon trigger chain. Trait defenses and shields still apply.
export function applyContactStatus(sim, hero, enemy, strength = 1) {
    if (!enemy.alive) return;
    const id = hero.definition.id;
    const fire = id === 'hyperion' || id.includes('flame') || ['fire', 'phoenix', 'solar'].includes(id);
    const frost = id.includes('frost') || id === 'ice';
    const poison = id.includes('venom') || ['spore', 'mushroom', 'serpent', 'thorn'].includes(id);
    if (id === 'hyperion') sim.applySolarBurn?.(hero, enemy);
    else if (fire)
        addStatus(enemy, `delivery:${hero.id}:burn`, { name: 'Afterburn', burning: true, rosterDot: hero.stats().damage * .08 * strength,
            dotKind: 'burn', dotType: 'fire', diceSource: hero.id, sourceId: hero.id, remaining: 1.8 });
    if (frost) {
        const key = `roster:${hero.id}:Slowed`, old = enemy.statuses?.get(key);
        addStatus(enemy, key, { name: 'Slowed', moveSpeedMultiplier: Math.min(old?.moveSpeedMultiplier ?? 1, enemy.definition.boss ? .8 : .75),
            diceSource: hero.id, sourceId: hero.id, remaining: 1.2 });
    }
    if (poison) {
        const key = `roster:${hero.id}:Poisoned`, old = enemy.statuses?.get(key);
        addStatus(enemy, key, { name: 'Poisoned', rosterDot: Math.max(old?.rosterDot ?? 0, hero.stats().damage * .06 * strength),
            dotKind: 'poison', dotType: 'magical', diceSource: hero.id, sourceId: hero.id, remaining: 1.8 });
    }
    // Roster-specific non-damaging contact effects are added by the roster
    // layer; they never re-enter the main attack/skill/weapon trigger chain.
    sim.applyPatternContactEffect?.(hero, enemy);
}
export function secondaryHit(sim, hero, enemy, amount, kind = 'secondary') {
    const result = sim.damage(enemy, amount, { sourceHeroId: hero.id, damageType: hero.definition.damageType, kind, secondary: true });
    if (result?.hit) applyContactStatus(sim, hero, enemy);
    return result;
}
export function launchSecondary(sim, hero, origin, target, ratio, kind = 'skill') {
    if (!target?.alive || sim.projectiles.length >= 180) return null;
    const projectile = new Projectile(sim.nextId++, hero, target, { ...hero.stats(), damage: hero.stats().damage * ratio,
        splashRadius: 0, splashRatio: 0, burstMultiplier: 1 }, false);
    Object.assign(projectile, { x: origin.x, y: origin.y, sourceHeroId: hero.id, secondaryAttack: kind,
        normalCritResolved: true, critical: false, speed: 350 });
    sim.projectiles.push(projectile); return projectile;
}
