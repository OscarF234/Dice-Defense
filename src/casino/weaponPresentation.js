import { ATTACK_WEAPONS, activeAttackPattern, weaponStats, weaponUpgradeCost, WEAPON_RULES } from './attackWeapons.js';
import { DICE_LOOKS, chipIcon } from './config.js';

export function installWeaponUI(scene) {
    const root = scene.ui.root, opener = root.querySelector('.casino-weapon-open');
    if (!opener) return;
    // Preserve old poker gear and rune investments in the existing gear menu.
    const oldOpen = opener.onclick;
    const panel = document.createElement('section'); panel.hidden = true;
    panel.className = 'casino-loadout-panel casino-pattern-panel casino-static';
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Attack pattern weapons');
    panel.innerHTML = '<header><div><small>PERMANENT COLLECTION UNLOCKS</small><h2>Attack Patterns</h2><p>Poker weapons provide a built-in pattern. Collection unlocks let you override it freely between pushes.</p><p class="pattern-equipped-source"></p></div><button class="pattern-close">×</button></header><div class="pattern-list"></div><footer><button data-pattern-action="prepare">PREPARE BUILD</button><button data-pattern-action="none">USE POKER PATTERN</button><button data-pattern-action="legacy">POKER GEAR</button></footer>';
    root.append(panel);
    const selected = () => scene.sim.towers.find(h => h.id === scene.ui.selectedId);
    opener.onclick = () => { if (selected()) { panel.hidden = false; render(); } };
    panel.querySelector('.pattern-close').onclick = () => { panel.hidden = true; };
    function render() {
        const hero = selected(); if (!hero) { panel.hidden = true; return; }
        const active = activeAttackPattern(hero, scene.sim.attackWeapons);
        opener.querySelector('strong').textContent = active ? (active.source === 'poker' ? active.name.toUpperCase() + ' · ' : '') + ATTACK_WEAPONS[active.id].name.toUpperCase() : 'BASIC SHOT';
        if (panel.hidden) return;
        panel.querySelector('.pattern-equipped-source').textContent = active?.source === 'poker'
            ? `${active.name} provides ${ATTACK_WEAPONS[active.id].name} · Tier ${active.level}. No extra unlock required.`
            : active ? `Collection override: ${ATTACK_WEAPONS[active.id].name} · Level ${active.level}.` : 'High Card uses the basic shot.';
        panel.querySelector('.pattern-list').innerHTML = Object.entries(ATTACK_WEAPONS).map(([id, d]) => {
            const level = scene.sim.attackWeapons[id], stats = weaponStats(id, active?.id === id ? active.level : level ?? 1);
            const details = id === 'surge' ? `${stats.duration.toFixed(1)}s · ${stats.radius} radius · tick ${stats.interval.toFixed(2)}s`
                : id === 'wave' ? `${stats.distance} path units · ${stats.radius * 2} width · ${stats.penetration} enemies`
                    : `${stats.fragments} fragments · ${stats.radius} range · ${Math.round(stats.ratio * 100)}% damage`;
            return `<article class="pattern-card ${active?.id === id ? 'equipped' : ''}"><div class="pattern-preview ${id}"><i></i><i></i><i></i></div><div><h3>${d.name}${level ? ` · ${level}/${WEAPON_RULES.maxLevel}` : ''}</h3><p>${d.description}</p><b>${details}</b><small>${active?.id === id && active.source === 'poker' ? `ACTIVE FROM ${active.name.toUpperCase()}. ` : ''}Cannot recursively activate skills, weapons or critical hits.</small></div><div>${!level
                ? `<button data-unlock-pattern="${id}" ${scene.sim.economy.goldChips < d.cost ? 'disabled' : ''}>UNLOCK ${chipIcon(false,true)} ${d.cost}</button>`
                : `<button data-equip-pattern="${id}" ${scene.sim.phase === 'combat' || hero.patternWeapon === id ? 'disabled' : ''}>${hero.patternWeapon === id ? 'EQUIPPED' : 'EQUIP FREE'}</button>${level < WEAPON_RULES.maxLevel ? `<button data-upgrade-pattern="${id}" ${scene.sim.economy.goldChips < weaponUpgradeCost(level) ? 'disabled' : ''}>UPGRADE ${chipIcon(false,true)} ${weaponUpgradeCost(level)}</button>` : ''}`}</div></article>`;
        }).join('');
    }
    panel.onclick = event => {
        const button = event.target.closest('button'), hero = selected(); if (!button || !hero) return;
        if (button.dataset.unlockPattern) scene.sim.unlockAttackWeapon(button.dataset.unlockPattern);
        if (button.dataset.equipPattern) scene.sim.equipAttackWeapon(hero.id, button.dataset.equipPattern);
        if (button.dataset.upgradePattern) scene.sim.upgradeAttackWeapon(button.dataset.upgradePattern);
        if (button.dataset.patternAction === 'prepare') scene.sim.prepareBuild();
        if (button.dataset.patternAction === 'none') scene.sim.equipAttackWeapon(hero.id, null);
        if (button.dataset.patternAction === 'legacy') { panel.hidden = true; oldOpen?.(); }
        render();
    };
    const key = e => { if (e.key === 'Escape') panel.hidden = true; };
    window.addEventListener('keydown', key); scene.events?.once('shutdown', () => window.removeEventListener('keydown', key));
    const previous = scene.ui.render.bind(scene.ui); scene.ui.render = () => { previous(); render(); };
}

export function paintAttackPatterns(scene, time) {
    const g = scene.patternGraphics ??= scene.add.graphics().setDepth(10.6); g.clear();
    for (const field of scene.sim.rosterZones ?? []) {
        const hero = scene.sim.towers.find(h => h.id === field.owner); if (!hero) continue;
        const color = Number.parseInt((DICE_LOOKS.find(d => d.heroId === hero.definition.id)?.color ?? '#bfbfff').slice(1), 16);
        g.fillStyle(color, .035).fillCircle(field.x, field.y, field.radius);
        g.lineStyle(1.2, color, .35).strokeCircle(field.x, field.y, field.radius);
    }
    for (const field of scene.sim.attackFields ?? []) {
        const hero = scene.sim.towers.find(h => h.id === field.owner);
        const color = Number.parseInt((DICE_LOOKS.find(d => d.heroId === hero?.definition.id)?.color ?? '#ffd580').slice(1), 16);
        if (field.id === 'surge') {
            const pulse = scene.reducedMotion ? 0 : Math.sin(time / 130) * 2;
            g.fillStyle(color, .13).fillCircle(field.x, field.y, field.radius);
            g.lineStyle(3, color, .85).strokeCircle(field.x, field.y, field.radius);
            g.lineStyle(1, 0xffffff, .45).strokeCircle(field.x, field.y, field.radius * .6 + pulse);
            for (let n=0;n<4;n++) {
                const angle = n * Math.PI / 2 + (scene.reducedMotion ? 0 : time / 900);
                g.fillStyle(color,.85).fillCircle(field.x+Math.cos(angle)*field.radius*.8,field.y+Math.sin(angle)*field.radius*.8,3);
            }
        } else {
            const a = scene.sim.path.at(Math.max(0, field.progress - 3)), b = scene.sim.path.at(Math.min(scene.sim.path.length, field.progress + 3));
            const angle = Math.atan2(b.y - a.y, b.x - a.x), dx = -Math.sin(angle) * field.radius, dy = Math.cos(angle) * field.radius;
            g.lineStyle(11, color, .22).lineBetween(field.x - dx, field.y - dy, field.x + dx, field.y + dy);
            g.lineStyle(4, color, .9).lineBetween(field.x - dx, field.y - dy, field.x + dx, field.y + dy);
            g.lineStyle(1.4, 0xffffff, .9).lineBetween(field.x - dx, field.y - dy, field.x + dx, field.y + dy);
            for (const behind of [8,16]) {
                const fade = behind===8 ? .55 : .25;
                g.lineStyle(3,color,fade).lineBetween(field.x-dx-Math.cos(angle)*behind,field.y-dy-Math.sin(angle)*behind,
                    field.x+dx-Math.cos(angle)*behind,field.y+dy-Math.sin(angle)*behind);
            }
        }
    }
}
