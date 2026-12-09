import { isCoreDie } from './casino/coreRoster.js';
import { GAME, HYPERION, MAP } from './game/config.js';
import { Hero } from './game/entities/Hero.js';
import { Economy } from './game/systems/Economy.js';
import { Progression } from './game/systems/Progression.js';
import { Path } from './game/core/Path.js';
import { validBattlefieldLayout, mapForBattlefieldLayout } from './battlefieldLayout.js';
import { HERO_ART } from './game/art/heroArt.js';
import { PLAYABLE_HEROES } from './scrollProgression.js';
import { SOLAR_SKILLS } from './solarSkills.js';
import { icon } from './game/ui/GameUI.js';
import { MEADOW_ART, MEADOW_ALTARS } from './meadowV2/MapArt.js';
import { contactShadow } from './meadowV2/ContactShadow.js';
import { GRID_RULES } from './chessGrid.js';
import { DICE_LOOKS, diePortrait } from './casino/config.js';
import './buildableAltars.css';

// This module owns the new placement flow while the legacy scene and save format
// remain available for older local saves.
export const ALTAR_RULES = Object.freeze({ cost: 90, radius: 30, hitRadius: 38, maxCount: 24 });
const ALTAR_SAVE_KEY = `${GAME.saveKey}.buildable-altars`;
const ALTAR_TEXTURE = MEADOW_ART.altar.key;
const ALTAR_IMAGE = MEADOW_ART.altar.url;

function refund(hero, savedSkills = []) {
    let value = HYPERION.cost;
    for (let level = 1; level < hero.level; level++) value += Math.ceil(HYPERION.upgrade.cost * HYPERION.upgrade.costGrowth ** (level - 1));
    for (const id of new Set(Array.isArray(savedSkills) ? savedSkills : [])) value += SOLAR_SKILLS[id]?.cost ?? 0;
    return value;
}

function validAltar(path, altar, prior) {
    const map = path.config;
    return Number.isSafeInteger(altar.id) && altar.id > 0 && Number.isFinite(altar.x) && Number.isFinite(altar.y)
        && !prior.some(other => other.id === altar.id)
        && path.distanceTo(altar.x, altar.y) >= map.pathWidth / 2 + ALTAR_RULES.radius + 5
        && altar.x >= map.edgePadding && altar.y >= map.edgePadding
        && altar.x <= map.width - map.edgePadding && altar.y <= map.height - map.edgePadding
        && !map.blocked.some(block => Math.hypot(altar.x - block.x, altar.y - block.y) < block.radius + ALTAR_RULES.radius)
        && !prior.some(other => Math.hypot(altar.x - other.x, altar.y - other.y) < ALTAR_RULES.radius * 2 + 10);
}

export function installBuildableAltars(scene) {
    const originalPreload = scene.preload.bind(scene);
    scene.preload = function preloadBuildableAltarArt() {
        originalPreload();
        this.load.image(ALTAR_TEXTURE, ALTAR_IMAGE);
    };
    const sim = scene.sim, ui = scene.ui, legacySpots = [...MAP.summonSpots];
    const legacyProjection = actual => ({ ...actual, version: GAME.saveVersion,
        towers: actual.towers.slice(0, legacySpots.length).map((hero, index) => {
            const spot = legacySpots[index];
            return { ...hero, x: spot.x, y: spot.y, slotId: spot.id };
        }) });
    const playable = new Map([[HYPERION.id, HYPERION], ...PLAYABLE_HEROES
        .filter(entry => entry.definition?.id === entry.id && (HERO_ART[entry.id] || entry.art))
        .map(entry => [entry.id, entry.definition])]);
    let restored = null;
    try {
        const candidate = JSON.parse(localStorage.getItem(ALTAR_SAVE_KEY));
        if (candidate?.version === 1 && candidate.mapId === MAP.id
            && Number.isFinite(candidate.gold) && candidate.gold >= 0
            && candidate.progression && Number.isSafeInteger(candidate.progression.highestCleared)
            && candidate.progression.highestCleared >= 0
            && Number.isSafeInteger(candidate.progression.highestReached)
            && candidate.progression.highestReached >= candidate.progression.highestCleared
            && candidate.credits && typeof candidate.credits === 'object' && !Array.isArray(candidate.credits)
            && (!candidate.battlefieldLayout || validBattlefieldLayout(candidate.battlefieldLayout))
            && Array.isArray(candidate.altars)
            && candidate.altars.length <= ALTAR_RULES.maxCount && Array.isArray(candidate.towers)
            && candidate.towers.length <= ALTAR_RULES.maxCount) restored = candidate;
    } catch { /* Invalid or unavailable optional storage. */ }

    if (restored) {
        const altars = [];
        const savedPath = restored.battlefieldLayout ? new Path(mapForBattlefieldLayout(restored.battlefieldLayout)) : sim.path;
        for (const altar of restored.altars) {
            if (!validAltar(savedPath, altar, altars)) { restored = null; break; }
            altars.push({ id: altar.id, x: altar.x, y: altar.y });
        }
        if (restored) {
            const deployed = new Set();
            const heroes = [];
            for (const saved of restored.towers) {
                const altar = altars.find(item => item.id === saved.slotId);
                const heroId = saved.heroId ?? HYPERION.id;
                if (!altar || !playable.has(heroId) || deployed.has(heroId)
                    || !Number.isSafeInteger(saved.id) || saved.id < 1
                    || !Number.isSafeInteger(saved.level) || saved.level < 1 || saved.level > 1000) { restored = null; break; }
                deployed.add(heroId);
                heroes.push(Object.assign(new Hero(saved.id, altar.x, altar.y, playable.get(heroId), saved.level), { slotId: altar.id }));
            }
            if (restored) {
                sim.altars = altars; sim.towers = heroes;
                sim.economy = new Economy(restored.gold, restored.credits, restored.goldChips);
                sim.progression = new Progression(restored.progression);
                try { localStorage.setItem(GAME.saveKey, JSON.stringify(legacyProjection(restored))); }
                catch { /* Continue with the restored companion save. */ }
            }
        }
    }
    if (!restored) {
        let savedSkills = new Map();
        try {
            const legacy = JSON.parse(localStorage.getItem(GAME.saveKey));
            savedSkills = new Map((legacy?.towers ?? []).map(tower => [tower.id, tower.skills?.purchased ?? []]));
        } catch { /* Keep the valid hero data already loaded by the scene. */ }
        const heroes = [...sim.towers].sort((a, b) => b.level - a.level || a.id - b.id);
        const keeper = heroes.shift();
        for (const hero of heroes) sim.economy.gold += refund(hero, savedSkills.get(hero.id));
        sim.towers = keeper ? [keeper] : [];
        sim.altars = keeper ? [{ id: keeper.slotId ?? 1, x: keeper.x, y: keeper.y }] : [];
        if (keeper) keeper.slotId = sim.altars[0].id;
        if (heroes.length) sim.notify(`Kept your strongest Hyperion and refunded ${heroes.length} extra copies.`);
    }
    sim.nextId = Math.max(sim.nextId, ...sim.towers.map(hero => hero.id + 1), 1);
    sim.restoredBattlefieldLayout = restored?.battlefieldLayout ?? null;
    sim.nextAltarId = Math.max(0, ...sim.altars.map(altar => altar.id)) + 1;
    sim.phase = 'ready';
    sim.wave = sim.progression.nextWave;
    sim.message = sim.towers.length ? 'Your hero is ready. Build more altars to choose new positions.' : `Build an altar for ${ALTAR_RULES.cost} gold, then deploy Hyperion.`;

    // Empty the fixed locations before either meadow artwork is generated.
    MAP.summonSpots.length = 0;
    const oldCanPlace = sim.path.canPlace.bind(sim.path);
    sim.path.canPlace = (x, y, radius, occupants, excludeId) => {
        // The legacy path check now sees no fixed spots and retains terrain checks.
        return oldCanPlace(x, y, radius, occupants, excludeId);
    };
    sim.path.spotAt = (x, y, hitRadius = ALTAR_RULES.hitRadius) =>
        sim.altars.find(altar => Math.hypot(altar.x - x, altar.y - y) <= hitRadius) ?? null;

    sim.canBuildAltar = (x, y) => sim.altars.length < ALTAR_RULES.maxCount
        && sim.path.canPlace(x, y, ALTAR_RULES.radius, sim.altars);
    sim.buildAltar = (x, y) => {
        x = Math.round(x); y = Math.round(y);
        if (!sim.canBuildAltar(x, y) || !sim.economy.spend(ALTAR_RULES.cost)) return null;
        const altar = { id: sim.nextAltarId++, x, y };
        sim.altars.push(altar);
        sim.emit('placed', { x, y });
        sim.notify('Altar built. Choose a hero to deploy here.');
        return altar;
    };
    const placeHero = (x, y, heroId = HYPERION.id) => {
        const altar = sim.path.spotAt(x, y, 0.01);
        const definition = playable.get(heroId);
        const owned = heroId === HYPERION.id || sim.summonedHeroIds?.includes(heroId);
        if (!altar || !definition || !owned || sim.towers.some(hero => hero.definition.id === heroId)
            || sim.towers.some(hero => hero.slotId === altar.id)) return null;
        const hero = new Hero(sim.nextId++, altar.x, altar.y, definition);
        hero.slotId = altar.id;
        sim.towers.push(hero);
        sim.emit('placed', { x: hero.x, y: hero.y });
        sim.notify(`${definition.name} deployed. Only one copy of each hero can be on the field.`);
        return hero;
    };
    sim.place = placeHero;
    sim.deployHero = (x, y, heroId = HYPERION.id) => heroId === HYPERION.id
        ? sim.place(x, y) : placeHero(x, y, heroId);
    sim.move = (id, x, y) => {
        const hero = sim.towers.find(item => item.id === id);
        const altar = sim.path.spotAt(x, y, 0.01);
        if (!hero || !altar || sim.towers.some(item => item.slotId === altar.id && item.id !== id)) return false;
        Object.assign(hero, { x: altar.x, y: altar.y, slotId: altar.id });
        sim.notify(`${hero.definition.name} moved to the chosen altar.`);
        return true;
    };
    const originalResetBattle = sim.resetBattle.bind(sim);
    sim.resetBattle = () => { originalResetBattle(); sim.phase = 'ready'; sim.wave = sim.progression.nextWave; };
    const originalFinishWave = sim.finishWave.bind(sim);
    sim.finishWave = () => {
        const result = originalFinishWave();
        if (sim.phase === 'intermission') sim.phase = 'ready';
        return result;
    };
    const originalSnapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => ({ ...originalSnapshot(), altars: sim.altars.map(altar => ({ ...altar })),
        towers: sim.towers.map(hero => ({ id: hero.id, x: hero.x, y: hero.y, level: hero.level,
            slotId: hero.slotId, heroId: hero.definition.id })) });

    // Keep a valid version-2 projection so the existing scroll and skill loaders
    // continue to read their saved fields. Actual positions live in the companion key.
    scene.persist = function persistBuildableAltars() {
        try {
            const actual = sim.snapshot();
            const projection = legacyProjection(actual);
            localStorage.setItem(ALTAR_SAVE_KEY, JSON.stringify({ ...actual, version: 1 }));
            localStorage.setItem(GAME.saveKey, JSON.stringify(projection));
            ui.text('save-status', 'LOCAL SAVE');
        } catch { ui.text('save-status', 'SAVE UNAVAILABLE'); }
    };

    installDock(scene);
    installPointer(scene);
    installAltarRendering(scene);
}

export function installDock(scene) {
    const ui = scene.ui, sim = scene.sim, root = ui.root;
    const heroChoices = [{ id: HYPERION.id, name: HYPERION.name, title: HYPERION.title,
        portrait: HERO_ART[HYPERION.id].portrait, starter: true }, ...PLAYABLE_HEROES.filter(d => isCoreDie(d.id))];
    const dock = root.querySelector('.management-dock');
    root.classList.add('buildable-altars-enabled', 'chess-grid-enabled');
    ui.selectedSpotId = null;
    const farm = root.querySelector('.farm-control');
    const farmWrap = document.createElement('div'); farmWrap.className = 'hud-farm-control';
    const farmToggle = document.createElement('button');
    farmToggle.type = 'button'; farmToggle.className = 'farm-menu-toggle'; farmToggle.textContent = 'FARM';
    farmToggle.setAttribute('aria-label', 'Open farming controls');
    farmToggle.onclick = () => farmWrap.classList.toggle('open');
    farm.querySelector('#farm').addEventListener('click', () => farmWrap.classList.remove('open'));
    farmWrap.append(farmToggle, farm);
    root.querySelector('.hud-actions').insertBefore(farmWrap, root.querySelector('#speed'));

    const idle = document.createElement('section'); idle.className = 'new-idle-dock';
    idle.innerHTML = `<button id="wave-start" class="dock-wave-action start">${icon('play')}<span>START WAVE</span></button><button id="wave-stop" class="dock-wave-action stop">${icon('pause')}<span>STOP WAVE</span></button>`;
    const picker = document.createElement('section'); picker.className = 'new-altar-picker'; picker.hidden = true;
    picker.innerHTML = `<div class="new-picker-title"><small>DICE SLOT <b id="chosen-altar-number"></b></small><strong id="tile-picker-title">Empty space</strong><span id="tile-picker-hint">Add one of your collected dice here.</span></div><button id="unlock-grid-tile" class="new-dock-card new-big-button tile-unlock-button"><small>PERMANENT ACCESS</small><strong>UNLOCK SLOT</strong><b>${GRID_RULES.unlockCost} GOLD</b></button><button id="add-dice-to-slot" class="new-dock-card new-big-button add-dice-button"><small>EMPTY SLOT</small><strong>ADD DICE</strong><span>Choose from your collection</span></button><button id="close-altar-picker" class="dock-close" aria-label="Close slot selection">${icon('close')}</button>`;
    const gallery = document.createElement('section');
    gallery.className = 'dice-place-gallery'; gallery.hidden = true;
    gallery.setAttribute('role', 'dialog'); gallery.setAttribute('aria-modal', 'true');
    gallery.setAttribute('aria-label', 'Choose a die to place');
    gallery.innerHTML = `<header><div><small>YOUR COLLECTION</small><h2>Choose a die</h2><p>Collected dice that are not on the board are ready to place.</p></div><button type="button" class="dice-place-gallery-close" aria-label="Close dice picker">×</button></header><div class="dice-place-gallery-grid"></div>`;
    root.append(gallery);
    const detail = document.createElement('section'); detail.className = 'new-hero-dock'; detail.hidden = true;
    detail.innerHTML = `<div class="new-dock-card hero-image"><span class="new-square-portrait"><img src="${HERO_ART[HYPERION.id].portrait}" alt=""></span></div>
        <div class="new-dock-card hero-identity"><div><small>DEPLOYED HERO <span id="new-hero-level"></span></small><strong id="new-hero-name">Hyperion</strong></div><div class="new-hero-stats"><span><small>DAMAGE</small><b id="new-damage"></b></span><span><small>ATTACK SPEED</small><b id="new-speed"></b></span><span><small>RANGE</small><b id="new-range"></b></span></div></div>
        <div class="new-dock-card new-placeholder"><small>WEAPON</small><strong>Weapon slot</strong><span>Coming later</span></div>
        <div class="new-dock-card new-runes"><small>RUNES · COMING LATER</small><div>${Array.from({ length: 6 }, (_, i) => `<span title="Rune ${i + 1} · Coming later">${i + 1}</span>`).join('')}</div></div>
        <div class="new-dock-card new-placeholder"><small>TILE BOOST</small><strong>No boost yet</strong><span>Coming later</span></div>
        <button id="new-upgrade" class="new-dock-card new-big-button"><small>LEVEL UP</small><strong>UPGRADE</strong><span id="new-upgrade-damage"></span><b id="new-upgrade-cost"></b></button>
        <button id="dock-skill-tree" class="new-dock-card new-big-button skill-button"><small>ABILITIES</small><strong>SKILL TREE</strong><span>Choose a solar path</span></button>
        <button id="close-new-hero" class="dock-close" aria-label="Close hero details">${icon('close')}</button>`;
    const removeDie = document.createElement('button');
    removeDie.type = 'button'; removeDie.id = 'remove-die-from-board'; removeDie.className = 'casino-remove-die'; removeDie.textContent = 'REMOVE';
    detail.querySelector('.hero-image').append(removeDie);
    dock.append(idle, picker, detail);
    const el = Object.fromEntries([...dock.querySelectorAll('.new-idle-dock [id], .new-altar-picker [id], .new-hero-dock [id]')].map(node => [node.id, node]));
    el['wave-stop'].title = 'Pause the current wave. Start Wave resumes it.';

    el['unlock-grid-tile'].onclick = () => {
        if (sim.unlockTile(ui.selectedSpotId)) { scene.persist(); ui.render(); }
    };
    el['add-dice-to-slot'].onclick = () => { renderPlaceGallery(); gallery.hidden = false; gallery.querySelector('.dice-place-gallery-close').focus(); };
    gallery.querySelector('.dice-place-gallery-close').onclick = () => { gallery.hidden = true; el['add-dice-to-slot'].focus(); };
    gallery.addEventListener('click', event => {
        const choice = event.target.closest('[data-place-die-id]');
        if (!choice) return;
        const tile = sim.gridTiles.find(item => item.id === ui.selectedSpotId);
        const hero = tile && sim.deployHero(tile.x, tile.y, choice.dataset.placeDieId);
        if (!hero) return;
        gallery.hidden = true; ui.select(hero.id); scene.persist(); ui.render();
    });
    function renderPlaceGallery() {
        const grid = gallery.querySelector('.dice-place-gallery-grid');
        const candidates = heroChoices.filter(choice => {
            const owned = choice.starter || sim.summonedHeroIds?.includes(choice.id);
            return owned && !sim.towers.some(hero => hero.definition.id === choice.id);
        });
        grid.innerHTML = candidates.length ? candidates.map(choice => {
            const look = DICE_LOOKS.find(die => die.heroId === choice.id) ?? DICE_LOOKS[0];
            const detailText = choice.definition?.special ?? choice.definition?.description ?? choice.title ?? look.type;
            return `<button type="button" class="dice-place-card" data-place-die-id="${choice.id}" style="--place-die-color:${look.color ?? '#e24851'}">${diePortrait(look)}<span class="dice-place-card-copy"><small>${look.rarity}</small><strong>${choice.name}</strong><span>${detailText}</span><b>PLACE DICE</b></span></button>`;
        }).join('') : '<p class="dice-place-empty">All collected dice are already on the board.</p>';
    }
    removeDie.onclick = () => {
        const hero = sim.removeHero(ui.selectedId);
        if (!hero) return;
        ui.select(null); scene.persist(); ui.render();
    };
    el['wave-start'].onclick = () => {
        if (!sim.towers.length) { sim.notify('Unlock a dice slot and add a die first.'); return; }
        sim.paused = false;
        if (sim.phase === 'ready' || sim.phase === 'intermission') sim.startWave();
        scene.persist(); ui.render();
    };
    el['wave-stop'].onclick = () => { if (sim.phase === 'combat') sim.paused = true; ui.render(); };
    el['close-altar-picker'].onclick = () => ui.select(null);
    el['close-new-hero'].onclick = () => ui.select(null);
    el['new-upgrade'].onclick = () => ui.upgrade();
    el['dock-skill-tree'].onclick = () => dock.querySelector('.solar-tree-open')?.click();
    ui.toggleSummon = () => sim.notify('Select an empty dice slot to add a die from your collection.');
    const oldSelect = ui.select.bind(ui);
    ui.select = id => { ui.selectedSpotId = null; oldSelect(id); };
    ui.selectTile = id => {
        if (!sim.gridTiles.some(tile => tile.id === id)) return;
        ui.select(null); ui.selectedSpotId = id; ui.render();
    };
    ui.selectAltar = ui.selectTile;
    const oldRender = ui.render.bind(ui);
    ui.render = () => {
        oldRender();
        if (sim.phase === 'ready' && sim.towers.length) {
            ui.text('battle-status', `Ready for wave ${sim.progression.nextWave}`);
            ui.text('wave', sim.progression.nextWave);
        }
        const hero = sim.towers.find(item => item.id === ui.selectedId);
        const altar = sim.gridTiles.find(item => item.id === ui.selectedSpotId);
        const occupiedTile = altar && sim.towers.some(item => item.slotId === altar.id);
        root.classList.toggle('casino-empty-slot-selected', !!altar && !occupiedTile);
        idle.hidden = !!hero || !!altar; picker.hidden = !altar; detail.hidden = !hero;
        el['wave-start'].disabled = !sim.towers.length || (sim.phase === 'combat' && !sim.paused);
        el['wave-stop'].disabled = sim.phase !== 'combat' || sim.paused;
        el['wave-start'].querySelector('span').textContent = sim.phase === 'combat' && sim.paused ? 'RESUME WAVE' : 'START WAVE';
        if (altar) {
            el['chosen-altar-number'].textContent = altar.label;
            const occupied = sim.towers.some(item => item.slotId === altar.id);
            el['tile-picker-title'].textContent = occupied ? 'Dice slot occupied' : altar.unlocked ? 'Empty space' : 'Locked dice slot';
            el['tile-picker-hint'].textContent = occupied ? 'Select a die to view or drag it to another slot.' : altar.unlocked ? 'Add a collected die to this space.' : `Unlock this slot. Each purchase raises the next slot's price by ${GRID_RULES.unlockCostIncrease} chips.`;
            el['unlock-grid-tile'].hidden = altar.unlocked;
            el['add-dice-to-slot'].hidden = !altar.unlocked || occupied;
            el['unlock-grid-tile'].querySelector('b').textContent = `${sim.tileUnlockCost} GOLD`;
            el['unlock-grid-tile'].disabled = sim.economy.gold < sim.tileUnlockCost;
            if (!altar.unlocked) gallery.hidden = true;
        }
        if (hero) {
            const current = hero.stats(), next = hero.stats(hero.level + 1);
            detail.querySelector('.hero-image img').src = HERO_ART[hero.definition.id]?.portrait ?? HERO_ART[HYPERION.id].portrait;
            el['new-hero-name'].textContent = hero.definition.name;
            el['new-hero-level'].textContent = `LEVEL ${hero.level}`;
            el['new-damage'].textContent = Math.round(current.damage).toLocaleString();
            el['new-speed'].textContent = `${current.attacksPerSecond.toFixed(2)}/s`;
            el['new-range'].textContent = String(Math.round(current.range));
            el['new-upgrade-damage'].textContent = `${Math.round(current.damage)} → ${Math.round(next.damage)} DAMAGE`;
            el['new-upgrade-cost'].textContent = `${hero.upgradeCost} GOLD`;
            el['new-upgrade'].disabled = sim.economy.gold < hero.upgradeCost;
            el['dock-skill-tree'].disabled = hero.definition.id !== HYPERION.id;
            el['dock-skill-tree'].querySelector('span').textContent = hero.definition.id === HYPERION.id ? 'Choose a solar path' : 'Coming later';
        }
    };
    ui.render();
}

export function installPointer(scene) {
    const sim = scene.sim, ui = scene.ui, stage = ui.root.querySelector('#game-container');
    stage.setAttribute('aria-label', 'Chess battlefield. Click a tile, unlock it with gold, and place an obtained hero. The road gaps cannot be built on.');
    let drag = null;
    const worldPoint = event => {
        const bounds = scene.game.canvas.getBoundingClientRect();
        return scene.cameras.main.getWorldPoint((event.clientX - bounds.left) * scene.scale.width / bounds.width,
            (event.clientY - bounds.top) * scene.scale.height / bounds.height);
    };
    function onPointerDown(event) {
        if (event.target !== scene.game?.canvas || ![0, 2].includes(event.button)) return;
        event.preventDefault(); event.stopPropagation();
        if (event.button === 2) { scene.cancelPlacement(); return; }
        const point = worldPoint(event);
        scene.previewPoint = { x: point.x, y: point.y };
        if (scene.placement === 'move') {
            if (sim.move(ui.selectedId, point.x, point.y)) { scene.placement = null; scene.persist(); }
            else sim.notify('Drop the die on an unlocked dice slot.');
        } else {
            const hero = sim.towers.find(item => Math.hypot(item.x - point.x, item.y - point.y) < (scene.dieVisualRadius ?? HYPERION.radius + 12));
            const altar = sim.path.spotAt(point.x, point.y);
            if (hero) { ui.select(hero.id); drag = { id: hero.id, startX: event.clientX, startY: event.clientY, active: false }; }
            else if (altar) ui.selectTile(altar.id);
            else ui.select(null);
        }
        ui.render(); scene.updatePointer();
    }
    function onPointerMove(event) {
        if (!drag) return;
        if (!drag.active && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 7) drag.active = true;
        if (!drag.active) return;
        const point = worldPoint(event);
        scene.previewPoint = { x: point.x, y: point.y };
        scene.game.canvas.style.cursor = 'grabbing';
        scene.updatePointer();
    }
    function onPointerUp(event) {
        if (!drag) return;
        const state = drag; drag = null;
        if (!state.active) return;
        const point = worldPoint(event), tile = sim.path.spotAt(point.x, point.y);
        if (tile?.unlocked && sim.move(state.id, tile.x, tile.y)) {
            scene.persist();
            scene.events?.emit?.('diceMoved');
        } else sim.notify('Drop the die on an unlocked dice slot.');
        ui.render(); scene.updatePointer();
    }
    stage.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    scene.updatePointer = () => {
        if (!scene.game?.canvas) return;
        const point = scene.previewPoint;
        const hero = point && sim.towers.some(item => Math.hypot(item.x - point.x, item.y - point.y) < (scene.dieVisualRadius ?? HYPERION.radius + 12));
        if (drag?.active) { scene.game.canvas.style.cursor = 'grabbing'; return; }
        scene.game.canvas.style.cursor = hero || point && sim.path.spotAt(point.x, point.y) ? 'pointer' : scene.placement ? 'not-allowed' : 'default';
    };
    const oldDestroy = ui.destroy.bind(ui);
    ui.destroy = () => {
        stage.removeEventListener('pointerdown', onPointerDown, true);
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerup', onPointerUp, true);
        oldDestroy();
    };
}

function installAltarRendering(scene) {
    const sim = scene.sim;
    const oldDraw = scene.drawUnits.bind(scene);
    scene.drawUnits = function drawBuildableAltars(time) {
        // The original ambient effect expects at least one spot. Feed it a
        // temporary anchor until the first player-built altar exists.
        const spotAt = sim.path.spotAt;
        MAP.summonSpots.push(...(sim.altars.length ? sim.altars : [{ id: -1, x: MAP.portal.x, y: MAP.portal.y }]));
        sim.path.spotAt = () => null;
        try { oldDraw(time); }
        finally { sim.path.spotAt = spotAt; MAP.summonSpots.length = 0; }
        if (!this.altarSprites) return;
        this.altarShadows ??= new Map();
        for (const altar of sim.altars) {
            const art = MEADOW_ALTARS.normal;
            if (!this.altarSprites.has(altar.id)) {
                const sprite = this.add.image(altar.x, altar.y + art.yOffset, ALTAR_TEXTURE, MEADOW_ART.altar.frame)
                    .setDisplaySize(art.width, art.height).setOrigin(.5, .44).setDepth(-9);
                this.altarShadows.set(altar.id, contactShadow(this, altar.x, altar.y + 17, art.width * 1.16, 25, -9.1, .6));
                this.altarSprites.set(altar.id, sprite);
            }
            this.altarSprites.get(altar.id).setPosition(altar.x, altar.y + art.yOffset);
            this.altarShadows.get(altar.id)?.setPosition(altar.x + art.width * 1.16 * .06, altar.y + 19);
        }
        const g = this.altarHighlights;
        g.clear();
        for (const altar of sim.altars) {
            const focused = uiFocus(this.ui, altar.id) || this.previewPoint && sim.path.spotAt(this.previewPoint.x, this.previewPoint.y)?.id === altar.id;
            if (!focused) continue;
            g.lineStyle(2, 0xe24851, .9).strokeEllipse(altar.x, altar.y, 70, 49);
        }
        if (this.placement === 'build-altar' && this.previewPoint) {
            const { x, y } = this.previewPoint;
            const valid = sim.canBuildAltar(Math.round(x), Math.round(y)) && sim.economy.gold >= ALTAR_RULES.cost;
            g.fillStyle(valid ? 0xe24851 : 0x8c8588, .14).fillCircle(x, y, ALTAR_RULES.radius);
            g.lineStyle(2, valid ? 0xe24851 : 0xaaa4a7, .9).strokeCircle(x, y, ALTAR_RULES.radius);
            this.heroPreview?.setVisible(false);
        }
    };
}

const uiFocus = (ui, altarId) => ui.selectedSpotId === altarId
    || ui.scene.sim.towers.some(hero => hero.id === ui.selectedId && hero.slotId === altarId);
