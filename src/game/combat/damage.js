import { ENEMY_RULES } from '../enemies/archetypes.js';
import { matchingModifiers, traitMultiplier } from '../enemies/traits.js';
import { strongestStatus } from './statuses.js';

export const DAMAGE_TYPES = ['physical', 'magical', 'fire', 'true'];

// Exactly one passage through this function per hit. No mutation of attack stats.
// Order: ability amount -> trait bonuses -> resistance/armor -> shield -> HP.
export function resolveDamage(enemy, amount, context = {}, source = null) {
    if (!enemy.alive || !Number.isFinite(amount) || amount <= 0) return { applied: 0, absorbed: 0, hit: false };
    if (context.groundEffect && enemy.traits?.includes('flying')) return { applied: 0, absorbed: 0, hit: false, evaded: true };
    const damageType = context.damageType ?? 'magical';
    const modifiers = [...(source?.definition?.combatModifiers ?? []), ...(source?.combatModifiers ?? []), ...(context.modifiers ?? [])];
    let damage = amount * (context.abilityMultiplier ?? 1) * traitMultiplier(enemy, modifiers);
    if (context.kind === 'burn') damage *= traitMultiplier(enemy, modifiers, 'burnBonus');
    const matched = matchingModifiers(enemy, modifiers);
    const piercing = Math.min(1, Math.max(0, (context.armorPiercing ?? 0) + matched.reduce((sum, m) => sum + (m.armorPiercing ?? 0), 0)));
    if (!context.ignoreDefenses) {
        const armor = enemy.definition?.abilities.find(a => a.id === 'armor')?.physicalReduction
            ?? (enemy.traits?.includes('armored') ? ENEMY_RULES.maxDamageReduction : 0);
        if (damageType === 'physical' && enemy.traits?.includes('armored') && piercing <= 0)
            return { applied: 0, absorbed: 0, hit: false, evaded: true, blocked: 'armor', damageType };
        if (damageType === 'physical') damage *= 1 - Math.min(ENEMY_RULES.maxDamageReduction, armor * (1 - piercing));
        const adaptive = enemy.abilityState?.adaptive;
        const resistance = ((enemy.definition?.resistances?.[damageType] ?? 0)
            + (adaptive?.type === damageType ? adaptive.resistance ?? 0 : 0))
            * (1 - Math.max(0, Math.min(1, context.resistancePiercing ?? 0)));
        if (damageType !== 'true') damage *= 1 - Math.min(ENEMY_RULES.maxDamageReduction, resistance);
        const phase = strongestStatus(enemy, 'damageReduction', 0, 'max');
        if (context.kind === 'projectile') damage *= 1 - strongestStatus(enemy, 'projectileReduction', 0, 'max');
        const auraValues = [...(enemy.statuses?.values() ?? [])].filter(s => s.remaining > 0 && s.formationReduction).map(s => s.formationReduction);
        const aura = ENEMY_RULES.auraStacking === 'additive' ? Math.min(ENEMY_RULES.auraReductionCap, auraValues.reduce((a, b) => a + b, 0)) : Math.max(0, ...auraValues);
        damage *= 1 - Math.min(ENEMY_RULES.maxDamageReduction, phase);
        damage *= 1 - Math.min(ENEMY_RULES.maxDamageReduction, aura);
    }
    damage = Math.max(0, damage);
    const shieldMultiplier = traitMultiplier(enemy, modifiers, 'shieldDamageBonus');
    let left = damage * shieldMultiplier, absorbed = 0;
    // Temporary shields expire independently of an enemy's native barrier.
    const temporary = [...(enemy.statuses?.values() ?? [])].filter(s => s.remaining > 0 && s.shield > 0)
        .sort((a, b) => b.shield - a.shield)[0];
    if (temporary) { const blocked = Math.min(temporary.shield, left); temporary.shield -= blocked; absorbed += blocked; left -= blocked; }
    const native = Math.min(enemy.shield ?? 0, left); absorbed += native;
    enemy.shield = Math.max(0, (enemy.shield ?? 0) - native);
    const applied = Math.min(enemy.hp, Math.max(0, damage - absorbed / shieldMultiplier));
    enemy.hp = Math.max(0, enemy.hp - applied);
    enemy.hitFlash = .12;
    return { hit: true, applied, absorbed, damageType, beforeDefenses: amount, sourceHeroId: source?.id };
}
