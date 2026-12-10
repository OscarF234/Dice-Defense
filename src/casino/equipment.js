// A die equips one poker hand. Each paid hand doubles base damage and grants
// the hand's attack pattern; High Card keeps the basic shot.
import { CRITICAL_RULES } from './criticals.js';
// Each attack-pattern hand is a permanent unlock with a flat Gold Chip price.
export const EQUIPMENT_PRICE_RULES = Object.freeze({ weaponBase: 20, weaponStep: 0 });
export const POKER_ATTACK_PATTERNS = Object.freeze({ pair: 'fragmentation', 'two-pair': 'ricochet',
    'three-kind': 'blast', straight: 'wave', flush: 'surge', 'full-house': 'barrage',
    'four-kind': 'echo', 'straight-flush': 'piercing', 'royal-flush': 'aftershock' });
const patternText = { surge: 'Every third hit creates a pulsing Surge field.',
    wave: 'Every third hit sends a damaging Wave along the path.',
    fragmentation: 'Every third hit splits into smaller projectiles aimed at nearby enemies.',
    ricochet: 'Every third hit throws a random-number card in one of the four suits; it ricochets between nearby enemies.',
    blast: 'Every third hit detonates a growing blast around its target.',
    barrage: 'Every third hit calls a rapid volley onto nearby enemies.',
    echo: 'Every third hit repeats as a delayed phantom strike.',
    piercing: 'Every third hit sends a glowing slot-machine 7 down the enemy route.',
    aftershock: 'Every third hit creates a heavy double aftershock.' };
export const POKER_WEAPONS = Object.freeze([
    { id: 'high-card', name: 'High Card', cost: 0, baseDamage: 0, description: 'No specialty.' },
    { id: 'pair', name: 'Pair', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, description: '20% faster against fast or swarm enemies.',
        modifier: { traits: ['fast', 'swarm'], attackSpeedBonus: .20 } },
    { id: 'two-pair', name: 'Two Pair', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, description: '30% more shield damage against shielded enemies.',
        modifier: { traits: ['shielded'], shieldDamageBonus: .30 } },
    { id: 'three-kind', name: 'Three of a Kind', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, description: '25% more damage and 25% armor pierce against armored enemies.',
        modifier: { traits: ['armored'], damageBonus: .25, armorPiercing: .25 } },
    { id: 'straight', name: 'Straight', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, critChance: .04, description: '25% more direct damage in the final third of the path. +4 percentage points of crit chance at Tier 1.',
        direct: 'late', directBonus: .25 },
    { id: 'flush', name: 'Flush', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, description: '25% more damage against flying or ethereal enemies.',
        modifier: { traits: ['flying', 'ethereal'], damageBonus: .25 } },
    { id: 'full-house', name: 'Full House', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, description: '25% more damage against support or summoner enemies.',
        modifier: { traits: ['support', 'summoner'], damageBonus: .25 } },
    { id: 'four-kind', name: 'Four of a Kind', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, description: '25% more damage against bosses.',
        modifier: { traits: ['boss'], damageBonus: .25 } },
    { id: 'straight-flush', name: 'Straight Flush', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, description: '25% more damage against regenerating or undead enemies.',
        modifier: { traits: ['regenerating', 'undead'], damageBonus: .25 } },
    { id: 'royal-flush', name: 'Royal Flush', cost: EQUIPMENT_PRICE_RULES.weaponBase, baseDamage: 1, critChance: .08, description: '16% more damage and 8% faster attacks against magical enemies. +8 percentage points of crit chance at Tier 1.',
        modifier: { traits: ['magical'], damageBonus: .16, attackSpeedBonus: .08 } }
].map(weapon => ({ ...weapon, attackPattern: POKER_ATTACK_PATTERNS[weapon.id] ?? null,
    description: weapon.description + (POKER_ATTACK_PATTERNS[weapon.id] ? ' ' + patternText[POKER_ATTACK_PATTERNS[weapon.id]] : '') })));

export const GEAR_MAX_TIER = 6;
export const gearTierFactor = tier => 1.55 ** (Math.max(1, Math.min(GEAR_MAX_TIER, tier || 1)) - 1);
const scaleModifier = (modifier, tier) => Object.fromEntries(Object.entries(modifier).map(([key, value]) =>
    [key, ['damageBonus', 'attackSpeedBonus', 'shieldDamageBonus', 'armorPiercing', 'burnBonus'].includes(key)
        ? value * gearTierFactor(tier) : key === 'onHitStatus' && value?.remaining
            ? { ...value, remaining: value.remaining * gearTierFactor(tier) } : value]));

export function normalizeEquipment(raw) {
    const weapon = Number.isInteger(raw?.weapon) && raw.weapon >= 0 && raw.weapon < POKER_WEAPONS.length ? raw.weapon : 0;
    // Old saves bought weapons in order. Preserve everything they already paid for.
    const ownedWeapons = Array.isArray(raw?.ownedWeapons)
        ? [...new Set([0, ...raw.ownedWeapons.filter(i => Number.isInteger(i) && i >= 0 && i < POKER_WEAPONS.length), weapon])]
        : Array.from({ length: weapon + 1 }, (_, i) => i);
    const result = { weapon, ownedWeapons };
    if (Number.isInteger(raw?.weaponTier) && raw.weaponTier > 1) result.weaponTier = Math.min(GEAR_MAX_TIER, raw.weaponTier);
    return result;
}
export function equipmentPurchaseCost(raw, category, item) {
    const loadout = normalizeEquipment(raw);
    if (category !== 'weapons') return Infinity;
    return item.cost + EQUIPMENT_PRICE_RULES.weaponStep * Math.max(0, loadout.ownedWeapons.length - 1);
}

export function equipmentDamageMultiplier(raw) {
    const loadout = normalizeEquipment(raw);
    return 1 + POKER_WEAPONS[loadout.weapon].baseDamage * gearTierFactor(loadout.weaponTier);
}

export function equipmentCritChance(raw) {
    const loadout = normalizeEquipment(raw), weapon = POKER_WEAPONS[loadout.weapon];
    const bonus = (weapon.critChance ?? 0) * gearTierFactor(loadout.weaponTier);
    return Math.min(CRITICAL_RULES.maxChance, CRITICAL_RULES.baseChance + bonus);
}

export function equipmentCritDescription(item, tier = 1) {
    if (!item.critChance) return item.description;
    const amount = Math.round(item.critChance * gearTierFactor(tier) * 1000) / 10;
    return `${item.description} At Tier ${tier}: +${amount} percentage points to normal-hit crit chance, against all enemies. Total chance is capped at ${CRITICAL_RULES.maxChance * 100}%.`;
}

export function equipmentModifiers(raw) {
    const loadout = normalizeEquipment(raw), weapon = POKER_WEAPONS[loadout.weapon];
    return weapon.modifier ? [{ id: 'poker:' + weapon.id, ...scaleModifier(weapon.modifier, loadout.weaponTier) }] : [];
}

export function equipmentDirectMultiplier(raw, enemy, pathLength, kind = 'projectile') {
    if (['burn', 'trail', 'poison'].includes(kind)) return 1;
    const loadout = normalizeEquipment(raw), weapon = POKER_WEAPONS[loadout.weapon];
    let bonus = weapon.direct === 'late' && pathLength > 0 && enemy.progress >= pathLength * 2 / 3
        ? weapon.directBonus * gearTierFactor(loadout.weaponTier) : 0;
    return 1 + bonus;
}

export function installCasinoEquipment(scene) {
    const sim = scene.sim, prepared = new WeakSet(), innateModifiers = new WeakMap();
    const saved = new Map((scene.restoredProgress?.towers ?? []).map(tower => [tower.id, tower.equipment]));
    const refresh = hero => {
        hero.combatModifiers = [...(innateModifiers.get(hero) ?? []), ...equipmentModifiers(hero.equipment)];
        sim.refreshAttackPattern?.(hero);
    };
    sim.refreshEquipment = refresh;
    const prepare = hero => {
        if (!hero || prepared.has(hero)) return hero;
        prepared.add(hero);
        innateModifiers.set(hero, [...(hero.combatModifiers ?? [])]);
        hero.equipment = normalizeEquipment(hero.storedProgress?.equipment ?? saved.get(hero.id) ?? hero.equipment);
        const stats = hero.stats.bind(hero);
        hero.stats = level => {
            const current = stats(level);
            current.damage *= equipmentDamageMultiplier(hero.equipment);
            current.critChance = equipmentCritChance(hero.equipment);
            current.critMultiplier = CRITICAL_RULES.multiplier;
            return current;
        };
        refresh(hero);
        return hero;
    };
    sim.towers.forEach(prepare);
    for (const name of ['place', 'deployHero']) if (sim[name]) {
        const previous = sim[name].bind(sim);
        sim[name] = (...args) => prepare(previous(...args));
    }
    const damage = sim.damage.bind(sim);
    sim.damage = (enemy, amount, context = {}) => {
        const merged = { ...sim.damageContext, ...context };
        const source = sim.towers.find(hero => hero.id === merged.sourceHeroId);
        const multiplier = source ? equipmentDirectMultiplier(source.equipment, enemy, sim.path?.length ?? 0, merged.kind) : 1;
        return damage(enemy, amount * multiplier, context);
    };
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => {
        const data = snapshot();
        return { ...data, towers: data.towers.map(tower => ({
            ...tower, equipment: normalizeEquipment(sim.towers.find(hero => hero.id === tower.id)?.equipment)
        })) };
    };
    const equipped = id => sim.towers.find(hero => hero.id === id && hero.equipment);
    sim.buyPokerWeapon = (id, index) => {
        const hero = equipped(id);
        if (!hero) return false;
        const choice = index ?? POKER_WEAPONS.findIndex((_, i) => i > 0 && !hero.equipment.ownedWeapons.includes(i));
        const weapon = POKER_WEAPONS[choice];
        if (!weapon || choice === hero.equipment.weapon) return false;
        if (!hero.equipment.ownedWeapons.includes(choice)) {
            if (!sim.economy.spendGoldChips(equipmentPurchaseCost(hero.equipment, 'weapons', weapon))) return false;
            hero.equipment.ownedWeapons.push(choice);
        }
        hero.equipment.weapon = choice;
        refresh(hero);
        sim.notify(weapon.name + ' equipped. ' + weapon.description);
        scene.persist?.(); scene.ui?.render();
        return true;
    };
    return sim;
}
