import { enemyDisplayPosition } from './casino/combatReadability.js';
import { ENEMY_ART, addEnemyFrames, drawEnemies } from './game/enemies/rendering.js';
import { ENEMY_ARCHETYPES } from './game/enemies/archetypes.js';
import { traitBadges, abilityBadges, enemyGuide, escapeGuideText } from './casino/fieldGuide.js';
import { enemyWaveDefinition } from './game/enemies/compositions.js';
import { isBurning } from './game/combat/statuses.js';
import { formatNumber as fmt } from './game/utils/format.js';
import './enemyPresentation.css';

export function installEnemyPresentation(scene, { rendering = true } = {}) {
    if (rendering) installEnemyArt(scene);
    installEnemyInspector(scene);
}

function installEnemyArt(scene) {
    const preload = scene.preload.bind(scene);
    scene.preload = function preloadEnemyAtlas() { preload(); this.load.image(ENEMY_ART.key, ENEMY_ART.url); };
    const create = scene.create.bind(scene);
    scene.create = function createEnemyPresentation() {
        create(); addEnemyFrames(this);
        this.enemySprites = new Map(); this.enemyGraphics = this.add.graphics().setDepth(14);
        this.events.once('shutdown', () => { for (const display of this.enemySprites.values()) { display.sprite.destroy(); display.label.destroy(); } this.enemySprites.clear(); });
    };
    // Replace only the enemy paint pass. The live enemy collection must remain
    // available to hero targeting and animation throughout the rest of drawing.
    scene.drawEnemyUnits = function drawWithEnemyAtlas(_legacyGraphics, time) {
        drawEnemies(this, time);
    };
    const update = scene.update.bind(scene);
    scene.update = function updateEnemyPresentation(time, delta) {
        update(time, delta); this.enemyContrast?.clear();
    };
}

const traitLabels = traits => `<div class="guide-badges">${traitBadges(traits)}</div>`;
const descriptions = definition => enemyGuide(definition).abilities.map(a => `<li>${abilityBadges([a])}<p>${escapeGuideText(a.description)}</p></li>`).join('');

function installEnemyInspector(scene) {
    const ui = scene.ui, sim = scene.sim;
    const world = ui.root.querySelector('.world-stage');
    const preview = document.createElement('details');
    preview.className = 'enemy-wave-preview casino-static';
    preview.innerHTML = '<summary><span>SCOUT THE WAVE</span><b class="enemy-preview-number"></b></summary><div class="enemy-preview-content"></div>';
    const panel = document.createElement('aside');
    panel.className = 'enemy-inspector casino-static'; panel.hidden = true; panel.setAttribute('aria-label', 'Inspected enemy');
    panel.innerHTML = '<button class="enemy-inspector-close" aria-label="Close enemy details">×</button><small>ENEMY INTELLIGENCE</small><h3></h3><div class="enemy-inspector-stats"></div><b class="guide-fact-label">ENEMY TRAITS</b><div class="enemy-inspector-traits"></div><b class="guide-fact-label">ABILITIES</b><ul class="enemy-inspector-abilities"></ul><p class="enemy-inspector-lore"></p><p class="enemy-inspector-status"></p><p class="enemy-inspector-resistance"></p>';
    world.append(preview, panel);
    const close = () => { ui.selectedEnemyId = null; panel.hidden = true; };
    panel.querySelector('button').onclick = close;
    const select = ui.select.bind(ui);
    ui.select = (...args) => { close(); return select(...args); };
    const selectAltar = ui.selectAltar?.bind(ui);
    if (selectAltar) ui.selectAltar = (...args) => { close(); return selectAltar(...args); };
    const stage = ui.root.querySelector('#game-container');
    const selectEnemy = event => {
        if (event.button !== 0 || event.target !== scene.game?.canvas || scene.placement) return;
        const bounds = scene.game.canvas.getBoundingClientRect();
        const point = scene.cameras.main.getWorldPoint((event.clientX - bounds.left) * scene.scale.width / bounds.width, (event.clientY - bounds.top) * scene.scale.height / bounds.height);
        const enemy = sim.enemies.filter(e => { const p = enemyDisplayPosition(e, sim.path); return e.alive && Math.hypot(point.x - p.x, point.y - (p.y - 10)) <= (scene.enemyVisualHeight?.(e) ?? e.definition.art.height) * .48; })
            .sort((a, b) => b.progress - a.progress)[0];
        if (!enemy) { close(); return; }
        event.preventDefault(); event.stopImmediatePropagation();
        ui.select(null); ui.selectedEnemyId = enemy.id; preview.open = false; ui.render();
    };
    // Capture on the parent before the existing altar listener on the canvas host.
    world.addEventListener('pointerdown', selectEnemy, true);
    let previewKey = '', inspectedDefinition = null;
    const render = ui.render.bind(ui);
    ui.render = () => {
        render();
        if (sim.phase === 'combat') ui.el['wave-fill'].style.width = `${Math.max(0, Math.min(100, 100 * (1 - sim.waves.remaining(sim.enemies.length) / sim.waves.definition.count)))}%`;
        const wave = sim.phase === 'combat' ? sim.wave : sim.progression.nextWave;
        if (previewKey !== wave) {
            previewKey = wave;
            const definition = enemyWaveDefinition(wave);
            preview.querySelector('.enemy-preview-number').textContent = `WAVE ${wave}`;
            preview.querySelector('.enemy-preview-content').innerHTML = `<small>${definition.composition}${definition.boss ? " ? BOSS" : ""}</small><p>${definition.purpose}</p><small>${definition.sections.length} formations ? ${definition.count} enemies</small>` + definition.preview.map(({ id, count }) => {
                const d = ENEMY_ARCHETYPES[id];
                return `<div class="enemy-preview-entry"><b>${d.name}<em>×${count}</em></b>${traitLabels(d.traits)}<div class="guide-badges">${abilityBadges(enemyGuide(d).abilities)}</div></div>`;
            }).join('');
        }
        const enemy = sim.enemies.find(e => e.alive && e.id === ui.selectedEnemyId);
        panel.hidden = !enemy;
        if (!enemy) { ui.selectedEnemyId = null; inspectedDefinition = null; return; }
        if (inspectedDefinition !== enemy.definition) {
            inspectedDefinition = enemy.definition;
            panel.querySelector('h3').textContent = enemy.label ?? enemy.definition.name;
            panel.querySelector('.enemy-inspector-traits').innerHTML = traitLabels(enemy.traits);
            panel.querySelector('.enemy-inspector-abilities').innerHTML = enemy.abilitiesDisabled ? '<li>Minion · no secondary abilities or chip reward.</li>' : descriptions(enemy.definition);
            panel.querySelector('.enemy-inspector-lore').textContent = enemyGuide(enemy.definition).lore;
        }
        panel.querySelector('.enemy-inspector-stats').innerHTML = `<span>HP <b>${fmt(enemy.hp)} / ${fmt(enemy.maxHP)}</b></span>${enemy.shieldMax ? `<span>Shield <b>${fmt(enemy.shield)} / ${fmt(enemy.shieldMax)}</b></span>` : ''}<span>Speed <b>${enemy.speed.toFixed(1)}</b></span>`;
        const statuses = [...new Set([...(enemy.statuses?.values() ?? [])].filter(s => s.remaining > 0).map(s => s.name))];
        if (isBurning(enemy)) statuses.push('Sunscorch · regeneration suppressed');
        if (enemy.solarIllumination?.size) statuses.push('Illuminated');
        panel.querySelector('.enemy-inspector-status').textContent = `Active: ${statuses.join(', ') || 'None'}`;
        const armor = enemy.definition.abilities.find(a => a.id === 'armor');
        const adaptive = enemy.abilityState.adaptive;
        const active = [...(enemy.statuses?.values() ?? [])].filter(s => s.remaining > 0);
        const phaseReduction = Math.max(0, ...active.map(s => s.damageReduction ?? 0));
        const formationReduction = Math.max(0, ...active.map(s => s.formationReduction ?? 0));
        const resistance = [armor ? `Physical reduction ${Math.round(armor.physicalReduction * 100)}% · magic bypasses armor` : '', adaptive?.resistance ? `${adaptive.type} resistance ${Math.round(adaptive.resistance * 100)}%` : '', phaseReduction ? `Active resistance ${Math.round(phaseReduction * 100)}%` : '', formationReduction ? `Formation protection ${Math.round(formationReduction * 100)}%` : '', enemy.definition.boss && enemy.abilityState.fury ? `Combat phase ${enemy.phase}/3` : ''].filter(Boolean);
        panel.querySelector('.enemy-inspector-resistance').textContent = resistance.join(' · ') || 'No innate resistance. Trait labels confer no hidden defenses.';
    };
    const destroy = ui.destroy.bind(ui);
    ui.destroy = () => { world.removeEventListener('pointerdown', selectEnemy, true); destroy(); };
    ui.render();
}
