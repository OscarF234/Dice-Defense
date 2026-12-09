// A die equips one poker hand and three of the six available symbols.
// Every paid hand doubles base damage before its situational specialty.
import { CRITICAL_RULES } from './criticals.js';
export const ACTIVE_RUNE_LIMIT = 3;
export const EQUIPMENT_PRICE_RULES = Object.freeze({ weaponBase: 3, weaponStep: 1, runeBase: 500,
    runeGrowth: 1.8, maxCost: 1e250 });
export const POKER_ATTACK_PATTERNS = Object.freeze({ pair: 'fragmentation', 'two-pair': 'surge',
    'three-kind': 'wave', straight: 'wave', flush: 'surge', 'full-house': 'fragmentation',
    'four-kind': 'wave', 'straight-flush': 'surge', 'royal-flush': 'fragmentation' });
const patternText = { surge: 'Every third hit creates a lingering elemental Surge field.',
    wave: 'Every third hit sends a damaging Wave along the path.',
    fragmentation: 'Every third hit splits into smaller projectiles aimed at nearby enemies.' };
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

export const SYMBOL_RUNES = Object.freeze([
    { id: 'cherry', name: 'Cherry', cost: EQUIPMENT_PRICE_RULES.runeBase, baseDamage: .02, description: '15% faster against fast or swarm enemies.',
        modifier: { traits: ['fast', 'swarm'], attackSpeedBonus: .15 } },
    { id: 'lemon', name: 'Lemon', cost: EQUIPMENT_PRICE_RULES.runeBase, baseDamage: .02, description: '12% more damage and 1.5s healing suppression against regenerating enemies.',
        modifier: { traits: ['regenerating'], damageBonus: .12, onHitStatus: { burning: true, name: 'Lemon scorch', remaining: 1.5 } } },
    { id: 'bell', name: 'Bell', cost: EQUIPMENT_PRICE_RULES.runeBase, baseDamage: .02, description: '25% more shield damage against shielded enemies.',
        modifier: { traits: ['shielded'], shieldDamageBonus: .25 } },
    { id: 'star', name: 'Star', cost: EQUIPMENT_PRICE_RULES.runeBase, baseDamage: .02, critChance: .03, description: '18% more damage against bosses. +3 percentage points of crit chance at Tier 1.',
        modifier: { traits: ['boss'], damageBonus: .18 } },
    { id: 'diamond', name: 'Diamond', cost: EQUIPMENT_PRICE_RULES.runeBase, baseDamage: .02, description: '15% more damage and 25% armor pierce against armored enemies.',
        modifier: { traits: ['armored'], damageBonus: .15, armorPiercing: .25 } },
    { id: 'seven', name: 'Seven', cost: EQUIPMENT_PRICE_RULES.runeBase, baseDamage: .02, critChance: .05, description: '20% more direct damage below 35% enemy HP. +5 percentage points of crit chance at Tier 1.',
        direct: 'execute', directBonus: .20 }
]);
const runeById = new Map(SYMBOL_RUNES.map(rune => [rune.id, rune]));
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
    const runes = Array.isArray(raw?.runes)
        ? [...new Set(raw.runes.filter(id => typeof id === 'string' && runeById.has(id)))].slice(0, 6) : [];
    const activeRunes = Array.isArray(raw?.activeRunes)
        ? [...new Set(raw.activeRunes.filter(id => runes.includes(id)))].slice(0, ACTIVE_RUNE_LIMIT)
        : runes.slice(0, ACTIVE_RUNE_LIMIT);
    const result = { weapon, ownedWeapons, runes, activeRunes };
    if (Number.isInteger(raw?.weaponTier) && raw.weaponTier > 1) result.weaponTier = Math.min(GEAR_MAX_TIER, raw.weaponTier);
    if (raw?.runeTiers && typeof raw.runeTiers === 'object') {
        const tiers = Object.fromEntries(Object.entries(raw.runeTiers).filter(([id, t]) =>
            runeById.has(id) && Number.isInteger(t) && t > 1).map(([id, t]) => [id, Math.min(GEAR_MAX_TIER, t)]));
        if (Object.keys(tiers).length) result.runeTiers = tiers;
    }
    return result;
}
export function equipmentPurchaseCost(raw, category, item) {
    const loadout = normalizeEquipment(raw);
    const count = category === 'weapons' ? Math.max(0, loadout.ownedWeapons.length - 1) : loadout.runes.length;
    if (category === 'weapons') return item.cost + EQUIPMENT_PRICE_RULES.weaponStep * count;
    return Math.round(Math.min(EQUIPMENT_PRICE_RULES.maxCost, item.cost * EQUIPMENT_PRICE_RULES.runeGrowth ** count));
}

export function equipmentDamageMultiplier(raw) {
    const loadout = normalizeEquipment(raw);
    return 1 + POKER_WEAPONS[loadout.weapon].baseDamage * gearTierFactor(loadout.weaponTier)
        + loadout.activeRunes.reduce((sum, id) => sum + runeById.get(id).baseDamage
            * gearTierFactor(loadout.runeTiers?.[id]), 0);
}

export function equipmentCritChance(raw) {
    const loadout = normalizeEquipment(raw), weapon = POKER_WEAPONS[loadout.weapon];
    const bonus = (weapon.critChance ?? 0) * gearTierFactor(loadout.weaponTier)
        + loadout.activeRunes.reduce((sum, id) => sum + (runeById.get(id).critChance ?? 0)
            * gearTierFactor(loadout.runeTiers?.[id]), 0);
    return Math.min(CRITICAL_RULES.maxChance, CRITICAL_RULES.baseChance + bonus);
}

export function equipmentCritDescription(item, tier = 1) {
    if (!item.critChance) return item.description;
    const amount = Math.round(item.critChance * gearTierFactor(tier) * 1000) / 10;
    return `${item.description} At Tier ${tier}: +${amount} percentage points to normal-hit crit chance, against all enemies. Total chance is capped at ${CRITICAL_RULES.maxChance * 100}%.`;
}

export function equipmentModifiers(raw) {
    const loadout = normalizeEquipment(raw), weapon = POKER_WEAPONS[loadout.weapon];
    return [
        ...(weapon.modifier ? [{ id: 'poker:' + weapon.id, ...scaleModifier(weapon.modifier, loadout.weaponTier) }] : []),
        ...loadout.activeRunes.flatMap(id => runeById.get(id).modifier
            ? [{ id: 'symbol:' + id, ...scaleModifier(runeById.get(id).modifier, loadout.runeTiers?.[id]) }] : [])
    ];
}

export function equipmentDirectMultiplier(raw, enemy, pathLength, kind = 'projectile') {
    if (['burn', 'trail', 'poison'].includes(kind)) return 1;
    const loadout = normalizeEquipment(raw), weapon = POKER_WEAPONS[loadout.weapon];
    let bonus = weapon.direct === 'late' && pathLength > 0 && enemy.progress >= pathLength * 2 / 3
        ? weapon.directBonus * gearTierFactor(loadout.weaponTier) : 0;
    if (loadout.activeRunes.includes('seven') && enemy.maxHP > 0 && enemy.hp / enemy.maxHP <= .35)
        bonus += runeById.get('seven').directBonus * gearTierFactor(loadout.runeTiers?.seven);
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
    sim.buySymbolRune = (id, symbolId) => {
        const hero = equipped(id), rune = runeById.get(symbolId);
        if (!hero || !rune || hero.equipment.runes.includes(symbolId) || hero.equipment.runes.length >= 6
            || !sim.economy.spend(equipmentPurchaseCost(hero.equipment, 'runes', rune))) return false;
        hero.equipment.runes.push(symbolId);
        if (hero.equipment.activeRunes.length < ACTIVE_RUNE_LIMIT) hero.equipment.activeRunes.push(symbolId);
        refresh(hero);
        sim.notify(rune.name + ' acquired. ' + rune.description);
        scene.persist?.(); scene.ui?.render();
        return true;
    };
    sim.toggleSymbolRune = (id, symbolId) => {
        const hero = equipped(id);
        if (!hero || !hero.equipment.runes.includes(symbolId)) return false;
        const active = hero.equipment.activeRunes;
        if (active.includes(symbolId)) active.splice(active.indexOf(symbolId), 1);
        else if (active.length < ACTIVE_RUNE_LIMIT) active.push(symbolId);
        else return false;
        refresh(hero);
        sim.notify(runeById.get(symbolId).name + (active.includes(symbolId) ? ' equipped.' : ' unequipped.'));
        scene.persist?.(); scene.ui?.render();
        return true;
    };
    return sim;
}
