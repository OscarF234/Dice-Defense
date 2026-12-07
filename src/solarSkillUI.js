import { HYPERION } from './game/config.js';
import { SOLAR_BRANCHES, SOLAR_EFFECTS, SOLAR_SKILLS, solarSkillGate } from './solarSkills.js';
import { chipIcon } from './casino/config.js';
import { formatNumber } from './game/utils/format.js';

const glyphs = {
    shot: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2"/>',
    flame: '<path d="M12 22c5 0 8-3.5 8-8 0-3-1.5-5-4-7 .2 3-1.2 4.5-2.5 5C13 8 10.5 5 9 3 9 7 4 9 4 14c0 4.5 3 8 8 8Z"/>',
    sunrise: '<path d="M2 18h20M5 15a7 7 0 0 1 14 0M12 2v4M4 6l2 2m14-2-2 2"/>',
    bolt: '<path d="m13 2-9 11h7l-1 9 10-12h-7l1-8Z"/>',
    flare: '<circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5M4 4l4 4m8 8 4 4M20 4l-4 4m-8 8-4 4"/>',
    nova: '<circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="7"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2"/>',
    ray: '<path d="M3 20 13 4l2 8 6 2-18 6Z"/><path d="M15 3v3m5 1-2 2"/>',
    blessing: '<path d="M12 21s-8-4.5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6.5-8 11-8 11Z"/><path d="M12 4v7m-3-3h6"/>',
    halo: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M6 13a6 6 0 0 0 12 0M12 13v8m-4-4h8"/>',
    chariot: '<path d="M3 8h13l3 6H5L3 8ZM5 14h15M7 18h11"/><circle cx="8" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M13 3v5m-3-3 3-2 3 2"/>',
    trail: '<path d="M2 16c4-6 8-6 12-2s6 3 8-3M2 21c4-6 8-6 12-2s6 3 8-3"/><path d="M4 6c2 1 3 2 3 4m5-7c2 1 3 2 3 4"/>',
    circuit: '<circle cx="12" cy="12" r="8"/><path d="M4 12h4l2-4 3 8 2-4h5"/>'
};
const svg = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[key]}</svg>`;

function node(id) {
    const skill = SOLAR_SKILLS[id];
    const gate = solarSkillGate(id);
    const requirement = skill.requires.length ? skill.requires.map(previous => SOLAR_SKILLS[previous].name).join(', ') : 'Solar Shot';
    return `<button type="button" class="solar-tree-node" data-skill="${id}">
        <span class="solar-node-icon">${svg(skill.icon)}</span>
        <span class="solar-node-copy"><strong>${skill.name}</strong><span>${skill.description}</span><small>Requires ${requirement} · Die level ${gate.level}</small></span>
        <span class="solar-node-meta"><b>${chipIcon(true)} ${formatNumber(gate.blackCost)}</b><em data-status="${id}">LOCKED</em></span>
    </button>`;
}

export function installSolarSkillUI(scene) {
    const ui = scene.ui;
    const dock = ui.root.querySelector('.management-dock');
    const footer = dock.querySelector('.upgrade-footer');
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'solar-tree-open';
    open.textContent = 'Skills';
    open.title = 'Open Hyperion ability tree';
    footer.insertBefore(open, footer.querySelector('#move'));

    const panel = document.createElement('section');
    panel.className = 'solar-tree-panel';
    panel.setAttribute('aria-label', 'Hyperion ability tree');
    panel.hidden = true;
    panel.innerHTML = `
        <header class="solar-tree-heading"><div><small>HYPERION · ABILITY TREE</small><h2>Path of the Sun</h2><p>Gold upgrades here are separate from level and damage upgrades.</p></div><button type="button" class="solar-tree-close" aria-label="Close ability tree">×</button></header>
        <div class="solar-tree-scroll">
            <div class="solar-tree-trunk">
                <div class="solar-tree-node innate"><span class="solar-node-icon">${svg('shot')}</span><span class="solar-node-copy"><strong>Solar Shot</strong><span>Existing projectile attack. Every fifth shot triggers Solar Burst.</span></span><span class="solar-node-meta"><em>UNLOCKED</em></span></div>
                ${node('sunscorch')}${node('awakening')}
            </div>
            <div class="solar-tree-branches">${Object.entries(SOLAR_BRANCHES).map(([id, branch]) => `
                <div class="solar-tree-branch" data-branch="${id}"><h3>${branch.name}</h3>${branch.nodes.map(node).join('')}</div>`).join('')}</div>
        </div>
        <footer class="solar-tree-footer"><span class="solar-tree-guidance">Choose one evolution after Solar Awakening.</span><button type="button" class="solar-respec">Respecialize</button></footer>`;
    dock.append(panel);

    let isOpen = false;
    const buttons = [...panel.querySelectorAll('[data-skill]')];
    const respec = panel.querySelector('.solar-respec');
    const guidance = panel.querySelector('.solar-tree-guidance');
    const selectedHero = () => scene.sim.towers.find(hero => hero.id === ui.selectedId && hero.definition.id === HYPERION.id);

    function sync() {
        const hero = selectedHero();
        if (!hero || ui.selectedSpotId !== null) isOpen = false;
        panel.hidden = !isOpen;
        open.hidden = !hero || ui.selectedSpotId !== null;
        open.setAttribute('aria-expanded', String(isOpen));
        if (!hero) return;
        for (const button of buttons) {
            const id = button.dataset.skill;
            const status = scene.solarSkills.status(hero, id);
            button.dataset.state = status;
            button.disabled = status !== 'available';
            button.querySelector('[data-status]').textContent = status === 'unlocked' ? 'UNLOCKED'
                : status === 'available' ? 'AVAILABLE' : status === 'unaffordable' ? 'NEED CHIPS'
                    : status === 'need-level' ? `NEED LV ${solarSkillGate(id).level}`
                    : status === 'need-black' ? 'NEED BLACK CHIPS'
                    : status === 'incompatible' ? 'OTHER PATH' : 'LOCKED';
            button.setAttribute('aria-label', `${SOLAR_SKILLS[id].name}, ${solarSkillGate(id).blackCost} black chips, die level ${solarSkillGate(id).level}, ${status}. ${SOLAR_SKILLS[id].description}`);
        }
        for (const branch of panel.querySelectorAll('[data-branch]')) {
            branch.classList.toggle('chosen', hero.solarSkills.branch === branch.dataset.branch);
            branch.classList.toggle('excluded', !!hero.solarSkills.branch && hero.solarSkills.branch !== branch.dataset.branch);
        }
        const invested = hero.solarGoldPaid.filter(id => SOLAR_SKILLS[id].branch)
            .reduce((total, id) => total + SOLAR_SKILLS[id].cost, 0);
        const blackInvested = hero.solarBlackPaid.filter(id => SOLAR_SKILLS[id].branch)
            .reduce((total, id) => total + solarSkillGate(id).blackCost, 0);
        respec.disabled = !hero.solarSkills.branch || scene.sim.phase === 'combat';
        respec.textContent = invested || blackInvested
            ? `Respecialize · refund ${blackInvested} black chips${invested ? ` + ${formatNumber(invested)} chips` : ''}` : 'Respecialize';
        guidance.textContent = hero.solarSkills.branch
            ? `${SOLAR_BRANCHES[hero.solarSkills.branch].name} selected · Respecialize between waves to choose another path.`
            : 'Choose one evolution after Solar Awakening.';
    }

    open.addEventListener('click', () => { isOpen = !isOpen; sync(); });
    panel.querySelector('.solar-tree-close').addEventListener('click', () => { isOpen = false; sync(); });
    panel.addEventListener('click', event => {
        const button = event.target.closest('[data-skill]');
        if (!button || button.disabled) return;
        if (scene.solarSkills.buy(selectedHero(), button.dataset.skill)) ui.render();
    });
    respec.addEventListener('click', () => {
        if (scene.solarSkills.respec(selectedHero())) ui.render();
    });
    const originalRender = ui.render.bind(ui);
    ui.render = function renderWithSolarTree() { originalRender(); sync(); };
    const originalSelect = ui.select.bind(ui);
    ui.select = function selectWithSolarTree(id) {
        if (id === null) isOpen = false;
        originalSelect(id);
        sync();
    };

    // Draw short-lived status cues and the chariot without touching hero artwork.
    const originalCreate = scene.create.bind(scene);
    scene.create = function createWithSolarEffects() {
        originalCreate();
        this.solarAuraGraphics = this.add.graphics().setDepth(4);
        this.solarEffectGraphics = this.add.graphics().setDepth(15);
    };
    const originalHandleEvents = scene.handleEvents.bind(scene);
    scene.handleEvents = function handleSolarEvents() {
        for (const event of this.sim.events) {
            if (event.type === 'solarFlare') this.ring(event.x, event.y, event.radius, 0xffd56f, 400);
            if (event.type === 'supernova') {
                this.ring(event.x, event.y, event.radius * 0.7, 0xffd15b, 650);
                this.ring(event.x, event.y, event.radius, 0xffefac, 850);
                if (!this.reducedMotion) {
                    const flash = this.add.circle(event.x, event.y, 28, 0xffd773, 0.64).setDepth(19);
                    this.tweens.add({ targets: flash, scale: 5, alpha: 0, duration: 620, onComplete: () => flash.destroy() });
                }
                for (const target of event.targets.slice(0, 8)) this.ring(target.x, target.y, 35, 0xffdf86, 460);
            }
        }
        originalHandleEvents();
    };
    const originalUpdate = scene.update.bind(scene);
    scene.update = function updateWithSolarEffects(time, delta) {
        originalUpdate(time, delta);
        if (!this.solarEffectGraphics) return;
        const effects = this.solarEffectGraphics, aura = this.solarAuraGraphics;
        effects.clear(); aura.clear();
        for (const hero of this.sim.towers) {
            if (hero.definition.id !== HYPERION.id || !hero.solarSkills) continue;
            if (hero.solarSkills.purchased.includes('eternalDawn')) {
                aura.lineStyle(1.3, 0xffdfa0, 0.2).strokeCircle(hero.x, hero.y, SOLAR_EFFECTS.dawn.auraRadius);
            }
            for (const trail of hero.solarRuntime.trails) {
                const point = this.sim.path.at(trail.progress);
                effects.fillStyle(0xf9a841, Math.min(0.28, trail.remaining / SOLAR_EFFECTS.chariot.trailDuration * 0.28));
                effects.fillCircle(point.x, point.y, 12);
            }
            const chariot = hero.solarRuntime.chariot;
            if (chariot) {
                const point = this.sim.path.at(chariot.progress), x = point.x, y = point.y;
                effects.fillStyle(0xffd164, 0.16).fillCircle(x, y, 22);
                effects.fillStyle(0xa9652b).fillRoundedRect(x - 13, y - 4, 26, 10, 3);
                effects.lineStyle(2, 0xffe4a0, 0.95).strokeRoundedRect(x - 13, y - 4, 26, 10, 3);
                effects.fillStyle(0xffd878).fillCircle(x - 8, y + 9, 4).fillCircle(x + 8, y + 9, 4);
                effects.fillStyle(0xffedb0).fillTriangle(x, y - 15, x - 5, y - 5, x + 5, y - 5);
            }
        }
        for (const enemy of this.sim.enemies) {
            if (enemy.solarBurns?.size) {
                effects.fillStyle(0xff9a42, 0.9).fillCircle(enemy.x - 6, enemy.y - 28, 3);
                effects.fillStyle(0xffdf81, 0.95).fillTriangle(enemy.x - 8, enemy.y - 29, enemy.x - 6, enemy.y - 35, enemy.x - 4, enemy.y - 29);
            }
            if (enemy.solarIllumination?.size) {
                effects.lineStyle(1.5, 0xffe8a4, 0.9).strokeCircle(enemy.x + 6, enemy.y - 29, 4);
            }
        }
    };
    sync();
}
