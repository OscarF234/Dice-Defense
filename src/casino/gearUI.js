import { GEAR_MAX_TIER, POKER_WEAPONS } from './equipment.js';
import { GEAR_RULES, gearCount, bestGearTier } from './gear.js';
import './gear.css';

const patterns = POKER_WEAPONS.slice(1);

export function installGearUI(scene) {
    const root = scene.ui.root, nav = root.querySelector('.hud-actions');
    if (!nav) return;
    const opener = document.createElement('button');
    opener.type = 'button'; opener.className = 'casino-gear-open';
    opener.innerHTML = '<span class="casino-gear-icon">♠</span><span>Patterns</span>';
    nav.insertBefore(opener, nav.children[1] ?? null);
    const backdrop = document.createElement('div');
    backdrop.className = 'casino-gear-backdrop'; backdrop.hidden = true;
    const panel = document.createElement('section');
    panel.className = 'casino-gear-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'Attack-pattern gear');
    panel.innerHTML = '<header><div><small>ATTACK-PATTERN GEAR</small><h2>Poker Patterns</h2><p class="casino-gear-progress"></p></div><button type="button" class="casino-gear-close" aria-label="Close patterns">×</button></header>'
        + '<div class="casino-gear-intro"><strong>Unlock patterns with Gold Chips</strong><span>Each attack pattern costs 20 Gold Chips in a die’s Attack Pattern panel. Duplicate unlocks merge 2:1 into the next tier.</span></div>'
        + '<div class="casino-gear-context"></div><div class="casino-gear-items"></div>'
        + '<footer>Equip a poker pattern on the selected die. High Card has no added attack. Merge patterns between waves.</footer>';
    root.append(backdrop, panel);
    const selected = () => scene.sim.towers.find(hero => hero.id === scene.ui.selectedId && hero.equipment);
    const close = () => {
        panel.hidden = backdrop.hidden = true; opener.focus();
    };
    opener.onclick = () => { panel.hidden = backdrop.hidden = false; render(); panel.querySelector('.casino-gear-close').focus(); };
    backdrop.onclick = close; panel.querySelector('.casino-gear-close').onclick = close;
    const onKey = event => { if (event.key === 'Escape' && !panel.hidden) close(); };
    window.addEventListener('keydown', onKey); scene.events?.once?.('shutdown', () => window.removeEventListener('keydown', onKey));
    panel.onclick = event => {
        const merge = event.target.closest('[data-merge]');
        if (merge) { scene.sim.mergeGear('weapons', merge.dataset.merge, Number(merge.dataset.tier)); render(); return; }
        const equip = event.target.closest('[data-equip]'), hero = selected();
        if (equip && hero) { scene.sim.equipGear(hero.id, 'weapons', equip.dataset.equip); render(); }
    };
    const render = () => {
        if (panel.hidden) return;
        const sim = scene.sim, hero = selected(), inventory = sim.gearInventory;
        panel.querySelector('.casino-gear-progress').textContent = 'Owned patterns are saved to your collection.';
        panel.querySelector('.casino-gear-context').textContent = hero
            ? `Selected: ${hero.definition.name} · choose a pattern to equip it.`
            : 'Select a die on the board to equip its pattern. Merge duplicates here between waves.';
        const canMerge = ['ready', 'intermission'].includes(sim.phase);
        panel.querySelector('.casino-gear-items').innerHTML = patterns.map(item => {
            const tier = bestGearTier(inventory, 'weapons', item.id), equipped = hero && POKER_WEAPONS[hero.equipment.weapon].id === item.id;
            const stacks = Array.from({ length: GEAR_MAX_TIER }, (_, i) => {
                const count = gearCount(inventory, 'weapons', item.id, i + 1);
                if (!count) return '';
                return `<span class="casino-gear-stack"><b>T${i + 1} × ${count}</b>${i + 1 < GEAR_MAX_TIER
                    ? `<button type="button" data-merge="${item.id}" data-tier="${i + 1}" ${count < 2 || !canMerge ? 'disabled' : ''}>MERGE 2 → T${i + 2}</button>`
                    : '<em>MAX</em>'}</span>`;
            }).join('');
            const action = equipped ? 'EQUIPPED' : tier ? `EQUIP T${tier}` : 'NOT OWNED';
            return `<article class="casino-gear-item ${tier ? 'owned' : ''}"><div class="casino-gear-item-title"><span class="casino-gear-token">♠</span><div><strong>${item.name} · ${item.attackPattern}</strong><small>${item.description}</small></div></div><button type="button" data-equip="${item.id}" ${!hero || !tier || equipped ? 'disabled' : ''}>${action}</button><div class="casino-gear-stacks">${stacks || '<span class="casino-gear-empty">Unlock for 20 Gold Chips</span>'}</div></article>`;
        }).join('');
    };
    const previousRender = scene.ui.render.bind(scene.ui);
    scene.ui.render = (...args) => { const result = previousRender(...args); render(); return result; };
    return { open: () => opener.click(), close, render };
}
