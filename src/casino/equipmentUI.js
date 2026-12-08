import { ACTIVE_RUNE_LIMIT, POKER_WEAPONS, SYMBOL_RUNES, equipmentDamageMultiplier, equipmentPurchaseCost, equipmentCritDescription } from './equipment.js';
import { DICE_LOOKS, chipPrice } from './config.js';
import { formatNumber } from '../game/utils/format.js';
import './equipment.css';
import './theme.css';

const symbols = {
    cherry: '<path d="M16 12c0-5 4-8 9-8M16 12C12 5 8 5 6 6" fill="none" stroke="#a4e3a4" stroke-width="2"/><circle cx="10" cy="22" r="6" fill="#ff637a"/><circle cx="23" cy="22" r="6" fill="#eb446c"/><path d="M20 7c3-4 6-4 8-2-2 4-5 5-8 2" fill="#a4e3a4"/>',
    lemon: '<ellipse cx="16" cy="18" rx="11" ry="8" transform="rotate(-30 16 18)" fill="#ffe174"/><path d="M20 9c2-4 5-5 8-4-2 4-5 5-8 4" fill="#a4e3a4"/>',
    bell: '<path d="M7 24h18l-3-5v-6a6 6 0 0 0-12 0v6l-3 5Z" fill="#ffd17a"/><circle cx="16" cy="26" r="2.5" fill="#fff0b3"/><path d="M12 12c1-3 3-4 6-3" fill="none" stroke="#fff0b3" stroke-width="2"/>',
    star: '<path d="m16 3 3.5 8.5 9.5.8-7.2 6.2 2.2 9.2L16 23l-8 4.7 2.2-9.2L3 12.3l9.5-.8Z" fill="#b8c5ff"/>',
    diamond: '<path d="M8 7h16l5 8-13 13L3 15Z" fill="#91f1ec"/><path d="m8 7 8 21 8-21M3 15h26" fill="none" stroke="#e6ffff" stroke-width="1.5"/>',
    seven: '<text x="16" y="26" text-anchor="middle" fill="#ff9ec6" font-family="Arial,sans-serif" font-weight="900" font-size="27">7</text>'
};
const icon = id => '<svg viewBox="0 0 32 32" aria-hidden="true">' + symbols[id] + '</svg>';

export function installEquipmentUI(scene) {
    const root = scene.ui.root, detail = root.querySelector('.new-hero-dock');
    if (!detail) return;
    const weaponOpener = document.createElement('button'), runeOpener = document.createElement('button');
    for (const button of [weaponOpener, runeOpener]) {
        button.type = 'button'; button.className = 'new-dock-card casino-loadout-open casino-static';
    }
    weaponOpener.classList.add('casino-weapon-open');
    runeOpener.classList.add('casino-runes-open');
    weaponOpener.innerHTML = '<span>WEAPON</span><strong>HIGH CARD</strong>';
    runeOpener.innerHTML = '<span>RUNES</span><strong>0 / 3 ACTIVE</strong>';
    detail.querySelector('#dock-skill-tree').after(weaponOpener, runeOpener);

    const panel = document.createElement('section');
    panel.className = 'casino-loadout-panel casino-static';
    panel.hidden = true; panel.dataset.section = 'weapon';
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Die equipment');
    panel.innerHTML = '<header><div><small>SELECTED DIE</small><h2></h2><p class="casino-section-description"></p></div><button type="button" class="casino-loadout-close" aria-label="Close equipment">&times;</button></header>'
        + '<div class="casino-loadout-body"><section class="casino-weapon-section"><h3>POKER WEAPON</h3><p>One equipped hand. Owned hands swap freely.</p><div class="casino-weapon-list"></div></section>'
        + '<section class="casino-rune-section"><h3>SYMBOL RUNES <span class="casino-rune-count"></span></h3><p>Collect six symbols; equip up to three.</p><div class="casino-rune-list"></div></section></div>'
        + '<footer><strong class="casino-loadout-damage"></strong><span>Special effects apply only in their listed conditions.</span></footer>';
    root.append(panel);
    const selected = () => scene.sim.towers.find(hero => hero.id === scene.ui.selectedId && hero.equipment);
    let origin = weaponOpener;
    const close = () => { panel.hidden = true; origin.focus(); };
    const open = (section, button) => {
        if (!selected()) return;
        origin = button; panel.dataset.section = section; panel.hidden = false;
        panel.setAttribute('aria-label', section === 'weapon' ? 'Poker weapons' : 'Symbol runes');
        scene.ui.render(); panel.querySelector('.casino-loadout-close').focus();
    };
    weaponOpener.onclick = () => open('weapon', weaponOpener);
    runeOpener.onclick = () => open('rune', runeOpener);
    panel.querySelector('.casino-loadout-close').onclick = close;
    panel.onclick = event => {
        const hero = selected();
        if (!hero) return;
        const weapon = event.target.closest('[data-weapon]');
        if (weapon) scene.sim.buyPokerWeapon(hero.id, Number(weapon.dataset.weapon));
        const rune = event.target.closest('[data-rune]');
        if (rune) (hero.equipment.runes.includes(rune.dataset.rune)
            ? scene.sim.toggleSymbolRune : scene.sim.buySymbolRune)(hero.id, rune.dataset.rune);
    };
    const onKey = event => { if (event.key === 'Escape' && !panel.hidden) close(); };
    window.addEventListener('keydown', onKey);
    scene.events?.once?.('shutdown', () => window.removeEventListener('keydown', onKey));
    const render = scene.ui.render.bind(scene.ui);
    scene.ui.render = () => {
        render();
        const hero = selected();
        if (!hero) { panel.hidden = true; return; }
        const equipped = POKER_WEAPONS[hero.equipment.weapon];
        weaponOpener.querySelector('strong').textContent = equipped.name.toUpperCase()
            + (hero.equipment.weaponTier ? ` · T${hero.equipment.weaponTier}` : '');
        runeOpener.querySelector('strong').textContent = hero.equipment.activeRunes.length + ' / ' + ACTIVE_RUNE_LIMIT + ' ACTIVE';
        if (panel.hidden) return;
        const weaponSection = panel.dataset.section === 'weapon';
        panel.querySelector('h2').textContent = weaponSection ? 'Poker Weapons' : 'Symbol Runes';
        panel.querySelector('.casino-section-description').textContent = weaponSection
            ? 'Paid weapons start at 2× damage. Buy with gold chips; owned hands swap freely.' : 'Mix three effects to match the enemy roster.';
        panel.querySelector('header small').textContent =
            (DICE_LOOKS.find(die => die.heroId === hero.definition.id)?.name ?? hero.definition.name).toUpperCase();
        panel.querySelector('.casino-rune-count').textContent = hero.equipment.activeRunes.length + ' / ' + ACTIVE_RUNE_LIMIT + ' ACTIVE';
        panel.querySelector('.casino-loadout-damage').textContent = Math.round(hero.stats().damage).toLocaleString()
            + ' DAMAGE | +' + Math.round((equipmentDamageMultiplier(hero.equipment) - 1) * 100) + '% BASE'
            + ` | ${Math.round(hero.stats().critChance * 1000) / 10}% CRIT · ${hero.stats().critMultiplier}×`;
        panel.querySelector('.casino-weapon-list').innerHTML = POKER_WEAPONS.map((weapon, index) => {
            const state = index === hero.equipment.weapon ? 'equipped'
                : hero.equipment.ownedWeapons.includes(index) ? 'owned' : 'available';
            const price = equipmentPurchaseCost(hero.equipment, 'weapons', weapon);
            const label = state === 'equipped' ? 'EQUIPPED' : state === 'owned' ? 'EQUIP' : `${price} GOLD CHIPS`;
            return '<button type="button" data-weapon="' + index + '" class="' + state + '" '
                + (state === 'equipped' || state === 'available' && scene.sim.economy.goldChips < price ? 'disabled' : '') + '><span><strong>'
                + weapon.name + '</strong><em>' + equipmentCritDescription(weapon, hero.equipment.weapon === index ? hero.equipment.weaponTier ?? 1 : 1) + '</em></span><small>' + label + '</small></button>';
        }).join('');
        panel.querySelector('.casino-rune-list').innerHTML = SYMBOL_RUNES.map(rune => {
            const owned = hero.equipment.runes.includes(rune.id);
            const active = hero.equipment.activeRunes.includes(rune.id);
            const full = hero.equipment.activeRunes.length >= ACTIVE_RUNE_LIMIT;
            const price = equipmentPurchaseCost(hero.equipment, 'runes', rune);
            return '<button type="button" data-rune="' + rune.id + '" class="' + (active ? 'equipped' : owned ? 'owned' : 'available') + '" '
                + (!active && owned && full || !owned && scene.sim.economy.gold < price ? 'disabled' : '') + '>' + icon(rune.id)
                + '<span><strong>' + rune.name + '</strong><small>' + equipmentCritDescription(rune, hero.equipment.runeTiers?.[rune.id] ?? 1) + '</small></span><b>'
                + (active ? 'UNEQUIP' : owned ? full ? '3 / 3 FULL' : 'EQUIP' : chipPrice(formatNumber(price))) + '</b></button>';
        }).join('');
    };
    scene.ui.render();
}
