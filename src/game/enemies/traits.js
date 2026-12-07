// Traits classify enemies; behavior is declared separately in archetypes.js.
export const ENEMY_TRAITS = Object.freeze(Object.fromEntries([
    ['normal', 'Normal', 'No special classification'], ['armored', 'Armored', 'Physical protection'],
    ['fast', 'Fast', 'High movement speed'], ['swarm', 'Swarm', 'Arrives in groups'],
    ['regenerating', 'Regenerating', 'Can recover health'], ['shielded', 'Shielded', 'Damage-absorbing barrier'],
    ['flying', 'Flying', 'Flies along the existing path'], ['undead', 'Undead', 'Undead or spirit'],
    ['beast', 'Beast', 'Animalistic creature'], ['magical', 'Magical', 'Supernatural creature'],
    ['support', 'Support', 'Enhances nearby enemies'], ['ethereal', 'Ethereal', 'Spirit-like defenses'],
    ['summoner', 'Summoner', 'Creates additional enemies'], ['boss', 'Boss', 'Major encounter']
].map(([id, name, description]) => [id, Object.freeze({ id, name, description })])));

export const hasTrait = (enemy, trait) => enemy.traits?.includes(trait) ?? false;
export const matchesTraits = (enemy, traits = []) => traits.length === 0 || traits.some(trait => hasTrait(enemy, trait));

// Matching modifiers with distinct IDs add their bonuses, capped at +300%.
// A modifier matching two traits still contributes only once. Multiplicative
// stacking can be selected here without changing any hero or enemy code.
export const TRAIT_RULES = { stacking: 'additive', maxDamageBonus: 3, maxAttackSpeedBonus: 2 };

export function matchingModifiers(enemy, modifiers = []) {
    const unique = new Map();
    for (const modifier of modifiers) {
        if (!modifier || !matchesTraits(enemy, modifier.traits)) continue;
        const key = modifier.id ?? modifier;
        if (!unique.has(key)) unique.set(key, modifier);
    }
    return [...unique.values()];
}

export function traitMultiplier(enemy, modifiers, field = 'damageBonus') {
    const values = matchingModifiers(enemy, modifiers).map(m => Math.max(-.95, Number(m[field]) || 0));
    const value = TRAIT_RULES.stacking === 'multiplicative'
        ? values.reduce((product, bonus) => product * (1 + bonus), 1)
        : 1 + values.reduce((sum, bonus) => sum + bonus, 0);
    const cap = field === 'attackSpeedBonus' ? TRAIT_RULES.maxAttackSpeedBonus : TRAIT_RULES.maxDamageBonus;
    return Math.max(.05, Math.min(1 + cap, value));
}
