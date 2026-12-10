import { POKER_WEAPONS, equipmentDamageMultiplier, equipmentPurchaseCost } from './equipment.js';
import { ATTACK_WEAPONS } from './attackWeapons.js';
import { formatNumber } from '../game/utils/format.js';
import './equipment.css';

export function installEquipmentUI(scene) {
    const root = scene.ui.root, detail = root.querySelector('.new-hero-dock');
    if (!detail) return;
    const opener = document.createElement('button');
    opener.type = 'button'; opener.className = 'new-dock-card casino-loadout-open casino-static casino-weapon-open';
    opener.innerHTML = '<span>ATTACK PATTERN</span><strong>HIGH CARD · BASIC</strong>';
    detail.querySelector('#dock-skill-tree').after(opener);

    const panel = document.createElement('section');
    panel.className = 'casino-loadout-panel casino-pattern-panel casino-static';
    panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Poker attack patterns');
    panel.innerHTML = '<header><div><small>POKER GEAR</small><h2>Attack Patterns</h2><p>Equip a hand to give this die a distinct attack. High Card keeps its basic shot.</p></div><button type="button" class="casino-loadout-close" aria-label="Close attack patterns">×</button></header><div class="casino-weapon-list"></div><footer><strong class="casino-loadout-damage"></strong><span>Gear bonuses scale with tier. Equip between waves.</span></footer>';
    root.append(panel);
    const selected = () => scene.sim.towers.find(hero => hero.id === scene.ui.selectedId && hero.equipment);
    const close = () => { panel.hidden = true; opener.focus(); };
    opener.onclick = () => { if (selected()) { panel.hidden = false; render(); panel.querySelector('.casino-loadout-close').focus(); } };
    panel.querySelector('.casino-loadout-close').onclick = close;
    panel.onclick = event => {
        const button = event.target.closest('[data-poker-gear]'), hero = selected();
        if (!button || !hero) return;
        const index = Number(button.dataset.pokerGear), item = POKER_WEAPONS[index];
        if (scene.sim.gearInventory?.weapons?.[item.id]?.some(count => count > 0)) scene.sim.equipGear(hero.id, 'weapons', item.id);
        else scene.sim.buyPokerWeapon(hero.id, index);
        render();
    };
    const render = () => {
        const hero = selected();
        if (!hero) { panel.hidden = true; return; }
        opener.querySelector('strong').textContent = `${POKER_WEAPONS[hero.equipment.weapon].name.toUpperCase()} · ${POKER_WEAPONS[hero.equipment.weapon].attackPattern ? ATTACK_WEAPONS[POKER_WEAPONS[hero.equipment.weapon].attackPattern].name.toUpperCase() : 'BASIC'}`;
        panel.querySelector('header small').textContent = (hero.definition.name ?? 'SELECTED DIE').toUpperCase();
        panel.querySelector('.casino-loadout-damage').textContent = `${formatNumber(hero.stats().damage)} DAMAGE · ×${formatNumber(equipmentDamageMultiplier(hero.equipment))} POWER`;
        panel.querySelector('.casino-weapon-list').innerHTML = POKER_WEAPONS.map((item, index) => {
            const owned = index === 0 || hero.equipment.ownedWeapons.includes(index)
                || scene.sim.gearInventory?.weapons?.[item.id]?.some(count => count > 0);
            const equipped = hero.equipment.weapon === index;
            const pattern = item.attackPattern ? ATTACK_WEAPONS[item.attackPattern] : null;
            const level = item.id === POKER_WEAPONS[hero.equipment.weapon].id
                ? hero.equipment.weaponTier ?? 1
                : Math.max(1, ...(scene.sim.gearInventory?.weapons?.[item.id] ?? []).map((count, tier) => count ? tier + 1 : 0));
            const cost = equipmentPurchaseCost(hero.equipment, 'weapons', item);
            const action = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY · ${formatNumber(cost)} GOLD CHIPS`;
            return `<button type="button" data-poker-gear="${index}" class="${equipped ? 'equipped' : owned ? 'owned' : 'available'}" ${equipped || !owned && scene.sim.economy.goldChips < cost ? 'disabled' : ''}><span><strong>${item.name}${pattern ? ` · ${pattern.name}` : ' · Basic shot'}</strong><em>${pattern?.description ?? 'No added pattern. Your die uses its standard projectile.'} · Tier ${formatNumber(level)}</em></span><small>${action}</small></button>`;
        }).join('');
    };
    const previousRender = scene.ui.render.bind(scene.ui);
    scene.ui.render = (...args) => { const result = previousRender(...args); render(); return result; };
    const onKey = event => { if (event.key === 'Escape' && !panel.hidden) close(); };
    window.addEventListener('keydown', onKey);
    scene.events?.once?.('shutdown', () => window.removeEventListener('keydown', onKey));
}
