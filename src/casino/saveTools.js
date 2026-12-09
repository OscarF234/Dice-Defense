import { Path } from '../game/core/Path.js';
import { mapForBattlefieldLayout, validBattlefieldLayout } from '../battlefieldLayout.js';
import { createChessGrid, savedGridSize } from '../chessGrid.js';
import { restoreWeaponCollection } from './attackWeapons.js';
import { GAME, MAP, HYPERION } from '../game/config.js';
import { PLAYABLE_HEROES } from '../scrollProgression.js';
import { validBossKillKey } from './blackChips.js';
import { validStoredDie } from './diceProgress.js';

export const SAVE_FILE_FORMAT = 'dice-defense-save';
export const SAVE_KEYS = Object.freeze([GAME.saveKey, `${GAME.saveKey}.buildable-altars`]);
export const MAX_IMPORT_BYTES = 2_000_000;
const playable = new Set([HYPERION.id, ...PLAYABLE_HEROES.map(die => die.id)]);
const invalid = message => ({ ok: false, error: message });

export function exportSaveText(snapshot) {
    return JSON.stringify({ format: SAVE_FILE_FORMAT, exportVersion: 1,
        exportedAt: new Date().toISOString(), save: snapshot }, null, 2);
}

export function validateImportedSave(text, tiles) {
    if (typeof text !== 'string' || !text.trim() || text.length > MAX_IMPORT_BYTES)
        return invalid('Choose a save JSON file smaller than 2 MB.');
    let parsed;
    try { parsed = JSON.parse(text); } catch { return invalid('This file is not valid JSON.'); }
    if (parsed?.format && parsed.format !== SAVE_FILE_FORMAT) return invalid('This file is for a different game.');
    if (parsed?.format === SAVE_FILE_FORMAT && parsed.exportVersion !== 1)
        return invalid('This save export version is not supported.');
    const save = parsed?.format === SAVE_FILE_FORMAT ? parsed.save : parsed;
    if (!save || typeof save !== 'object' || ![1, GAME.saveVersion].includes(save.version)
        || save.mapId !== MAP.id || save.gridVersion !== 1)
        return invalid('This is not a compatible Dice Defense chessboard save.');
    if (!Number.isFinite(save.gold) || save.gold < 0) return invalid('The chip balance is invalid.');
    if (save.goldChips != null && (!Number.isSafeInteger(save.goldChips) || save.goldChips < 0))
        return invalid('The gold chip balance is invalid.');
    if (save.blackChips != null && (!Number.isSafeInteger(save.blackChips) || save.blackChips < 0))
        return invalid('The black chip balance is invalid.');
    if (save.bossKills != null && (typeof save.bossKills !== 'object' || Array.isArray(save.bossKills)
        || Object.keys(save.bossKills).length > 1000 || Object.entries(save.bossKills).some(([key, count]) =>
            !validBossKillKey(key)
                || !Number.isSafeInteger(count) || count < 0))) return invalid('The boss reward records are invalid.');
    const progress = save.progression;
    if (!progress || !Number.isSafeInteger(progress.highestCleared) || progress.highestCleared < 0
        || !Number.isSafeInteger(progress.highestReached) || progress.highestReached < progress.highestCleared
        || !['push', 'farm'].includes(progress.mode)) return invalid('The wave progress is invalid.');
    if (!save.credits || typeof save.credits !== 'object' || Array.isArray(save.credits)
        || Object.keys(save.credits).length > 100) return invalid('The wave reward records are invalid.');
    for (const [wave, slots] of Object.entries(save.credits)) if (!/^\d+$/.test(wave)
        || !Array.isArray(slots) || slots.length > 90 || slots.some(slot => !Number.isInteger(slot) || slot < 0 || slot >= 90))
        return invalid('The wave reward records are invalid.');
    const tileIds = new Set(tiles?.map(tile => tile.id) ?? []);
    if (save.gridTileSize != null && ![64, 96].includes(save.gridTileSize)) return invalid('The saved grid scale is invalid.');
    if (!save.battlefieldLayout || validBattlefieldLayout(save.battlefieldLayout)) {
        for (const tile of createChessGrid(new Path(mapForBattlefieldLayout(save.battlefieldLayout ?? { version: 2, pixelWidth: 1920, pixelHeight: 790 })), savedGridSize(save))) tileIds.add(tile.id);
    }
    if (save.attackWeapons != null && (typeof save.attackWeapons !== 'object' || Array.isArray(save.attackWeapons)
        || Object.keys(restoreWeaponCollection(save.attackWeapons)).length !== Object.keys(save.attackWeapons).length)) return invalid('The permanent weapon collection is invalid.');
    if (!tileIds.size || !Array.isArray(save.unlockedTiles) || save.unlockedTiles.length > tileIds.size
        || new Set(save.unlockedTiles).size !== save.unlockedTiles.length
        || save.unlockedTiles.some(id => !tileIds.has(id))) return invalid('The unlocked board tiles do not match this map.');
    if (!Array.isArray(save.towers) || save.towers.length > playable.size)
        return invalid('The deployed dice list is invalid.');
    const ids = new Set(), occupied = new Set(), dieIds = new Set(), unlocked = new Set(save.unlockedTiles);
    for (const tower of save.towers) {
        const heroId = tower?.heroId ?? HYPERION.id;
        if (!Number.isSafeInteger(tower?.id) || tower.id < 1 || ids.has(tower.id)
            || !Number.isSafeInteger(tower.level) || tower.level < 1 || tower.level > 1000
            || !Number.isFinite(tower.x) || !Number.isFinite(tower.y)
            || !unlocked.has(tower.slotId) || occupied.has(tower.slotId)
            || !playable.has(heroId) || dieIds.has(heroId)) return invalid('The deployed dice or their board slots are invalid.');
        ids.add(tower.id); occupied.add(tower.slotId); dieIds.add(heroId);
    }
    if (save.summonScrolls != null && (!Number.isSafeInteger(save.summonScrolls) || save.summonScrolls < 0))
        return invalid('The summon ticket balance is invalid.');
    if (save.storedDice != null && (typeof save.storedDice !== 'object' || Array.isArray(save.storedDice)
        || Object.keys(save.storedDice).length > playable.size
        || Object.entries(save.storedDice).some(([id, progress]) => !validStoredDie(id, progress, playable) || dieIds.has(id))))
        return invalid('The stored dice upgrades are invalid.');
    if (save.summonedHeroIds != null && (!Array.isArray(save.summonedHeroIds)
        || save.summonedHeroIds.some(id => !playable.has(id) || id === HYPERION.id)))
        return invalid('The die collection is invalid.');
    return { ok: true, save, summary: {
        wave: progress.highestCleared, chips: save.gold, goldChips: save.goldChips ?? 0,
        blackChips: save.blackChips ?? 0, dice: save.towers.length,
        tiles: save.unlockedTiles.length } };
}

function withRollback(storage, mutate) {
    const before = SAVE_KEYS.map(key => storage.getItem(key));
    try { mutate(); return true; }
    catch {
        SAVE_KEYS.forEach((key, i) => { try {
            if (before[i] == null) storage.removeItem(key); else storage.setItem(key, before[i]);
        } catch { /* Retain the original error result. */ } });
        return false;
    }
}

export function installImportedSave(storage, save) {
    const serialized = JSON.stringify(save);
    return withRollback(storage, () => {
        storage.setItem(SAVE_KEYS[1], serialized);
        storage.setItem(SAVE_KEYS[0], serialized);
    });
}

export function clearProgress(storage) {
    return withRollback(storage, () => SAVE_KEYS.forEach(key => storage.removeItem(key)));
}
