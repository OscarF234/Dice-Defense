import { GEAR_MAX_TIER, POKER_WEAPONS, SYMBOL_RUNES, equipmentCritDescription } from './equipment.js';
import { GEAR_RULES, gearCount, bestGearTier } from './gear.js';
import './gear.css';

const groups = { weapons: POKER_WEAPONS.slice(1), runes: SYMBOL_RUNES };
const label = category => category === 'weapons' ? 'WEAPONS' : 'RUNES';

export function installGearUI(scene) {
    const root = scene.ui.root, nav = root.querySelector('.hud-actions');
    if (!nav) return;
    const opener = document.createElement('button');
    opener.type = 'button'; opener.className = 'casino-gear-open';
    opener.innerHTML = '<span class="casino-gear-icon">◆</span><span>Gear</span>';
    nav.insertBefore(opener, nav.children[1] ?? null);
    const backdrop = document.createElement('div');
    backdrop.className = 'casino-gear-backdrop'; backdrop.hidden = true;
    const panel = document.createElement('section');
    panel.className = 'casino-gear-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Gear');
    panel.innerHTML = '<header><div><small>DICE LOADOUT</small><h2>Gear</h2><p class="casino-gear-progress"></p></div>'
        + '<button type="button" class="casino-gear-close" aria-label="Close Gear">×</button></header>'
        + `<div class="casino-gear-intro"><strong>Earned chests</strong><span>Every ${GEAR_RULES.chestEvery}th wave first clear gives ${GEAR_RULES.weaponsPerChest} random Tier 1 weapons and ${GEAR_RULES.runesPerChest} random Tier 1 runes. Every item within its category has an equal chance. Reruns give chips, but no chest.</span></div>`
        + '<div class="casino-gear-reveal" hidden></div>'
        + '<div class="casino-gear-tabs"><button type="button" data-tab="weapons">WEAPONS</button><button type="button" data-tab="runes">RUNES</button></div>'
        + '<div class="casino-gear-context"></div><div class="casino-gear-items"></div>'
        + '<footer>Merge 2 identical items of the same tier into 1 item of the next tier. Equipping is free. Merge between waves.</footer>';
    root.append(backdrop, panel);
    let category = 'weapons', resumeOnClose = false;
    const selected = () => scene.sim.towers.find(hero => hero.id === scene.ui.selectedId && hero.equipment);
    const close = () => {
        panel.hidden = backdrop.hidden = true; opener.focus();
        if (resumeOnClose) { scene.sim.paused = false; resumeOnClose = false; scene.ui.render(); }
    };
    opener.onclick = () => { panel.hidden = backdrop.hidden = false; render(); panel.querySelector('.casino-gear-close').focus(); };
    backdrop.onclick = close;
    panel.querySelector('.casino-gear-close').onclick = close;
    const onKey = event => { if (event.key === 'Escape' && !panel.hidden) close(); };
    window.addEventListener('keydown', onKey);
    scene.events?.once?.('shutdown', () => window.removeEventListener('keydown', onKey));
    panel.onclick = event => {
        const tab = event.target.closest('[data-tab]');
        if (tab) { category = tab.dataset.tab; render(); return; }
        const merge = event.target.closest('[data-merge]');
        if (merge) { scene.sim.mergeGear(category, merge.dataset.merge, Number(merge.dataset.tier)); render(); return; }
        const equip = event.target.closest('[data-equip]'), hero = selected();
        if (equip && hero) { scene.sim.equipGear(hero.id, category, equip.dataset.equip); render(); }
    };
    const render = () => {
        if (panel.hidden) return;
        const sim = scene.sim, hero = selected(), inventory = sim.gearInventory;
        const cleared = sim.progression.highestCleared;
        const next = (Math.floor(cleared / GEAR_RULES.chestEvery) + 1) * GEAR_RULES.chestEvery;
        panel.querySelector('.casino-gear-progress').textContent =
            `${inventory.claimedWaves.length} chests earned · next chest on wave ${next}`;
        const reveal = panel.querySelector('.casino-gear-reveal'), chest = inventory.lastChest;
        reveal.hidden = !chest;
        if (chest) {
            const names = (group, ids) => ids.map(id => groups[group].find(item => item.id === id)?.name).join(' · ');
            reveal.innerHTML = `<strong>WAVE ${chest.wave} CHEST</strong><span>Weapons: ${names('weapons', chest.weapons)}</span><span>Runes: ${names('runes', chest.runes)}</span>`;
        }
        panel.querySelector('.casino-gear-context').textContent = hero
            ? `Selected: ${hero.definition.name} · tap an item to equip it on this die.`
            : 'Select a die on the board to equip an item. You can merge your collection here anytime between waves.';
        for (const button of panel.querySelectorAll('[data-tab]')) {
            button.classList.toggle('active', button.dataset.tab === category);
            button.setAttribute('aria-pressed', String(button.dataset.tab === category));
        }
        const canMerge = ['ready', 'intermission'].includes(sim.phase);
        panel.querySelector('.casino-gear-items').innerHTML = groups[category].map(item => {
            const tier = bestGearTier(inventory, category, item.id);
            const equipped = hero && (category === 'weapons'
                ? POKER_WEAPONS[hero.equipment.weapon].id === item.id
                : hero.equipment.activeRunes.includes(item.id));
            const full = category === 'runes' && hero?.equipment.activeRunes.length >= 3 && !equipped;
            const stacks = Array.from({ length: GEAR_MAX_TIER }, (_, i) => {
                const count = gearCount(inventory, category, item.id, i + 1);
                if (!count) return '';
                return `<span class="casino-gear-stack"><b>T${i + 1} × ${count}</b>${i + 1 < GEAR_MAX_TIER
                    ? `<button type="button" data-merge="${item.id}" data-tier="${i + 1}" ${count < 2 || !canMerge ? 'disabled' : ''}>MERGE 2 → T${i + 2}</button>` : '<em>MAX</em>'}</span>`;
            }).join('');
            const action = equipped ? category === 'weapons' ? 'EQUIPPED' : 'UNEQUIP'
                : full ? '3 RUNES FULL' : tier ? `EQUIP T${tier}` : 'NOT OWNED';
            return `<article class="casino-gear-item ${tier ? 'owned' : ''}"><div class="casino-gear-item-title"><span class="casino-gear-token">${category === 'weapons' ? '♠' : '✦'}</span><div><strong>${item.name}</strong><small>${equipmentCritDescription(item, tier || 1)}</small></div></div><button type="button" data-equip="${item.id}" ${!hero || !tier || full || category === 'weapons' && equipped ? 'disabled' : ''}>${action}</button><div class="casino-gear-stacks">${stacks || '<span class="casino-gear-empty">Find in a wave chest</span>'}</div></article>`;
        }).join('');
    };
    const previousRender = scene.ui.render.bind(scene.ui);
    scene.ui.render = (...args) => { const result = previousRender(...args); render(); return result; };
    const emit = scene.sim.emit.bind(scene.sim);
    scene.sim.emit = (type, detail) => {
        const result = emit(type, detail);
        if (type === 'gearChest') {
            resumeOnClose = !scene.sim.paused;
            scene.sim.paused = true;
            opener.click();
        }
        return result;
    };
    return { open: () => opener.click(), close, render };
}
