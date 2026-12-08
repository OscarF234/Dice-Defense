import { addStatus, hasStatus, strongestStatus } from './statuses.js';

export const DICE_DEBUFFS = Object.freeze({
    stun: { name: 'Stun', duration: 1.5, color: 0xffd56b, glyph: '!', values: { stunned: true }, description: 'Cannot attack for 1.5 seconds.' },
    slow: { name: 'Slow', duration: 4, color: 0x8dccff, glyph: 'S', values: { attackSpeedMultiplier: .7 }, description: 'Attacks 30% slower for 4 seconds.' },
    weaken: { name: 'Weaken', duration: 5, color: 0xe4a1f7, glyph: 'W', values: { damageMultiplier: .75 }, description: 'Deals 25% less damage for 5 seconds.' },
    scramble: { name: 'Scramble', duration: 4, color: 0xffa4d9, glyph: '?', values: { scrambled: true }, description: 'Target priorities are randomized for 4 seconds.' },
    misroll: { name: 'Misroll', duration: Infinity, color: 0xba9aff, glyph: '-1', values: { misroll: true, rollsRemaining: 3 }, description: 'Next 3 rolls lose 1, with a minimum result of 1.' },
    silence: { name: 'Silence', duration: 3, color: 0xc5c5e9, glyph: 'X', values: { silenced: true }, description: 'Special abilities stop for 3 seconds; basic attacks continue.' },
    obscure: { name: 'Obscure', duration: 4, color: 0x9ed4d6, glyph: '~', values: { rangeMultiplier: .75 }, description: 'Range is reduced 25% for 4 seconds.' },
    jam: { name: 'Jam', duration: 1.5, color: 0xffb06b, glyph: 'J', values: { jammed: true }, description: 'Next attack is delayed by 1.5 seconds.' },
    nullify: { name: 'Nullify', duration: 3, color: 0xae9ed7, glyph: '0', values: { auraDisabled: true }, description: 'Support aura is disabled for 3 seconds.' },
    corrupt: { name: 'Corrupt', duration: 5, color: 0x94d68f, glyph: 'C', values: { buffEffectiveness: .5 }, description: 'Incoming buff bonuses are halved for 5 seconds.' }
});
export function applyDiceDebuff(sim, source, hero, id) {
    const debuff = DICE_DEBUFFS[id];
    if (!debuff || !hero || hasStatus(hero, 'debuffProtected') || id === 'stun' && hero.controlImmunity > 0) return false;
    addStatus(hero, `enemy:${source.id}:debuff:${id}`, { ...debuff.values, debuff: id, sourceId: source.id,
        name: debuff.name, remaining: debuff.duration, duration: debuff.duration });
    if (id === 'stun') hero.controlImmunity = 6.5;
    if (id === 'jam') hero.cooldown = Math.max(0, hero.cooldown) + 1.5;
    if (id === 'nullify' || id === 'silence') for (const ally of sim.towers)
        for (const [key, status] of ally.statuses ?? []) if (status.diceSource === hero.id && (status.rosterAura || status.diceAura)) ally.statuses.delete(key);
    sim.emit('statusApplied', { x: hero.x, y: hero.y, sourceX: source.x, sourceY: source.y,
        name: debuff.name, debuff: id, color: debuff.color, targetId: hero.id });
    return true;
}
export function consumeMisroll(hero, roll) {
    let reduced = false;
    for (const [key, status] of hero.statuses ?? []) if (status.misroll && status.remaining > 0) {
        reduced = true;
        if (--status.rollsRemaining <= 0) hero.statuses.delete(key);
    }
    return Math.max(1, roll - (reduced ? 1 : 0));
}
export const abilitiesSuppressed = hero => hasStatus(hero, 'silenced');
export const auraSuppressed = hero => abilitiesSuppressed(hero) || hasStatus(hero, 'auraDisabled');
export const buffMultiplier = (hero, value) => 1 + (value - 1) * strongestStatus(hero, 'buffEffectiveness');
