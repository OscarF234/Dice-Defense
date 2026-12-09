import { CORE_ROSTER_VERSION, conversionTarget, isCoreDie } from './coreRoster.js';
import { ROSTER_100 } from './roster100.js';
import { DICE_LEVEL_BALANCE as LEVEL } from './rosterBalance.js';
import { diceSkillCost } from './blackChips.js';
import { normalizeGearInventory } from './gear.js';
import { normalizeEquipment, POKER_WEAPONS } from './equipment.js';

const ceiling = 1e250;
export function levelInvestment(level) {
    let amount = 0;
    for (let i = 1; i < Math.min(1000, level); i++) amount = Math.min(ceiling, amount + Math.ceil(LEVEL.cost * LEVEL.costGrowth ** (i - 1)));
    return amount;
}
// Idempotent and non-destructive: keep complete original records in the archive,
// carry the strongest numerical level into each family, refund duplicate levels
// and retired skill purchases. Existing core skills/equipment are retained.
export function migrateRosterSave(input) {
    if (!input || input.rosterVersion >= CORE_ROSTER_VERSION) return input;
    const save = structuredClone(input), records = [...(save.towers ?? []), ...Object.values(save.storedDice ?? {})];
    const archive = { ...(save.rosterArchive ?? {}) }, grouped = new Map();
    let goldRefund = 0, blackRefund = 0;
    for (const raw of records) {
        const id = raw.heroId ?? 'hyperion', target = conversionTarget(id);
        if (!target) continue;
        const list = grouped.get(target) ?? [];
        list.push({ ...raw, heroId: id }); grouped.set(target, list);
        if (!isCoreDie(id)) {
            archive[id] = structuredClone(raw);
            const die = ROSTER_100.find(d => d.id === id);
            const proxy = { definition: { rarity: die?.rarity } };
            for (const i of new Set(raw.diceBlackPaid ?? [])) if (Number.isInteger(i) && i >= 0 && i < 3) blackRefund += diceSkillCost(proxy, i);
            for (const i of new Set(raw.diceGoldPaid ?? (raw.diceBlackPaid ? [] : Array.from({ length: Math.min(3, raw.diceSkills?.tier ?? 0) }, (_, i) => i))))
                if (Number.isInteger(i) && i >= 0 && i < 3) goldRefund += 150 * 2.2 ** i;
        }
    }
    // Older saves kept gear on individual dice. Move every purchased item into
    // the shared collection before consolidating those dice, including tiers.
    if (!save.gearInventory) {
        const inventory = normalizeGearInventory(null);
        for (const raw of records) if (raw.equipment) {
            const loadout = normalizeEquipment(raw.equipment);
            for (const i of loadout.ownedWeapons.filter(i => i > 0)) {
                const tier = i === loadout.weapon ? loadout.weaponTier ?? 1 : 1;
                inventory.weapons[POKER_WEAPONS[i].id][tier - 1]++;
            }
            for (const id of loadout.runes) inventory.runes[id][(loadout.runeTiers?.[id] ?? 1) - 1]++;
        }
        save.gearInventory = inventory;
    }
    const towers = [], storedDice = {}, instanceMap = new Map();
    for (const [target, list] of grouped) {
        const best = [...list].sort((a, b) => b.level - a.level)[0];
        const core = list.find(r => r.heroId === target);
        const position = list.find(r => Number.isSafeInteger(r.id));
        const result = { ...(core ?? best), heroId: target, level: best.level };
        if (list.some(raw => raw.equipment)) {
            const loadouts = list.map(raw => normalizeEquipment(raw.equipment));
            result.equipment = normalizeEquipment({ ...normalizeEquipment((core ?? best).equipment),
                ownedWeapons: [...new Set(loadouts.flatMap(l => l.ownedWeapons))],
                runes: [...new Set(loadouts.flatMap(l => l.runes))] });
        }
        if (!core) {
            delete result.diceSkills; delete result.diceBlackPaid; delete result.diceGoldPaid;
            if (target !== 'hyperion') delete result.skills;
        }
        goldRefund = Math.min(ceiling, goldRefund + list.reduce((sum, r) => Math.min(ceiling, sum + levelInvestment(r.level)), 0) - levelInvestment(best.level));
        if (position) {
            towers.push({ ...result, id: position.id, slotId: position.slotId, x: position.x, y: position.y });
            for (const raw of list) if (raw.id) instanceMap.set(raw.id, position.id);
        }
        else storedDice[target] = result;
    }
    for (const raw of towers) if (raw.supportTargetId) raw.supportTargetId = instanceMap.get(raw.supportTargetId) ?? null;
    save.towers = towers; save.storedDice = storedDice;
    save.summonedHeroIds = [...new Set((save.summonedHeroIds ?? []).map(conversionTarget).filter(id => id && id !== 'hyperion'))];
    for (const id of grouped.keys()) if (id !== 'hyperion' && !save.summonedHeroIds.includes(id)) save.summonedHeroIds.push(id);
    save.gold = Math.min(ceiling, save.gold + Math.max(0, goldRefund));
    save.blackChips = Math.min(Number.MAX_SAFE_INTEGER, (save.blackChips ?? 0) + blackRefund);
    save.rosterArchive = archive; save.rosterVersion = CORE_ROSTER_VERSION;
    save.rosterMigration = { goldRefund: Math.max(0, goldRefund), blackRefund, converted: Object.keys(archive).length };
    return save;
}
