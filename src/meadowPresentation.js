import './meadowPresentation.css';
import './citadel/citadel.css';
import { MEADOW_STYLE } from './meadowV2/Palette.js';
import { integrateAltarArtwork } from './meadowV2/Battlefield.js';

// Presentation extensions compose with the existing picker, skills and saving.
export function installMeadowPresentation(scene) {
    const ui = scene.ui, root = ui.root;
    root.classList.add('cohesive-meadow', 'marble-citadel');
    const dock = root.querySelector('.management-dock');
    const detail = root.querySelector('.guardian-detail');
    const guidance = document.createElement('div');
    guidance.className = 'dock-guidance';
    guidance.innerHTML = '<strong>Marble Citadel</strong><span>Select a sacred altar to summon, or a guardian to upgrade.</span>';
    document.title = 'Mythbound - Marble Citadel';
    dock.insertBefore(guidance, dock.querySelector('.expedition-controls'));
    const render = ui.render.bind(ui);
    ui.render = function renderContextualDock() {
        render();
        const selected = this.sim.towers.some(tower => tower.id === this.selectedId);
        const choosing = this.selectedSpotId != null;
        root.classList.toggle('guardian-selected', selected);
        detail.hidden = !selected || choosing;
        guidance.hidden = selected || choosing;
    };
    ui.render();

    // Heroes get a clear contact shadow. Selection rings are contextual, not a
    // permanent ring around every character and another ring around its altar.
    scene.drawHeroMarker = function drawReadableHeroMarker(g, hero, ghost = false, valid = true) {
        const selected = this.ui.selectedId === hero.id;
        g.fillStyle(MEADOW_STYLE.shadow, ghost ? .22 : .5).fillEllipse(hero.x + 3, hero.y + 9, 35, 13);
        if (selected || ghost) {
            const color = ghost && !valid ? 0xc58b78 : MEADOW_STYLE.gold;
            g.lineStyle(1.5, color, .8).strokeEllipse(hero.x, hero.y + 7, 43, 19);
        }
    };
    const create = scene.create.bind(scene);
    scene.create = function createCohesivePresentation() {
        create();
        this.enemyContrast = this.add.graphics().setDepth(9.5);
    };
    const update = scene.update.bind(scene);
    scene.update = function updateCohesivePresentation(time, delta) {
        update(time, delta);
        integrateAltarArtwork(this);
        const g = this.enemyContrast;
        if (!g) return;
        g.clear();
        for (const enemy of this.sim.enemies) {
            const { x, y } = enemy;
            g.fillStyle(0x152c28, .48).fillEllipse(x + 3, y + 10, 31, 12);
            g.fillStyle(0x20232a, .9);
            if (enemy.type === 'fast') g.fillTriangle(x, y - 15, x - 12, y + 9, x + 12, y + 9);
            else {
                g.fillRoundedRect(x - 10.5, y - 11.5, 21, 24, 8);
                g.fillTriangle(x - 10, y + 3, x - 16, y + 13, x + 10, y + 11);
            }
        }
    };
}
