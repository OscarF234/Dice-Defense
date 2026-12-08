import { GAME, MAP, HYPERION } from './game/config.js';
import { Hero } from './game/entities/Hero.js';
import { Economy } from './game/systems/Economy.js';
import { Progression } from './game/systems/Progression.js';
import { HERO_ART } from './game/art/heroArt.js';
import { PLAYABLE_HEROES } from './scrollProgression.js';
import { SOLAR_SKILLS } from './solarSkills.js';
import { createChessGrid, selectPlaySpots, migrateAltarTiles, installGridState } from './chessGrid.js';
import { installChessGridRendering } from './chessGridRendering.js';
import { installDock, installPointer } from './buildableAltars.js';
import { captureDiceProgress, restoreStoredDice, clearRemovedDieEffects } from './casino/diceProgress.js';

const SAVE_KEY = `${GAME.saveKey}.buildable-altars`; // Migrate the existing save in place.
const validSave = saved => saved && Number.isFinite(saved.gold) && saved.gold >= 0
    && saved.mapId === MAP.id && saved.progression
    && Number.isSafeInteger(saved.progression.highestCleared) && saved.progression.highestCleared >= 0
    && Number.isSafeInteger(saved.progression.highestReached) && saved.progression.highestReached >= saved.progression.highestCleared
    && saved.credits && typeof saved.credits === 'object' && !Array.isArray(saved.credits)
    && Array.isArray(saved.towers) && saved.towers.length <= 200;

function investment(saved) {
    let gold = HYPERION.cost;
    for (let level = 1; level < saved.level; level++) gold += Math.ceil(HYPERION.upgrade.cost * HYPERION.upgrade.costGrowth ** (level - 1));
    return gold + [...new Set(saved.skills?.purchased ?? [])].reduce((sum, id) => sum + (SOLAR_SKILLS[id]?.cost ?? 0), 0);
}

export function installChessGrid(scene, { presentation = true, renderTiles = true, continuousPush = false } = {}) {
    const sim = scene.sim, ui = scene.ui, legacySpots = [...MAP.summonSpots];
    const playable = new Map([[HYPERION.id, HYPERION], ...PLAYABLE_HEROES
        .filter(entry => entry.definition?.id === entry.id && (HERO_ART[entry.id] || entry.art)).map(entry => [entry.id, entry.definition])]);
    const boardTiles = createChessGrid(sim.path), tiles = selectPlaySpots(boardTiles);
    const byId = new Map(tiles.map(tile => [tile.id, tile])), allById = new Map(boardTiles.map(tile => [tile.id, tile]));
    let saved = null;
    for (const key of [SAVE_KEY, GAME.saveKey]) try {
        const candidate = JSON.parse(localStorage.getItem(key));
        if (validSave(candidate)) { saved = candidate; break; }
    } catch { /* One damaged key must not hide a valid copy in the other key. */ }
    let mapping = new Map();
    if (saved?.gridVersion === 1) {
        if (!Array.isArray(saved.unlockedTiles) || new Set(saved.unlockedTiles).size !== saved.unlockedTiles.length
            || saved.unlockedTiles.some(id => !allById.has(id))) saved = null;
        else {
            const savedIds = saved.unlockedTiles;
            const isCurrentLayout = savedIds.length <= tiles.length && savedIds.every(id => byId.has(id));
            const count = Math.min(tiles.length, savedIds.length);
            (isCurrentLayout ? savedIds.map(id => byId.get(id)) : tiles.slice(0, count)).forEach(tile => { tile.unlocked = true; });
            savedIds.forEach((id, index) => mapping.set(id, isCurrentLayout ? id : tiles[index]?.id));
        }
    } else if (saved) {
        const oldAltars = Array.isArray(saved.altars) ? saved.altars : saved.towers.map(hero => ({ id: hero.slotId ?? hero.id, x: hero.x, y: hero.y }));
        if (oldAltars.some(a => !Number.isSafeInteger(a.id) || !Number.isFinite(a.x) || !Number.isFinite(a.y))) saved = null;
        else mapping = migrateAltarTiles(oldAltars, tiles, saved.battlefieldLayout, scene.battlefieldLayout);
    }
    if (saved) {
        const heroes = [], deployed = new Set(), ids = new Set(); let refund = 0;
        for (const raw of [...saved.towers].sort((a, b) => b.level - a.level)) {
            const heroId = raw.heroId ?? HYPERION.id;
            let tile = byId.get(mapping.get(raw.slotId ?? raw.id));
            if (!tile?.unlocked || heroes.some(item => item.slotId === tile.id))
                tile = tiles.find(item => item.unlocked && !heroes.some(hero => hero.slotId === item.id));
            if (!playable.has(heroId) || !Number.isSafeInteger(raw.id) || raw.id < 1 || ids.has(raw.id)
                || !Number.isSafeInteger(raw.level) || raw.level < 1 || raw.level > 1000) { saved = null; break; }
            ids.add(raw.id);
            if (deployed.has(heroId) || !tile) { refund += investment(raw); continue; }
            deployed.add(heroId);
            heroes.push(Object.assign(new Hero(raw.id, tile.x, tile.y, playable.get(heroId), raw.level), { slotId: tile.id }));
        }
        if (saved) {
            sim.towers = heroes; sim.economy = new Economy(saved.gold + refund, saved.credits, saved.goldChips);
            sim.progression = new Progression(saved.progression); scene.restoredProgress = saved;
        }
    }
    if (!saved) {
        for (const tile of tiles) tile.unlocked = false;
        const existing = [...sim.towers].sort((a, b) => b.level - a.level), used = new Set();
        mapping = migrateAltarTiles(existing.map(hero => ({ id: hero.id, x: hero.x, y: hero.y })), tiles, null, scene.battlefieldLayout);
        sim.towers = existing.filter(hero => {
            if (used.has(hero.definition.id)) { sim.economy.gold += investment(hero); return false; }
            used.add(hero.definition.id); const tile = byId.get(mapping.get(hero.id));
            if (!tile) return false;
            Object.assign(hero, { x: tile.x, y: tile.y, slotId: tile.id }); return true;
        });
    }
    installGridState(sim, tiles, boardTiles);
    sim.storedDice = restoreStoredDice(saved?.storedDice, playable);
    for (const hero of sim.towers) sim.storedDice.delete(hero.definition.id);
    MAP.chessGrid = true;
    MAP.summonSpots.length = 0;
    sim.nextId = Math.max(sim.nextId, ...sim.towers.map(hero => hero.id + 1), 1);
    sim.phase = sim.towers.length && sim.progression.mode === 'farm' ? 'intermission' : 'ready';
    sim.countdown = GAME.intermission; sim.wave = sim.progression.nextWave;
    sim.message = sim.towers.length ? 'Choose an empty dice slot to unlock another position.' : `Choose a dice slot, unlock it for ${sim.tileUnlockCost} chips, then place your starter die.`;
    const placeHero = (x, y, heroId = HYPERION.id) => {
        const tile = sim.path.spotAt(x, y), definition = playable.get(heroId);
        if (!tile?.unlocked || !definition || !(heroId === HYPERION.id || sim.summonedHeroIds?.includes(heroId))
            || sim.towers.some(hero => hero.definition.id === heroId || hero.slotId === tile.id)) return null;
        const storedProgress = sim.storedDice.get(heroId);
        const hero = Object.assign(new Hero(sim.nextId++, tile.x, tile.y, definition, storedProgress?.level ?? 1),
            { slotId: tile.id, storedProgress });
        sim.storedDice.delete(heroId);
        sim.towers.push(hero); sim.emit('placed', { x: tile.x, y: tile.y }); sim.notify(`${definition.name} placed on ${tile.label}.`); return hero;
    };
    sim.place = placeHero;
    sim.deployHero = (x, y, heroId = HYPERION.id) => heroId === HYPERION.id ? sim.place(x, y) : placeHero(x, y, heroId);
    sim.move = (id, x, y) => {
        const hero = sim.towers.find(hero => hero.id === id), tile = sim.path.spotAt(x, y);
        if (!hero || !tile?.unlocked) return false;
        const other = sim.towers.find(item => item.id !== id && item.slotId === tile.id);
        if (other) Object.assign(other, { x: hero.x, y: hero.y, slotId: hero.slotId });
        Object.assign(hero, { x: tile.x, y: tile.y, slotId: tile.id });
        sim.notify(other ? `${hero.definition.name} and ${other.definition.name} switched places.` : `${hero.definition.name} moved to ${tile.label}.`);
        return true;
    };
    sim.removeHero = id => {
        const index = sim.towers.findIndex(hero => hero.id === id);
        if (index < 0) return null;
        const hero = sim.towers[index];
        sim.storedDice.set(hero.definition.id, captureDiceProgress(hero));
        sim.towers.splice(index, 1);
        clearRemovedDieEffects(sim, hero.id);
        if (!sim.towers.length) {
            sim.resetBattle();
            sim.phase = 'ready';
        }
        sim.notify(`${hero.definition.name} removed from the board. It remains in your collection.`);
        return hero;
    };
    for (const method of ['resetBattle', 'finishWave']) {
        const original = sim[method].bind(sim);
        sim[method] = (...args) => { const result = original(...args); if (sim.phase === 'intermission' && sim.progression.mode === 'push' && (!continuousPush || !sim.towers.length)) sim.phase = 'ready'; return result; };
    }
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => ({ ...snapshot(), gridVersion: 1, unlockedTiles: sim.altars.map(tile => tile.id),
        storedDice: Object.fromEntries([...sim.storedDice].map(([id, progress]) => [id, structuredClone(progress)])),
        altars: sim.altars.map(({ id, x, y }) => ({ id, x, y })),
        towers: sim.towers.map(({ id, x, y, level, slotId, definition }) => ({ id, x, y, level, slotId, heroId: definition.id })) });
    scene.persist = () => {
        try {
            const actual = sim.snapshot();
            const projected = { ...actual, towers: actual.towers.slice(0, legacySpots.length).map((hero, index) => ({ ...hero,
                x: legacySpots[index].x, y: legacySpots[index].y, slotId: legacySpots[index].id })) };
            localStorage.setItem(SAVE_KEY, JSON.stringify({ ...actual, version: 1 }));
            localStorage.setItem(GAME.saveKey, JSON.stringify(projected)); ui.text('save-status', 'LOCAL SAVE');
        } catch { ui.text('save-status', 'SAVE UNAVAILABLE'); }
    };
    if (presentation) { installDock(scene); installPointer(scene); if (renderTiles) installChessGridRendering(scene); }
}
