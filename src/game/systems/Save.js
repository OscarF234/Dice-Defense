import { GAME, MAP, HYPERION } from '../config.js';
import { Path } from '../core/Path.js';

export function loadSave(storage) {
    try {
        const s = JSON.parse(storage.getItem(GAME.saveKey));
        if (!s || ![1, GAME.saveVersion].includes(s.version) || !Number.isFinite(s.gold) || s.gold < 0
            || s.goldChips != null && (!Number.isSafeInteger(s.goldChips) || s.goldChips < 0)) return null;
        const p = s.progression;
        if (!p || !Number.isSafeInteger(p.highestCleared) || p.highestCleared < 0 || !Number.isSafeInteger(p.highestReached) || p.highestReached < p.highestCleared) return null;
        if (!Array.isArray(s.towers) || s.towers.length > 200) return null;
        const ids = new Set();
        for (const t of s.towers) {
            if (!Number.isSafeInteger(t.id) || t.id < 1 || ids.has(t.id) || !Number.isSafeInteger(t.level) || t.level < 1 || t.level > 1000 || !Number.isFinite(t.x) || !Number.isFinite(t.y)) return null;
            ids.add(t.id);
        }
        if (!s.credits || typeof s.credits !== 'object' || Array.isArray(s.credits)) return null;
        for (const [wave, slots] of Object.entries(s.credits)) {
            if (!/^\d+$/.test(wave) || !Array.isArray(slots) || slots.length > 90 || slots.some(v => !Number.isInteger(v) || v < 0 || v >= 90)) return null;
        }
        if (s.version === 1) migrateMeadow(s);
        if (s.mapId !== MAP.id || s.towers.length > MAP.summonSpots.length) return null;
        const path = new Path(MAP), valid = [];
        for (const t of s.towers) {
            const spot = MAP.summonSpots.find(s => s.id === t.slotId);
            if (!spot || Math.hypot(t.x - spot.x, t.y - spot.y) > 0.01 || !path.canPlace(t.x, t.y, HYPERION.radius, valid)) return null;
            valid.push(t);
        }
        return s;
    } catch { return null; }
}

function migrateMeadow(save) {
    const available = [...MAP.summonSpots], towers = [];
    // Keep the strongest guardians if a legacy free-placement layout had >8.
    for (const tower of [...save.towers].sort((a, b) => b.level - a.level || a.id - b.id)) {
        if (tower.x < 0 || tower.x > 1000 || tower.y < 0 || tower.y > 620) throw new Error('Invalid legacy tower');
        if (!available.length) {
            let refund = HYPERION.cost;
            for (let n = 0; n < tower.level - 1; n++) refund += Math.ceil(HYPERION.upgrade.cost * HYPERION.upgrade.costGrowth ** n);
            save.gold += refund;
            continue;
        }
        const x = tower.x / 1000 * MAP.width, y = tower.y / 620 * MAP.height;
        const nearest = available.reduce((best, spot) => Math.hypot(spot.x - x, spot.y - y) < Math.hypot(best.x - x, best.y - y) ? spot : best);
        towers.push({ ...tower, x: nearest.x, y: nearest.y, slotId: nearest.id });
        available.splice(available.indexOf(nearest), 1);
    }
    save.towers = towers; save.version = GAME.saveVersion; save.mapId = MAP.id; save.migrated = true;
}

export function saveGame(storage, simulation) {
    try { storage.setItem(GAME.saveKey, JSON.stringify(simulation.snapshot())); return true; }
    catch { return false; }
}
