import { isCoreDie, collectionPips, pipMarkup } from './coreRoster.js';
import { CASINO_ART, DICE_LOOKS, casinoText, chipIcon, diePortrait, ENEMY_NAMES } from './config.js';
import { DICE_COMBAT_DESCRIPTIONS, DICE_SKILLS, DICE_SPECIALTIES } from './diceDefinitions.js';
import { holdUpgrade } from './holdUpgrade.js';
import { CASINO_BALANCE } from './balance.js';
import { diceSkillCost, diceSkillLevel } from './blackChips.js';
import { formatNumber } from '../game/utils/format.js';
import { diceGuide, traitBadges, abilityBadges } from './fieldGuide.js';
import { diceSkillDescription } from './diceDetails.js';
import './diceDock.css';
import { installSupportTargetUI } from './supportTargetUI.js';
import { heroOccupiesTile } from '../chessGrid.js';

export function installCasinoUI(scene) {
    const ui = scene.ui, root = ui.root;
    const readAudioPreference = key => {
        try { return localStorage.getItem(key) !== 'false'; }
        catch { return true; }
    };
    scene.sfxEnabled = readAudioPreference('dice-defense.sfx-enabled.v1');
    scene.bgmEnabled = readAudioPreference('dice-defense.bgm-enabled.v1');
    root.classList.add('casino-game');
    root.classList.remove('marble-citadel', 'cohesive-meadow');
    root.style.setProperty('--casino-dice-atlas', `url("${CASINO_ART.dice.url}")`);
    document.title = 'Dice Defense';
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) favicon.href = new URL('./assets/dice-icon.svg', import.meta.url).href;
    root.querySelector('.world-stage').setAttribute('aria-label', 'Casino dice battle board');
    root.querySelector('#game-container').setAttribute('aria-label', 'Dice board. Unlock a slot, then place an owned die.');
    const modeControl = root.querySelector('.hud-farm-control');
    const modeToggle = modeControl.querySelector('.farm-menu-toggle');
    modeToggle.onclick = () => {
        if (!scene.sim.towers.length) return;
        const nextMode = scene.sim.progression.mode === 'farm' ? 'push' : 'farm';
        scene.sim.switchMode(nextMode, Number(root.querySelector('#farm-wave').value));
        scene.sim.paused = false;
        scene.persist?.(); ui.render();
    };
    root.querySelector('.gold-readout').setAttribute('title', 'Chips');
    root.querySelector('.gold-readout svg').innerHTML = '<circle cx="12" cy="12" r="10" fill="#b72e39" stroke="#f3ecee" stroke-width="1.8"/><circle cx="12" cy="12" r="6" stroke="#501c22" stroke-width="1.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3" stroke="#fff" stroke-width="1.8"/>';
    const goldChipReadout = document.createElement('div');
    goldChipReadout.className = 'gold-chip-readout casino-static'; goldChipReadout.title = 'Gold chips earned every 10 new waves';
    goldChipReadout.innerHTML = `${chipIcon(false, true)}<strong id="gold-chips">0</strong>`;
    root.querySelector('.gold-readout').after(goldChipReadout);
    const blackReadout = document.createElement('div');
    blackReadout.className = 'black-chip-readout'; blackReadout.title = 'Black chips earned from bosses';
    blackReadout.innerHTML = `${chipIcon(true)}<strong id="black-chips">0</strong>`;
    goldChipReadout.after(blackReadout);
    const idle = root.querySelector('.new-idle-dock');
    const deck = document.createElement('div'); deck.className = 'casino-deck casino-static';
    const deckLooks = DICE_LOOKS.filter(die => isCoreDie(die.heroId));
    deck.innerHTML = `<div class="casino-deck-label"><b>YOUR DICE</b><span>Pick a slot. Build your streak.</span></div><div class="casino-deck-cards">${deckLooks.map(die => {
        return `<button class="casino-deck-card ${die.id === 'fire' ? 'starter' : 'locked'}" data-die-id="${die.heroId}" title="${die.name}: ${DICE_SPECIALTIES[die.heroId]?.label ?? die.type}">${diePortrait(die)}<strong>${die.name}</strong><small>${die.id === 'fire' ? 'STARTER' : 'DRAW'}</small></button>`;
    }).join('')}</div>`;
    idle.prepend(deck);
    for (const button of deck.querySelectorAll('[data-die-id]')) button.onclick = () => {
        const id = button.dataset.dieId;
        if (id !== 'hyperion' && !scene.sim.summonedHeroIds.includes(id)) { root.querySelector('.summoning-open')?.click(); return; }
        const deployed = scene.sim.towers.find(h => h.definition.id === id);
        if (deployed) ui.select(deployed.id);
        else {
            const tile = scene.sim.gridTiles.find(t => t.unlocked && !scene.sim.towers.some(h => heroOccupiesTile(h, t))) ?? scene.sim.gridTiles[0];
            ui.selectTile(tile.id);
        }
    };
    const zoom = document.createElement('div'); zoom.className = 'casino-view-controls casino-static';
    zoom.innerHTML = '<button type="button" aria-label="Zoom in on selected die or slot" title="Focus on selected die or slot">+</button><button type="button" aria-label="Show entire board" title="Show entire board">↺</button>';
    zoom.children[0].onclick = () => scene.focusCasinoBoard?.();
    zoom.children[1].onclick = () => { scene.casinoZoom = 1; scene.fitBattlefield(); };
    const fxKey = 'dice-defense.reduced-effects.v1';
    try { scene.reducedMotion = localStorage.getItem(fxKey) === 'true'; }
    catch { scene.reducedMotion = false; }
    const fx = document.createElement('button');
    fx.type = 'button'; fx.className = 'casino-fx-toggle';
    const showFxState = () => {
        fx.textContent = scene.reducedMotion ? 'FX OFF' : 'FX ON';
        fx.classList.toggle('off', scene.reducedMotion);
        fx.setAttribute('aria-label', scene.reducedMotion ? 'Turn on combat effects' : 'Turn off combat effects');
        fx.setAttribute('aria-pressed', String(!scene.reducedMotion));
    };
    fx.onclick = () => {
        scene.reducedMotion = !scene.reducedMotion;
        try { localStorage.setItem(fxKey, String(scene.reducedMotion)); } catch { /* Optional preference. */ }
        showFxState();
    };
    showFxState(); zoom.append(fx);
    const addAudioToggle = (label, key, getEnabled, setEnabled) => {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'casino-audio-toggle';
        const update = () => {
            const enabled = getEnabled();
            button.textContent = `${label} ${enabled ? 'ON' : 'OFF'}`;
            button.classList.toggle('off', !enabled);
            button.setAttribute('aria-pressed', String(enabled));
            button.setAttribute('aria-label', `${enabled ? 'Turn off' : 'Turn on'} ${label === 'SFX' ? 'sound effects' : 'background music'}`);
        };
        button.onclick = () => {
            setEnabled(!getEnabled());
            try { localStorage.setItem(key, String(getEnabled())); } catch { /* Optional preference. */ }
            update();
        };
        update(); zoom.append(button);
    };
    addAudioToggle('SFX', 'dice-defense.sfx-enabled.v1', () => scene.sfxEnabled, value => { scene.sfxEnabled = value; });
    addAudioToggle('BGM', 'dice-defense.bgm-enabled.v1', () => scene.bgmEnabled, value => {
        scene.bgmEnabled = value; scene.casinoBackgroundMusic?.setEnabled(value);
    });
    root.querySelector('.world-stage').append(zoom);
    const detail = root.querySelector('.new-hero-dock');
    const levelBadge = detail.querySelector('#new-hero-level');
    detail.querySelector('.hero-identity > div:first-child').append(levelBadge);
    const dieAbilities = document.createElement('section');
    dieAbilities.className = 'new-dock-card casino-die-abilities casino-static';
    dieAbilities.setAttribute('aria-label', 'Die abilities and effects');
    dieAbilities.innerHTML = '<header><b>DICE PROFILE</b><small>Basic role and matchups</small></header><div class="casino-die-summary"><section class="casino-die-niche"><b>BASIC NICHE</b><p></p><button type="button" class="casino-open-skills">OPEN SKILLS</button></section><section class="casino-die-targets"><b>TARGET TRAITS</b><div class="casino-target-badges"></div><p></p></section></div>';
    const nicheText = dieAbilities.querySelector('.casino-die-niche p');
    const targetBadges = dieAbilities.querySelector('.casino-target-badges');
    const targetText = dieAbilities.querySelector('.casino-die-targets p');
    dieAbilities.querySelector('.casino-open-skills').onclick = () => root.querySelector('#dock-skill-tree').click();
    detail.querySelector('#new-upgrade').before(dieAbilities);
    const upgradeButton = detail.querySelector('#new-upgrade');
    upgradeButton.onclick = null;
    const upgradeHold = holdUpgrade(upgradeButton, () => scene.sim.upgrade(ui.selectedId), {
        onPurchased: () => { scene.persist?.(); ui.render(); }
    });
    const selectBeforeHold = ui.select.bind(ui);
    ui.select = id => { if (id !== ui.selectedId) upgradeHold.stop(); selectBeforeHold(id); };
    scene.events?.once?.('shutdown', () => upgradeHold.destroy());
    const note = document.createElement('small'); note.className = 'casino-loadout-note casino-static';
    note.textContent = 'Drag to move · drop onto another die to swap'; detail.append(note);

    const collection = root.querySelector('.summoning-panel');
    collection.querySelector('.summoning-heading small').textContent = 'COLLECTIBLE DICE';
    collection.querySelector('h2').textContent = 'Dice Collection';
    collection.querySelector('.summoning-heading p').textContent = 'Buy tickets with gold chips to add new dice.';
    const emptyMessage = collection.querySelector('.summoning-empty');
    if (emptyMessage) emptyMessage.textContent = 'Buy tickets with gold chips and draw each die once.';
    const tree = root.querySelector('.solar-tree-panel');
    tree.querySelector('.solar-tree-heading h2').textContent = 'Fire Die · Evolutions';
    tree.querySelector('.solar-tree-heading small').textContent = 'DEEPER UPGRADES';
    tree.querySelector('.solar-tree-heading p').textContent = 'Spend boss black chips on abilities. Choose Wildfire, Lucky Charm, or Chip Runner.';
    const abilities = document.createElement('section'); abilities.className = 'casino-ability-panel casino-static';
    abilities.hidden = true; abilities.setAttribute('role', 'dialog'); abilities.setAttribute('aria-modal', 'true');
    abilities.innerHTML = `<header><div><small>ABILITY EVOLUTION</small><h2></h2><p>Requires a die level and boss black chips.</p></div><button type="button" class="casino-ability-close" aria-label="Close abilities">×</button></header><div class="casino-ability-guide"></div><div class="casino-ability-nodes"></div><footer><button type="button" class="casino-ability-prepare">Prepare build</button><span>Respecialize between pushes to refund spent black chips.</span><button type="button" class="casino-ability-respec">Respecialize</button></footer>`;
    root.append(abilities);
    const currentDie = () => scene.sim.towers.find(h => h.id === ui.selectedId && DICE_SKILLS[h.definition.id]);
    const closeAbilities = () => { abilities.hidden = true; };
    abilities.querySelector('.casino-ability-close').onclick = closeAbilities;
    abilities.querySelector('.casino-ability-prepare').onclick = () => scene.sim.prepareBuild?.();
    const firePrepare = document.createElement('button'); firePrepare.type = 'button'; firePrepare.textContent = 'Prepare build';
    firePrepare.onclick = () => scene.sim.prepareBuild?.(); tree.querySelector('footer').prepend(firePrepare);
    abilities.querySelector('.casino-ability-respec').onclick = () => { const hero = currentDie(); if (hero) scene.diceAbilities.respec(hero); };
    abilities.querySelector('.casino-ability-nodes').onclick = event => {
        if (!event.target.closest('button[data-tier]')) return;
        const hero = currentDie(); if (hero) scene.diceAbilities.buy(hero, event.target.closest('[data-branch]')?.dataset.branch);
    };
    root.querySelector('#dock-skill-tree').onclick = () => {
        const hero = scene.sim.towers.find(h => h.id === ui.selectedId);
        if (!hero) return;
        if (hero.definition.id === 'hyperion') { root.querySelector('.solar-tree-open')?.click(); return; }
        if (DICE_SKILLS[hero.definition.id]) { abilities.hidden = false; ui.render(); abilities.querySelector('.casino-ability-close').focus(); }
    };
    window.addEventListener('keydown', event => { if (event.key === 'Escape' && !abilities.hidden) closeAbilities(); });
    root.querySelector('.enemy-wave-preview summary span').textContent = 'NEXT WAVE';

    // Keep existing DOM nodes and click handlers. Translate only presentation
    // strings, and overlay portraits so the legacy renderer can still update img.
    const seen = new WeakMap();
    const translate = () => {
        const farming = scene.sim.progression.mode === 'farm';
        modeToggle.textContent = farming ? 'FARM' : 'REGULAR';
        modeToggle.disabled = !scene.sim.towers.length;
        modeToggle.setAttribute('aria-label', farming ? 'Switch to regular advancing waves' : 'Switch to farming a cleared wave');
        modeToggle.setAttribute('aria-pressed', String(farming));
        modeControl.classList.toggle('farming', farming);
        root.querySelector('#mode').textContent = farming ? 'FARM' : 'REGULAR';
        for (const parent of root.querySelectorAll('.new-square-portrait, .summoning-portrait, .hero-portrait')) {
            parent.classList.add('casino-portrait');
            const id = parent.closest('[data-deploy-hero-id]')?.dataset.deployHeroId ?? parent.closest('[data-hero-id]')?.dataset.heroId
                ?? (parent.closest('.new-hero-dock') ? scene.sim.towers.find(h => h.id === ui.selectedId)?.definition.id : 'hyperion');
            const look = DICE_LOOKS.find(d => d.heroId === id) ?? DICE_LOOKS[0];
            if (parent.dataset.diePortraitId !== look.heroId || !parent.querySelector('.casino-die-art')) {
                parent.querySelector('.casino-die-art')?.remove(); parent.insertAdjacentHTML('beforeend', diePortrait(look));
                parent.dataset.diePortraitId = look.heroId;
            }
        }
        for (const portrait of root.querySelectorAll('.casino-portrait, [data-die-id]')) {
            const id = portrait.dataset.dieId ?? portrait.dataset.diePortraitId;
            const pips = portrait.querySelector('.casino-skill-pips');
            if (pips && id) {
                const count = collectionPips(scene.sim, id), framed = !!DICE_LOOKS.find(d => d.heroId === id)?.illustratedArt;
                const state = `${id}:${count}:${framed}`;
                if (pips.dataset.pipState !== state) {
                    pips.innerHTML = pipMarkup(count, framed);
                    pips.dataset.pipState = state;
                }
            }
        }
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            if (node.parentElement.closest('.casino-static, script, style') || seen.get(node) === node.nodeValue) continue;
            const mapped = casinoText(node.nodeValue);
            if (mapped !== node.nodeValue) node.nodeValue = mapped;
            seen.set(node, node.nodeValue);
        }
        const selected = scene.sim.towers.find(h => h.id === ui.selectedId);
        root.classList.toggle('casino-die-selected', !!selected);
        root.querySelector('#gold-chips').textContent = formatNumber(scene.sim.economy.goldChips ?? 0);
        root.querySelector('#black-chips').textContent = formatNumber(scene.sim.economy.blackChips ?? 0);
        const title = root.querySelector('#new-hero-name'); if (title && selected) title.textContent = DICE_LOOKS.find(d => d.heroId === selected.definition.id)?.name ?? selected.definition.name;
        const selectedTile = scene.sim.gridTiles.find(t => t.id === ui.selectedSpotId);
        root.querySelector('#tile-picker-title').textContent = selectedTile?.unlocked ? 'Place your die' : 'Unlock this slot';
        if (selectedTile && !selectedTile.unlocked) root.querySelector('#tile-picker-hint').textContent =
            `Unlock permanently. Each purchase raises the next slot price by ${Math.round((CASINO_BALANCE.tileUnlockGrowth - 1) * 100)}%.`;
        if (selected) {
            const dieId = selected.definition.id, specialty = DICE_SPECIALTIES[dieId];
            nicheText.textContent = DICE_COMBAT_DESCRIPTIONS[dieId] ?? 'General damage and board coverage.';
            targetBadges.innerHTML = specialty?.traits?.length
                ? traitBadges(specialty.traits, { targets: true })
                : '<span class="guide-universal">All traits · general utility</span>';
            if (specialty) {
                const effects = [specialty.damageBonus && `${Math.round(specialty.damageBonus * 100)}% more damage`,
                    specialty.attackSpeedBonus && `${Math.round(specialty.attackSpeedBonus * 100)}% faster attacks`,
                    specialty.shieldDamageBonus && `${Math.round(specialty.shieldDamageBonus * 100)}% extra shield damage`,
                    specialty.armorPiercing && `ignores ${Math.round(specialty.armorPiercing * 100)}% of armor reduction`,
                    specialty.burnBonus && `${Math.round(specialty.burnBonus * 100)}% stronger burn`].filter(Boolean);
                targetText.textContent = `${specialty.label}${effects.length ? ` · ${effects.join(' · ')}` : ''}.`;
            } else targetText.textContent = 'No specialized trait bonus. Use its basic niche against any enemy.';
            const button = root.querySelector('#dock-skill-tree'); button.disabled = false;
            button.querySelector('span').textContent = selected.definition.id === 'hyperion' ? (selected.solarSkills?.branch ? 'Evolution selected' : '3 branching evolutions') : `${selected.diceSkills?.tier ?? 0} / ${DICE_SKILLS[selected.definition.id]?.length ?? 0} abilities`;
            levelBadge.setAttribute('aria-label', `Level ${selected.level}`);
            upgradeButton.querySelector('small').textContent = `LEVEL ${selected.level}  →  ${selected.level + 1}`;
            root.querySelector('#new-upgrade-cost').innerHTML = `${chipIcon()} ${formatNumber(selected.upgradeCost)}`;
        }
        const tileCost = root.querySelector('#unlock-grid-tile b');
        if (tileCost) tileCost.innerHTML = `${chipIcon()} ${formatNumber(scene.sim.tileUnlockCost)}`;
        root.querySelector('#wave-start span').textContent = scene.sim.phase === 'combat' && scene.sim.paused ? 'RESUME' : 'START WAVE';
        root.querySelector('#wave-stop span').textContent = 'PAUSE';
        root.querySelector('.casino-deck-label span').textContent = scene.sim.towers.length ? 'Upgrade your dice. Push your best.' : 'Tap a die to choose its first slot.';
        for (const button of deck.querySelectorAll('[data-die-id]')) {
            const id = button.dataset.dieId, owned = id === 'hyperion' || scene.sim.summonedHeroIds.includes(id);
            const deployed = scene.sim.towers.find(h => h.definition.id === id);
            const stored = scene.sim.storedDice?.get(id);
            const pips = collectionPips(scene.sim, id);
            const state = `${owned}:${!!deployed}:${deployed?.level ?? stored?.level ?? 0}:${pips}`;
            if (button.dataset.renderState === state) continue;
            button.dataset.renderState = state;
            button.classList.toggle('locked', !owned); button.classList.toggle('owned', owned);
            button.querySelector('small').textContent = deployed ? `LV ${deployed.level}` : stored ? `LV ${stored.level} · READY` : owned ? 'OWNED' : 'DRAW';
            button.setAttribute('aria-label', `${button.querySelector('strong').textContent}, ${deployed ? `level ${deployed.level}` : stored ? `level ${stored.level}, ready to place` : owned ? 'owned' : 'locked'}`);
        }
        const abilityHero = currentDie();
        if (!abilities.hidden && !abilityHero) closeAbilities();
        if (abilityHero) {
            abilities.querySelector('header p').textContent = `${DICE_COMBAT_DESCRIPTIONS[abilityHero.definition.id]} ${DICE_SPECIALTIES[abilityHero.definition.id]?.label ?? ''}`;
            const guide = diceGuide(DICE_LOOKS.find(d => d.heroId === abilityHero.definition.id));
            const guidePanel = abilities.querySelector('.casino-ability-guide');
            if (guidePanel.dataset.heroId !== abilityHero.definition.id) {
                guidePanel.dataset.heroId = abilityHero.definition.id;
                guidePanel.innerHTML = `<b class="guide-fact-label">ABILITIES</b><div class="guide-badges">${abilityBadges(guide.abilityIds)}</div><b class="guide-fact-label">TRAIT TARGETS</b><div class="guide-badges">${guide.traits.length ? traitBadges(guide.traits, { targets: true }) : '<span class="guide-universal">All traits · general utility</span>'}</div><p class="casino-dice-lore"></p>`;
                guidePanel.querySelector('p').textContent = guide.lore;
            }
            abilities.querySelector('h2').textContent = `${abilityHero.definition.name} · Abilities`;
            const nodes = DICE_SKILLS[abilityHero.definition.id], t = abilityHero.diceSkills?.tier ?? 0;
            abilities.querySelector('.casino-ability-nodes').innerHTML = nodes.map((node, i) => {
                const available = i === t && abilityHero.level >= diceSkillLevel(abilityHero, i)
                    && scene.sim.economy.blackChips >= diceSkillCost(abilityHero, i);
                if (node.choices && i === t) return `<div class="casino-skill-choice"><b>${node.name}</b><p>${node.description}</p>${node.choices.map(branch => `<button type="button" data-tier="${i}" data-branch="${branch}" ${!available ? 'disabled' : ''}>${branch.replaceAll('-', ' ').toUpperCase()} \u00b7 ${chipIcon(true)} ${formatNumber(diceSkillCost(abilityHero, i))} \u00b7 LV ${diceSkillLevel(abilityHero, i)}</button>`).join('')}</div>`;
                return `<button type="button" data-tier="${i}" class="casino-ability-node ${i < t ? 'unlocked' : available ? 'available' : 'locked'}" ${!available ? 'disabled' : ''}><span>${diePortrait(DICE_LOOKS.find(d => d.heroId === abilityHero.definition.id) ?? DICE_LOOKS[0], '', i + 2)}</span><span><strong>${node.name}</strong><small>${diceSkillDescription(abilityHero, i)}</small><em>${i ? `Requires ${nodes[i - 1].name} · ` : ''}Die level ${diceSkillLevel(abilityHero, i)}</em></span><b>${i < t ? 'UNLOCKED' : `${chipIcon(true)} ${formatNumber(diceSkillCost(abilityHero, i))}`}</b></button>`;
            }).join('');
            abilities.querySelector('.casino-ability-respec').disabled = !t || !['ready', 'intermission'].includes(scene.sim.phase);
        }
        const inspected = scene.sim.enemies.find(e => e.id === ui.selectedEnemyId);
        if (inspected) root.querySelector('.enemy-inspector h3').textContent = ENEMY_NAMES[inspected.definition.id] ?? inspected.definition.name;
        for (const el of root.querySelectorAll('[title], [aria-label]')) for (const attr of ['title', 'aria-label']) {
            if (el.hasAttribute(attr)) { const before = el.getAttribute(attr), after = casinoText(before); if (before !== after) el.setAttribute(attr, after); }
        }
    };
    const render = ui.render.bind(ui);
    ui.render = () => { render(); translate(); };
    const notify = ui.notify.bind(ui); ui.notify = text => notify(casinoText(text));
    const announce = ui.announce.bind(ui); ui.announce = text => announce(casinoText(text));
    installSupportTargetUI(scene);
    ui.render();
}
