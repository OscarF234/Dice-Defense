import { hasTrait } from '../enemies/traits.js';
export const TARGET_MODES = ['first', 'last', 'highestHP', 'lowestHP', 'fastest', 'armored', 'flying', 'trait'];
export function selectTarget(hero, enemies, range, mode = hero.targetMode ?? 'first', trait = hero.targetTrait) {
    const candidates = enemies.filter(e => e.alive && Math.hypot(e.x - hero.x, e.y - hero.y) <= range);
    const score = e => mode === 'last' ? -e.progress : mode === 'highestHP' ? e.hp : mode === 'lowestHP' ? -e.hp
        : mode === 'fastest' ? e.speed : mode === 'armored' ? +hasTrait(e, 'armored') : mode === 'flying' ? +hasTrait(e, 'flying')
            : mode === 'trait' ? +hasTrait(e, trait) : e.progress;
    return candidates.reduce((best, e) => !best || score(e) > score(best) || score(e) === score(best) && e.progress > best.progress ? e : best, null);
}
