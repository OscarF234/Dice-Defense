import { transformBattlefieldPoint } from './battlefieldLayout.js';

export const GRID_RULES = Object.freeze({ tileSize: 96, unlockCost: 90, unlockCostIncrease: 25, top: 64, roadGap: 6, inset: 1 });
export const savedGridSize = save => save?.gridTileSize === 96 ? 96 : 64;
export const PLAY_SPOT_COUNT = 16;

export function heroOccupiesTile(hero, tile) {
    return hero.slotId === tile.id || Math.abs(hero.x - tile.x) < 1 && Math.abs(hero.y - tile.y) < 1;
}

// All purchased squares share one price progression, including restored tiles.
export const gridUnlockCost = unlockedCount => GRID_RULES.unlockCost + unlockedCount * GRID_RULES.unlockCostIncrease;

function intersectsRectangle(segment, left, top, right, bottom) {
    const dx = segment.b.x - segment.a.x, dy = segment.b.y - segment.a.y;
    let enter = 0, leave = 1;
    for (const [p, q] of [[-dx, segment.a.x - left], [dx, right - segment.a.x], [-dy, segment.a.y - top], [dy, bottom - segment.a.y]]) {
        if (Math.abs(p) < 1e-10) { if (q < 0) return false; continue; }
        const t = q / p;
        if (p < 0) enter = Math.max(enter, t); else leave = Math.min(leave, t);
        if (enter > leave) return false;
    }
    return true;
}

export function tileTouchesRoad(tile, path, size = GRID_RULES.tileSize) {
    const half = size / 2 + path.config.pathWidth / 2 + GRID_RULES.roadGap;
    return path.segments.some(segment => intersectsRectangle(segment, tile.x - half, tile.y - half, tile.x + half, tile.y + half));
}

export function createChessGrid(path, size = GRID_RULES.tileSize) {
    const columns = Math.floor(path.config.width / size), rows = Math.floor(path.config.height / size);
    const offset = (path.config.width - columns * size) / 2;
    const tiles = [];
    for (let row = Math.ceil(GRID_RULES.top / size); row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const tile = { id: row * columns + column + 1, row, column,
                label: `${String.fromCharCode(65 + column)}${row + 1}`, x: offset + (column + .5) * size, y: (row + .5) * size, unlocked: false };
            if (tileTouchesRoad(tile, path, size)) continue;
            if (path.config.blocked.some(block => Math.hypot(tile.x - block.x, tile.y - block.y) < block.radius + size / 2)) continue;
            tiles.push(tile);
        }
    }
    return tiles;
}

// Pick a stable, evenly scattered subset of legal floor cells for actual dice.
export function selectPlaySpots(tiles, count = PLAY_SPOT_COUNT, path = null) {
    if (path) {
        const useful = tiles.filter(tile => path.distanceTo(tile.x, tile.y) <= 170);
        if (useful.length >= count) tiles = useful;
    }
    if (tiles.length <= count) return tiles.map(tile => Object.assign(tile, { playable: true }));
    const chosen = [tiles[0]];
    const remaining = new Set(tiles.slice(1));
    while (chosen.length < count && remaining.size) {
        let best = null, bestDistance = -1;
        for (const tile of remaining) {
            const nearest = Math.min(...chosen.map(other => (tile.x - other.x) ** 2 + (tile.y - other.y) ** 2));
            if (nearest > bestDistance) { best = tile; bestDistance = nearest; }
        }
        chosen.push(best); remaining.delete(best);
    }
    return chosen.sort((a, b) => a.row - b.row || a.column - b.column)
        .map(tile => Object.assign(tile, { playable: true }));
}

export const gridTileAt = (tiles, x, y) => Number.isFinite(x) && Number.isFinite(y)
    ? tiles.find(tile => Math.abs(x - tile.x) < GRID_RULES.tileSize / 2 && Math.abs(y - tile.y) < GRID_RULES.tileSize / 2) ?? null : null;

export function migrateAltarTiles(altars, tiles, oldLayout, layout) {
    const mapping = new Map(), available = [...tiles];
    for (const altar of altars) {
        const desired = transformBattlefieldPoint(altar, oldLayout, layout);
        available.sort((a, b) => Math.hypot(a.x - desired.x, a.y - desired.y) - Math.hypot(b.x - desired.x, b.y - desired.y));
        const tile = available.shift();
        if (!tile) break;
        tile.unlocked = true; mapping.set(altar.id, tile.id);
    }
    return mapping;
}

export function installGridState(sim, tiles, boardTiles = tiles) {
    sim.gridTiles = tiles;
    sim.boardTiles = boardTiles;
    sim.altars = tiles.filter(tile => tile.unlocked); // Legacy skill/UI slot compatibility only.
    sim.gridRevision = 0;
    Object.defineProperty(sim, 'tileUnlockCost', { configurable: true, get: () => gridUnlockCost(sim.altars.length) });
    sim.unlockTile = id => {
        const tile = tiles.find(tile => tile.id === id);
        if (sim.altars.length >= PLAY_SPOT_COUNT) return false;
        if (!tile || tile.unlocked || !sim.economy.spend(sim.tileUnlockCost)) return false;
        tile.unlocked = true; sim.altars.push(tile); sim.gridRevision++;
        sim.emit('tileUnlocked', { id, x: tile.x, y: tile.y });
        sim.notify(`Tile ${tile.label} unlocked. Choose a hero to place here.`);
        return true;
    };
    sim.path.spotAt = (x, y) => gridTileAt(tiles, x, y);
    sim.path.canPlace = (x, y, _radius, occupants = sim.towers, excludeId) => {
        const tile = gridTileAt(tiles, x, y);
        return !!tile?.unlocked && !occupants.some(hero => hero.id !== excludeId && heroOccupiesTile(hero, tile));
    };
}
