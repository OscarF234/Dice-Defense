import { HYPERION } from './game/config.js';
import { HERO_ART } from './game/art/heroArt.js';
import { icon } from './game/ui/GameUI.js';

// Add more choices here once their playable definitions are implemented.
const HERO_CHOICES = [{ definition: HYPERION, art: HERO_ART[HYPERION.id] }];

export function installAltarPicker(scene) {
    const ui = scene.ui;
    const dock = ui.root.querySelector('.management-dock');
    const roster = dock.querySelector('.hero-roster');
    const detail = dock.querySelector('.guardian-detail');
    const stage = ui.root.querySelector('#game-container');
    stage.setAttribute('aria-label', 'Battlefield. Click an empty sacred altar, then choose a hero in the bottom menu. Click a guardian to upgrade.');
    if (!scene.sim.towers.length && scene.sim.message.startsWith('Green Meadow.')) {
        scene.sim.message = 'Green Meadow. Click an empty altar, then choose a hero below.';
    }
    const picker = document.createElement('section');
    picker.className = 'altar-picker';
    picker.setAttribute('aria-label', 'Choose a hero for the selected altar');
    picker.hidden = true;
    picker.innerHTML = `
        <div class="altar-picker-header">
            <div><small class="dock-label">SELECTED ALTAR <span id="altar-number"></span></small><strong id="altar-name"></strong><span id="altar-role"></span></div>
            <button id="close-altar" class="icon-button" aria-label="Close hero selection">${icon('close')}</button>
        </div>
        <div class="altar-hero-list">${HERO_CHOICES.map(({ definition, art }) => `
            <button class="altar-hero-choice" data-hero-id="${definition.id}" aria-label="Summon ${definition.name} for ${definition.cost} gold">
                <span class="altar-hero-portrait"><img src="${art.portrait}" alt="" draggable="false"></span>
                <span class="altar-hero-copy"><strong>${definition.name}</strong><small>${definition.title}</small><b>${icon('gold')} ${definition.cost} gold</b></span>
            </button>`).join('')}</div>`;
    dock.insertBefore(picker, dock.querySelector('.expedition-controls'));

    const number = picker.querySelector('#altar-number');
    const name = picker.querySelector('#altar-name');
    const role = picker.querySelector('#altar-role');
    const choices = [...picker.querySelectorAll('[data-hero-id]')];
    let selectedSpot = null;

    function sync() {
        ui.selectedSpotId = selectedSpot?.id ?? null;
        ui.root.classList.toggle('altar-open', !!selectedSpot);
        picker.hidden = !selectedSpot;
        roster.hidden = !!selectedSpot;
        detail.hidden = !!selectedSpot;
        if (selectedSpot) {
            number.textContent = String(selectedSpot.id).padStart(2, '0');
            name.textContent = selectedSpot.name;
            role.textContent = selectedSpot.role;
        }
        for (const choice of choices) {
            const hero = HERO_CHOICES.find(({ definition }) => definition.id === choice.dataset.heroId)?.definition;
            choice.disabled = !hero || scene.sim.economy.gold < hero.cost;
        }
    }

    const originalRender = ui.render.bind(ui);
    ui.render = function renderWithAltarPicker() { originalRender(); sync(); };
    const originalSelect = ui.select.bind(ui);
    ui.select = function selectWithAltarPicker(id) {
        selectedSpot = null;
        originalSelect(id);
        sync();
    };
    const originalToggleSummon = ui.toggleSummon.bind(ui);
    ui.toggleSummon = function toggleWithAltarPicker() {
        if (selectedSpot) summon(HYPERION.id);
        else originalToggleSummon();
    };
    const originalDrawUnits = scene.drawUnits.bind(scene);
    scene.drawUnits = function drawUnitsWithSelectedAltar(time) {
        originalDrawUnits(time);
        if (!selectedSpot || !this.altarHighlights) return;
        const spot = selectedSpot;
        this.altarHighlights.lineStyle(2.5, 0xffdfa0, 0.95);
        this.altarHighlights.strokeEllipse(spot.x, spot.y - (spot.elite ? 4 : 0), spot.elite ? 71 : 61, spot.elite ? 51 : 45);
    };

    function summon(heroId) {
        const choice = HERO_CHOICES.find(({ definition }) => definition.id === heroId);
        if (!selectedSpot || !choice) return;
        const spot = selectedSpot;
        if (scene.sim.towers.some(hero => hero.slotId === spot.id)) { ui.select(null); return; }
        const hero = scene.sim.place(spot.x, spot.y);
        if (hero) { ui.select(hero.id); scene.persist(); }
        else scene.sim.notify(`Not enough gold to summon ${choice.definition.name}.`);
        ui.render();
    }

    picker.querySelector('#close-altar').addEventListener('click', () => ui.select(null));
    picker.querySelector('.altar-hero-list').addEventListener('click', event => {
        const button = event.target.closest('[data-hero-id]');
        if (button && !button.disabled) summon(button.dataset.heroId);
    });

    // Capture empty altar clicks before the existing direct-summon handler.
    function onStagePointerDown(event) {
        if (event.button !== 0 || scene.placement === 'move' || !scene.game?.canvas || event.target !== scene.game.canvas) return;
        const rect = scene.game.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = (event.clientX - rect.left) * scene.scale.width / rect.width;
        const y = (event.clientY - rect.top) * scene.scale.height / rect.height;
        const world = scene.cameras.main.getWorldPoint(x, y);
        const spot = scene.sim.path.spotAt(world.x, world.y);
        if (!spot || scene.sim.towers.some(hero => hero.slotId === spot.id)) return;
        event.preventDefault();
        event.stopPropagation();
        selectedSpot = spot;
        ui.selectedId = null;
        scene.placement = null;
        scene.previewPoint = { x: world.x, y: world.y };
        ui.render();
        scene.updatePointer();
    }
    stage.addEventListener('pointerdown', onStagePointerDown, true);
    const originalDestroy = ui.destroy.bind(ui);
    ui.destroy = function destroyWithAltarPicker() {
        stage.removeEventListener('pointerdown', onStagePointerDown, true);
        originalDestroy();
    };
    sync();
}
