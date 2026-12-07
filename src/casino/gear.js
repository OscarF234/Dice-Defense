import { GEAR_MAX_TIER, POKER_WEAPONS, SYMBOL_RUNES } from './equipment.js';

// Earned chests only. A first clear of wave 15, 30, ... grants seven items.
// Identical items merge 2:1; there is no failure chance or extra currency.
export const GEAR_RULES = Object.freeze({ chestEvery: 15, weaponsPerChest: 2,
    runesPerChest: 5, mergeCount: 2, maxTier: GEAR_MAX_TIER, farmRewardMultiplier: .72 });
const categories = { weapons: POKER_WEAPONS.slice(1), runes: SYMBOL_RUNES };
const validCounts = raw => Array.from({ length: GEAR_MAX_TIER }, (_, i) =>
    Number.isSafeInteger(raw?.[i]) && raw[i] > 0 ? Math.min(99999, raw[i]) : 0);

export function normalizeGearInventory(raw) {
    const inventory = { weapons: {}, runes: {}, claimedWaves: [] };
    for (const [category, items] of Object.entries(categories)) for (const item of items)
        inventory[category][item.id] = validCounts(raw?.[category]?.[item.id]);
    inventory.claimedWaves = [...new Set((Array.isArray(raw?.claimedWaves) ? raw.claimedWaves : []).filter(wave =>
        Number.isSafeInteger(wave) && wave > 0 && wave % GEAR_RULES.chestEvery === 0))].sort((a, b) => a - b);
    if (inventory.claimedWaves.includes(raw?.lastChest?.wave)) {
        const weapons = Array.isArray(raw.lastChest.weapons) ? raw.lastChest.weapons.filter(id => categories.weapons.some(item => item.id === id)) : [];
        const runes = Array.isArray(raw.lastChest.runes) ? raw.lastChest.runes.filter(id => categories.runes.some(item => item.id === id)) : [];
        if (weapons.length > 0 && weapons.length <= 3 && runes.length > 0 && runes.length <= 10)
            inventory.lastChest = { wave: raw.lastChest.wave, weapons, runes };
    }
    return inventory;
}
export const gearCount = (inventory, category, id, tier = 1) =>
    inventory?.[category]?.[id]?.[tier - 1] ?? 0;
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
// Wave-seeded draws keep a first-clear chest stable across restarts. The
// explicit counts and uniform pools are visible in the Gear menu.
export function chestDrops(wave, random = Math.random) {
    if (!Number.isSafeInteger(wave) || wave < 1 || wave % GEAR_RULES.chestEvery) return null;
    const draw = (category, count) => Array.from({ length: count }, () => {
        const pool = categories[category], value = Math.max(0, Math.min(.999999999, Number(random()) || 0));
        return pool[Math.floor(value * pool.length)].id;
    });
    return { weapons: draw('weapons', GEAR_RULES.weaponsPerChest),
        runes: draw('runes', GEAR_RULES.runesPerChest) };
}
export function grantChest(inventory, wave, random) {
    if (inventory.claimedWaves.includes(wave)) return null;
    const drops = chestDrops(wave, random);
    if (!drops) return null;
    for (const [category, ids] of Object.entries(drops)) for (const id of ids) inventory[category][id][0]++;
    inventory.claimedWaves.push(wave);
    inventory.claimedWaves.sort((a, b) => a - b);
    inventory.lastChest = { wave, ...drops };
    return drops;
}

export function installGearProgression(scene) {
    const sim = scene.sim;
    sim.gearInventory = normalizeGearInventory(scene.restoredProgress?.gearInventory);
    // Older saves stored purchases only on individual dice. Import each item
    // once so all past purchases remain useful in the shared Gear collection.
    if (!scene.restoredProgress?.gearInventory) for (const tower of scene.restoredProgress?.towers ?? []) {
        for (const index of tower.equipment?.ownedWeapons ?? []) {
            const item = POKER_WEAPONS[index];
            if (item && index > 0) sim.gearInventory.weapons[item.id][0]++;
        }
        for (const id of tower.equipment?.runes ?? []) if (sim.gearInventory.runes[id]) sim.gearInventory.runes[id][0]++;
    }
    const refresh = hero => {
        if (!hero?.equipment) return;
        const loadout = hero.equipment;
        for (let i = 1; i < POKER_WEAPONS.length; i++) if (bestGearTier(sim.gearInventory, 'weapons', POKER_WEAPONS[i].id)
            && !loadout.ownedWeapons.includes(i)) loadout.ownedWeapons.push(i);
        for (const rune of SYMBOL_RUNES) if (bestGearTier(sim.gearInventory, 'runes', rune.id)
            && !loadout.runes.includes(rune.id)) loadout.runes.push(rune.id);
        const weaponTier = bestGearTier(sim.gearInventory, 'weapons', POKER_WEAPONS[loadout.weapon].id);
        if (weaponTier > 1) loadout.weaponTier = weaponTier; else delete loadout.weaponTier;
        const tiers = Object.fromEntries(loadout.activeRunes.map(id =>
            [id, bestGearTier(sim.gearInventory, 'runes', id)]).filter(([, tier]) => tier > 1));
        if (Object.keys(tiers).length) loadout.runeTiers = tiers; else delete loadout.runeTiers;
        sim.refreshEquipment?.(hero);
    };
    const refreshAll = () => sim.towers.forEach(refresh);
    refreshAll();
    for (const method of ['place', 'deployHero']) if (sim[method]) {
        const previous = sim[method].bind(sim);
        sim[method] = (...args) => { const hero = previous(...args); refresh(hero); return hero; };
    }
    for (const [method, category] of [['buyPokerWeapon', 'weapons'], ['buySymbolRune', 'runes']]) {
        const previous = sim[method].bind(sim);
        sim[method] = (heroId, choice) => {
            const hero = sim.towers.find(h => h.id === heroId);
            const had = category === 'weapons' ? hero?.equipment?.ownedWeapons.includes(choice)
                : hero?.equipment?.runes.includes(choice);
            const result = previous(heroId, choice);
            if (!result) return false;
            const id = category === 'weapons' ? POKER_WEAPONS[choice]?.id : choice;
            if (!had && sim.gearInventory[category][id]) sim.gearInventory[category][id][0]++;
            refreshAll(); scene.persist?.(); scene.ui?.render();
            return true;
        };
    }
    const toggle = sim.toggleSymbolRune.bind(sim);
    sim.toggleSymbolRune = (...args) => { const result = toggle(...args); if (result) refreshAll(); return result; };
    sim.mergeGear = (category, id, tier) => {
        if (!['ready', 'intermission'].includes(sim.phase) || !mergeGear(sim.gearInventory, category, id, tier)) return false;
        refreshAll(); sim.notify(`${categories[category].find(item => item.id === id).name} merged to Tier ${tier + 1}!`);
        scene.persist?.(); scene.ui?.render(); return true;
    };
    sim.equipGear = (heroId, category, id) => {
        if (!bestGearTier(sim.gearInventory, category, id)) return false;
        const hero = sim.towers.find(h => h.id === heroId);
        if (!hero?.equipment) return false;
        refresh(hero);
        if (category === 'weapons') return sim.buyPokerWeapon(heroId, POKER_WEAPONS.findIndex(item => item.id === id));
        if (category === 'runes') return sim.toggleSymbolRune(heroId, id);
        return false;
    };
    const spawn = sim.spawnEnemy?.bind(sim);
    if (spawn) sim.spawnEnemy = (...args) => {
        const enemy = spawn(...args);
        if (enemy && sim.progression.mode === 'farm') enemy.reward = Math.ceil(enemy.reward * GEAR_RULES.farmRewardMultiplier);
        return enemy;
    };
    const finish = sim.finishWave.bind(sim);
    sim.finishWave = (...args) => {
        const wave = sim.wave, record = sim.progression.highestCleared;
        const result = finish(...args);
        if (wave > record && sim.progression.highestCleared >= wave) {
            // A fixed seed prevents reloading immediately before the clear to
            // reroll. The chest itself is persisted synchronously below.
            let seed = (wave * 2654435761) >>> 0;
            const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
            const drops = grantChest(sim.gearInventory, wave, random);
            if (drops) {
                refreshAll(); sim.notify(`Wave ${wave} chest! ${GEAR_RULES.weaponsPerChest} Tier 1 weapons and ${GEAR_RULES.runesPerChest} Tier 1 runes added to Gear.`);
                sim.emit('gearChest', { wave, drops }); scene.persist?.(); scene.ui?.render();
            }
        }
        return result;
    };
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => ({ ...snapshot(), gearInventory: normalizeGearInventory(sim.gearInventory) });
    return sim;
}
