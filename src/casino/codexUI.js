import { isCoreDie, collectionPips } from './coreRoster.js';
import { DICE_LOOKS, diePortrait, CASINO_ART, ENEMY_NAMES } from './config.js';
import { DICE_SKILLS } from './diceDefinitions.js';
import { ENEMY_ARCHETYPES } from '../game/enemies/archetypes.js';
import { DICE_DEBUFFS } from '../game/combat/diceDebuffs.js';
import { enemyArtUrl } from './enemyArt.js';
import { TRAIT_ORDER, TRAIT_STYLES, MECHANICS, traitBadges, abilityBadges, diceGuide, enemyGuide,
    matchesGuideTraits, guideIcon, escapeGuideText as escape } from './fieldGuide.js';
import './codex.css';
import './fieldGuide.css';

const categories = ['Basic Combat', 'Elemental', 'Dragons', 'Arcane', 'Roll & Probability', 'Control & Utility', 'Support & Synergy', 'Economy', 'Nature & Creatures', 'Legendary & Cosmic'];
const counter = enemy => enemy.traits.includes('armored') ? 'Use magical or fire damage, Acid, Obsidian Dragon, or a die/equipment effect with armor piercing.'
    : enemy.traits.includes('support') || enemy.traits.includes('summoner') ? 'Focus this enemy first. Silence can interrupt its special abilities.'
        : enemy.traits.includes('regenerating') ? 'Burn and healing suppression keep its recovery under control.'
            : enemy.traits.includes('flying') ? 'Use aerial tracking, direct shots or chains. Ground effects miss.'
                : enemy.traits.includes('shielded') ? 'Crystal Dragon, Dispel and concentrated shield damage help break through.'
                    : enemy.category === 'Disruptor' ? 'Watch the cast warning. Warden protects nearby dice from debuffs.'
                        : enemy.traits.includes('swarm') ? 'Splash, chains and piercing attacks can hit the whole group.' : 'Keep several dice covering the path.';

function enemyPortrait(entry) {
    if (entry.rosterNumber) return `<img class="codex-enemy-art" src="${enemyArtUrl(entry)}" alt="${escape(entry.name)} character illustration">`;
    const extra = entry.art.atlas === 'extra';
    return `<span class="codex-enemy-atlas" aria-hidden="true" style="background-image:url('${CASINO_ART[extra ? 'enemiesExtra' : 'enemies'].url}');background-size:${extra ? '200% 200%' : '500% 400%'};background-position:${entry.art.frame % (extra ? 2 : 5) * (extra ? 100 : 25)}% ${Math.floor(entry.art.frame / (extra ? 2 : 5)) * (extra ? 100 : 100 / 3)}%"></span>`;
}

export function installCodexUI(scene) {
    const root = scene.ui.root, nav = root.querySelector('.hud-actions');
    const gallery = document.createElement('button'), dictionary = document.createElement('button');
    gallery.type = dictionary.type = 'button'; gallery.className = dictionary.className = 'casino-codex-open';
    gallery.textContent = 'Gallery'; dictionary.textContent = 'Enemies';
    gallery.setAttribute('aria-label', 'Open dice gallery'); dictionary.setAttribute('aria-label', 'Open enemy dictionary');
    nav.insertBefore(gallery, nav.firstChild); gallery.after(dictionary);
    const overlay = document.createElement('div'); overlay.className = 'casino-codex-overlay casino-static'; overlay.hidden = true;
    overlay.innerHTML = `<section class="casino-codex" role="dialog" aria-modal="true" aria-labelledby="codex-title">
        <header><div><small>THE LUCKY CIRCUIT · FIELD GUIDE</small><h2 id="codex-title">Dice Gallery</h2><p class="codex-subtitle"></p></div><button type="button" class="codex-close" aria-label="Close field guide">×</button></header>
        <nav class="codex-tabs" aria-label="Field guide sections"><button type="button" data-mode="dice">DICE GALLERY</button><button type="button" data-mode="enemies">ENEMY DICTIONARY</button></nav>
        <div class="codex-controls"><input type="search" placeholder="Search name, trait, ability or lore" aria-label="Search field guide"><select class="codex-filter" aria-label="Filter field guide"></select><select class="codex-grouping" aria-label="Organize field guide"></select><label><input type="checkbox" class="codex-legacy"> Include legacy collection</label><span class="codex-count" aria-live="polite"></span></div>
        <fieldset class="codex-trait-filter"><legend></legend><div class="codex-trait-buttons"></div><div class="codex-trait-options"><label><input type="checkbox" class="codex-match-all"> Match all selected traits</label><button type="button" class="codex-clear">Clear filters</button><span>Each enemy can have several traits.</span></div></fieldset>
        <div class="codex-scroll"><p class="codex-reading-key"></p><details class="codex-legend"><summary>Trait & ability key</summary><div class="codex-trait-key">${TRAIT_ORDER.map(id => `<div>${traitBadges([id])}<p>${escape(TRAIT_STYLES[id].description)}</p></div>`).join('')}</div><p>Trait icons describe an enemy. Ability icons describe what it actually does. A trait alone adds no hidden combat effect.</p></details><div class="codex-debuffs"></div><div class="codex-entries"></div></div>
        <footer>Browse every entry. Target badges on dice highlight matchup bonuses; dice can still attack other enemy traits.</footer>
        </section>`;
    root.append(overlay);
    const panel = overlay.querySelector('.casino-codex'), search = overlay.querySelector('input[type=search]');
    const filter = overlay.querySelector('.codex-filter'), grouping = overlay.querySelector('.codex-grouping');
    const legacy = overlay.querySelector('.codex-legacy'), matchAll = overlay.querySelector('.codex-match-all');
    const selectedTraits = new Set();
    let mode = 'dice', wasPaused = false, origin = gallery;
    function renderDie(entry) {
        const guide = diceGuide(entry), owned = entry.id === 'fire' || scene.sim.summonedHeroIds.includes(entry.heroId);
        return `<article class="codex-card codex-die-card" data-entry="${entry.heroId}"><div class="codex-card-top"><div class="codex-art-frame" style="--art-color:${entry.color}">${diePortrait(entry, '', collectionPips(scene.sim, entry.heroId))}</div><div><small>${entry.rarity}${guide.category >= 0 ? ` · ${categories[guide.category]}` : ''}</small><h3>${escape(entry.name)}</h3><span class="codex-owned ${owned ? 'owned' : ''}">${!isCoreDie(entry.heroId) ? 'ARCHIVED ? CONVERTED TO CORE ROSTER' : owned ? 'OWNED' : 'IN THE TICKET DRAW'}</span></div></div>
            <section class="codex-facts"><h4>ABILITIES</h4><div class="guide-badges">${abilityBadges(guide.abilityIds)}</div><p>${escape(guide.description)}</p></section>
            <section class="codex-facts"><h4>TRAIT TARGETS <span>matchup bonuses</span></h4><div class="guide-badges">${guide.traits.length ? traitBadges(guide.traits, { targets: true }) : '<span class="guide-universal">All traits · general utility</span>'}</div><p class="codex-specialty">${escape(guide.matchup)}</p></section>
            <blockquote class="codex-lore"><small>FROM THE CHRONICLES</small>${escape(guide.lore)}</blockquote>
            <details><summary>Ability upgrades</summary>${(DICE_SKILLS[entry.heroId] ?? [{ name: 'Fire evolutions', description: 'Choose Wildfire, Lucky Charm or Chip Runner in the skill tree.' }]).map(s => `<p><b>${escape(s.name)}</b> ${escape(s.description)}</p>`).join('')}</details></article>`;
    }
    function renderEnemy(entry) {
        const guide = enemyGuide(entry), record = scene.sim.progression.highestReached;
        return `<article class="codex-card codex-enemy-card ${entry.boss ? 'boss' : ''}" data-entry="${entry.id}"><div class="codex-card-top"><div class="codex-art-frame" style="--art-color:${entry.art.color ?? '#9aa4b8'}">${enemyPortrait(entry)}</div><div><small>${entry.category ?? 'Legacy'} · ${record >= entry.unlockWave ? 'INTRODUCED' : 'UPCOMING'}</small><h3>${escape(entry.rosterNumber ? entry.name : ENEMY_NAMES[entry.id] ?? entry.name)}</h3><span class="codex-wave">FIRST WAVE ${entry.unlockWave}</span></div></div>
            <section class="codex-facts"><h4>ENEMY TRAITS</h4><div class="guide-badges">${traitBadges(entry.traits)}</div></section>
            <section class="codex-facts"><h4>ABILITIES</h4><div class="codex-ability-list">${guide.abilities.map(a => `<div>${abilityBadges([a])}<p>${escape(a.description)}</p></div>`).join('')}</div></section>
            <p class="codex-counter"><b>FIELD NOTE</b> ${counter(entry)}</p><blockquote class="codex-lore"><small>FROM THE CHRONICLES</small>${escape(guide.lore)}</blockquote>
            <dl><div><dt>HP</dt><dd>×${entry.hpMultiplier}</dd></div><div><dt>SPEED</dt><dd>×${entry.speedMultiplier}</dd></div>${entry.boss ? '<div><dt>ENCOUNTER</dt><dd>Every 25 waves</dd></div>' : ''}</dl></article>`;
    }
    function render() {
        const isDice = mode === 'dice', query = search.value.trim().toLowerCase();
        const entries = isDice ? DICE_LOOKS.filter(d => isCoreDie(d.heroId) || legacy.checked) : Object.values(ENEMY_ARCHETYPES).filter(e => e.rosterNumber || legacy.checked);
        const matches = entries.filter(entry => {
            const guide = isDice ? diceGuide(entry) : enemyGuide(entry), category = isDice ? entry.rarity.toLowerCase() : entry.category ?? 'Legacy';
            const text = `${entry.name} ${guide.lore} ${guide.traits.join(' ')} ${isDice ? `${guide.description} ${guide.matchup} ${guide.abilityIds.map(id => MECHANICS[id].name).join(' ')}` : guide.abilities.map(a => `${a.name} ${a.description}`).join(' ')}`;
            return (!query || text.toLowerCase().includes(query)) && (filter.value === 'all' || category === filter.value)
                && matchesGuideTraits(guide.traits, [...selectedTraits], matchAll.checked);
        });
        overlay.querySelector('.codex-count').textContent = `${matches.length} / ${entries.length}`;
        overlay.querySelector('.codex-trait-buttons').innerHTML = TRAIT_ORDER.map(id => {
            const count = entries.filter(e => (isDice ? diceGuide(e).traits : e.traits).includes(id)).length;
            return `<button type="button" data-filter-trait="${id}" aria-pressed="${selectedTraits.has(id)}" ${count ? '' : 'disabled'} title="${escape(TRAIT_STYLES[id].description)}">${traitBadges([id])}<b>${count}</b></button>`;
        }).join('');
        const groups = new Map();
        if (grouping.value === 'wave') matches.sort((a, b) => a.unlockWave - b.unlockWave || a.rosterNumber - b.rosterNumber);
        if (grouping.value === 'name') matches.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of matches) {
            const guide = isDice ? diceGuide(entry) : null;
            const keys = grouping.value === 'traits' ? entry.traits
                : grouping.value === 'targets' ? guide.traits.length ? guide.traits : ['universal']
                    : [grouping.value === 'collection' ? guide.category < 0 ? 'starter' : `category-${guide.category}` : 'all'];
            for (const key of keys) {
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(entry);
            }
        }
        let ordered = [...groups];
        if (['traits', 'targets'].includes(grouping.value)) ordered.sort(([a], [b]) => (TRAIT_ORDER.indexOf(a) < 0 ? 99 : TRAIT_ORDER.indexOf(a)) - (TRAIT_ORDER.indexOf(b) < 0 ? 99 : TRAIT_ORDER.indexOf(b)));
        const sorted = ordered.flatMap(([, values]) => values);
        const title = grouping.value === 'wave' ? 'Encounter order' : grouping.value === 'name' ? 'Alphabetical index' : 'The complete dice collection';
        const sections = ['traits', 'targets'].includes(grouping.value)
            ? ordered.map(([trait, values]) => `<section class="codex-group"><h3 class="codex-group-title">${traitBadges([trait], { targets: isDice })}<span>${values.length} entries</span></h3><div class="codex-grid">${values.map(isDice ? renderDie : renderEnemy).join('')}</div></section>`).join('')
            : grouping.value === 'collection'
                ? ordered.map(([category, values]) => `<section class="codex-group"><h3 class="codex-group-title">${category === 'starter' ? 'Starter die' : escape(categories[Number(category.replace('category-', ''))] ?? 'Collection')}<span>${values.length} entries</span></h3><div class="codex-grid">${values.map(renderDie).join('')}</div></section>`).join('')
                : `<section class="codex-group"><h3 class="codex-group-title">${title}<span>${sorted.length} entries</span></h3><div class="codex-grid">${sorted.map(isDice ? renderDie : renderEnemy).join('')}</div></section>`;
        overlay.querySelector('.codex-entries').innerHTML = sorted.length ? sections : '<p class="codex-empty">No matching entries. Clear a trait or try another search.</p>';
        overlay.querySelector('.codex-debuffs').hidden = isDice;
    }
    function switchMode(next) {
        mode = next; search.value = ''; legacy.checked = false; selectedTraits.clear(); matchAll.checked = false;
        filter.innerHTML = (mode === 'dice' ? ['all', 'starter', 'common', 'rare', 'epic', 'legendary', 'mythic'] : ['all', 'Basic', 'Disruptor', 'Advanced', 'Boss', 'Legacy'])
            .map(value => `<option value="${value}">${value === 'all' ? 'All rarities / roles' : value.toUpperCase()}</option>`).join('');
        grouping.innerHTML = (mode === 'dice' ? [['collection', 'Sort: collection'], ['targets', 'Sort: target trait'], ['name', 'Sort: A–Z']] : [['traits', 'Sort: enemy trait'], ['wave', 'Sort: encounter'], ['name', 'Sort: A–Z']])
            .map(([value, name]) => `<option value="${value}">${name}</option>`).join('');
        overlay.querySelector('h2').textContent = mode === 'dice' ? 'Dice Gallery' : 'Enemy Dictionary';
        overlay.querySelector('.codex-subtitle').textContent = mode === 'dice' ? '30 active dice. Abilities, target traits, lore and evolutions.' : '30 regular enemies, introduced every 5 waves. Six bosses debut at waves 25–150.';
        overlay.querySelector('.codex-trait-filter legend').textContent = mode === 'dice' ? 'FILTER BY TRAIT TARGET' : 'FILTER BY ENEMY TRAIT';
        overlay.querySelector('.codex-reading-key').innerHTML = mode === 'dice' ? '<b>ABILITIES</b> show what a die does. <b>TRAIT TARGETS</b> show its bonuses. Multiple target badges mean it counters several traits.'
            : '<b>TRAITS</b> are classifications. <b>ABILITIES</b> are mechanics. All traits are shown, even when an enemy belongs to more than one group.';
        for (const tab of overlay.querySelectorAll('[data-mode]')) tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
        render(); overlay.querySelector('.codex-scroll').scrollTop = 0;
    }
    function close() { if (overlay.hidden) return; overlay.hidden = true; scene.sim.paused = wasPaused; scene.ui.render(); origin.focus(); }
    function open(next, button) { if (overlay.hidden) { wasPaused = scene.sim.paused; scene.sim.paused = true; } origin = button; overlay.hidden = false; switchMode(next); search.focus(); }
    gallery.onclick = () => open('dice', gallery); dictionary.onclick = () => open('enemies', dictionary);
    overlay.querySelector('.codex-close').onclick = close;
    overlay.addEventListener('click', event => {
        if (event.target === overlay) close();
        const tab = event.target.closest('[data-mode]'); if (tab) switchMode(tab.dataset.mode);
        const trait = event.target.closest('[data-filter-trait]');
        if (trait) {
            const id = trait.dataset.filterTrait; selectedTraits.has(id) ? selectedTraits.delete(id) : selectedTraits.add(id);
            render(); overlay.querySelector(`[data-filter-trait="${id}"]`)?.focus(); overlay.querySelector('.codex-scroll').scrollTop = 0;
        }
    });
    overlay.querySelector('.codex-clear').onclick = () => { selectedTraits.clear(); search.value = ''; filter.value = 'all'; matchAll.checked = false; render(); };
    for (const element of [search, filter, grouping, legacy, matchAll]) element.addEventListener('input', () => { render(); overlay.querySelector('.codex-scroll').scrollTop = 0; });
    overlay.querySelector('.codex-debuffs').innerHTML = `<details><summary>Dice debuff reference · 10 temporary effects + Shuffle</summary><div>${Object.entries(DICE_DEBUFFS).map(([id, d]) => `<div>${abilityBadges([{ id, name: d.name, icon: id, color: `#${d.color.toString(16)}` }])}<p>${d.description}</p></div>`).join('')}<div>${abilityBadges([{ id: 'shuffle', name: 'Shuffle', icon: 'scramble' }])}<p>Two dice swap occupied unlocked slots for 4 seconds. Original positions are restored and saved.</p></div></div></details>`;
    const key = event => {
        if (overlay.hidden) return;
        if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close(); }
        if (event.key === 'Tab') {
            const items = [...panel.querySelectorAll('button,input,select,summary')].filter(e => !e.disabled && e.getClientRects().length), first = items[0], last = items.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    };
    window.addEventListener('keydown', key, true);
    const create = scene.create.bind(scene);
    scene.create = function createWithCodex() {
        create(); this.events.once('shutdown', () => { window.removeEventListener('keydown', key, true); overlay.remove(); gallery.remove(); dictionary.remove(); });
    };
    return { openGallery: () => open('dice', gallery), openDictionary: () => open('enemies', dictionary), close };
}
