import { GEAR_MAX_TIER, POKER_WEAPONS } from './equipment.js';

export const GEAR_RULES = Object.freeze({ mergeCount: 2, maxTier: GEAR_MAX_TIER, farmRewardMultiplier: .72 });
const categories = { weapons: POKER_WEAPONS.slice(1) };
const validCounts = raw => Array.from({ length: GEAR_MAX_TIER }, (_, i) =>
    Number.isSafeInteger(raw?.[i]) && raw[i] > 0 ? Math.min(99999, raw[i]) : 0);

export function normalizeGearInventory(raw) {
    const inventory = { weapons: {} };
    for (const item of categories.weapons) inventory.weapons[item.id] = validCounts(raw?.weapons?.[item.id]);
    // Convert old symbol stock into pattern gear instead of discarding it.
    const patternHands = categories.weapons;
    for (const [legacyId, tiers] of Object.entries(raw?.runes ?? {})) {
        const slot = [...legacyId].reduce((sum, char) => sum + char.charCodeAt(0), 0) % patternHands.length;
        const target = inventory.weapons[patternHands[slot].id];
        validCounts(tiers).forEach((count, index) => { target[index] = Math.min(99999, target[index] + count); });
    }
    return inventory;
}
export const gearCount = (inventory, category, id, tier = 1) => inventory?.[category]?.[id]?.[tier - 1] ?? 0;
export function bestGearTier(inventory, category, id) {
    const counts = inventory?.[category]?.[id] ?? [];
    for (let i = GEAR_MAX_TIER - 1; i >= 0; i--) if (counts[i] > 0) return i + 1;
    return 0;
}
export function mergeGear(inventory, category, id, tier) {
    if (!categories[category]?.some(item => item.id === id) || !Number.isInteger(tier)
        || tier < 1 || tier >= GEAR_MAX_TIER || gearCount(inventory, category, id, tier) < GEAR_RULES.mergeCount) return false;
    inventory[category][id][tier - 1] -= GEAR_RULES.mergeCount;
    inventory[category][id][tier]++;
    return true;
}
export function installGearProgression(scene) {
    const sim = scene.sim;
    sim.gearInventory = normalizeGearInventory(scene.restoredProgress?.gearInventory);
    if (!scene.restoredProgress?.gearInventory) for (const tower of scene.restoredProgress?.towers ?? []) {
        for (const index of tower.equipment?.ownedWeapons ?? []) {
            const item = POKER_WEAPONS[index];
            if (item && index > 0) sim.gearInventory.weapons[item.id][(index === tower.equipment.weapon
                ? Math.max(1, tower.equipment.weaponTier ?? 1) : 1) - 1]++;
        }
    }
    const refresh = hero => {
        if (!hero?.equipment) return;
        for (let i = 1; i < POKER_WEAPONS.length; i++) {
            const tier = bestGearTier(sim.gearInventory, 'weapons', POKER_WEAPONS[i].id);
            if (tier && !hero.equipment.ownedWeapons.includes(i)) hero.equipment.ownedWeapons.push(i);
        }
        const weaponTier = bestGearTier(sim.gearInventory, 'weapons', POKER_WEAPONS[hero.equipment.weapon].id);
        if (weaponTier) hero.equipment.weaponTier = weaponTier;
        sim.refreshEquipment?.(hero);
    };
    const refreshAll = () => sim.towers.forEach(refresh);
    refreshAll();
    for (const method of ['place', 'deployHero']) if (sim[method]) {
        const previous = sim[method].bind(sim);
        sim[method] = (...args) => { const hero = previous(...args); refresh(hero); return hero; };
    }
    const buy = sim.buyPokerWeapon.bind(sim);
    sim.buyPokerWeapon = (heroId, index) => {
        const hero = sim.towers.find(h => h.id === heroId), wasOwned = hero?.equipment?.ownedWeapons.includes(index);
        const result = buy(heroId, index);
        if (result && !wasOwned) {
            const item = POKER_WEAPONS[index];
            if (item && sim.gearInventory.weapons[item.id]) sim.gearInventory.weapons[item.id][0]++;
            refreshAll(); scene.persist?.(); scene.ui?.render();
        }
        return result;
    };
    sim.mergeGear = (category, id, tier) => {
        if (!['ready', 'intermission'].includes(sim.phase) || !mergeGear(sim.gearInventory, category, id, tier)) return false;
        refreshAll(); sim.notify(`${categories[category].find(item => item.id === id).name} merged to Tier ${tier + 1}!`);
        scene.persist?.(); scene.ui?.render(); return true;
    };
    sim.equipGear = (heroId, category, id) => {
        if (category !== 'weapons' || !bestGearTier(sim.gearInventory, category, id)) return false;
        const hero = sim.towers.find(h => h.id === heroId);
        if (!hero?.equipment) return false;
        refresh(hero);
        const equipped = sim.buyPokerWeapon(heroId, POKER_WEAPONS.findIndex(item => item.id === id));
        if (equipped) refresh(hero);
        return equipped;
    };
    const spawn = sim.spawnEnemy?.bind(sim);
    if (spawn) sim.spawnEnemy = (...args) => {
        const enemy = spawn(...args);
        if (enemy && sim.progression.mode === 'farm') enemy.reward = Math.ceil(enemy.reward * GEAR_RULES.farmRewardMultiplier);
        return enemy;
    };
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => ({ ...snapshot(), gearInventory: normalizeGearInventory(sim.gearInventory) });
    return sim;
}
