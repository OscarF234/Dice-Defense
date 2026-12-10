import { HYPERION } from './game/config.js';
import { HERO_ART } from './game/art/heroArt.js';
import { DEFAULT_SUMMON_COST, GOLD_CHIP_RULES, SUMMONABLE_HEROES } from './scrollProgression.js';
import { DICE_LOOKS, diePortrait } from './casino/config.js';
import { formatNumber } from './game/utils/format.js';
import './summoningUI.css';

const scrollIcon = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5h15a3 3 0 0 1 3 3v17H11a4 4 0 0 1-4-4V8a3 3 0 0 1 3-3Zm3 20a4 4 0 0 0-4 4h17a3 3 0 0 0 3-3v-1"/><path d="M16 10v10m-4-5h8M4 8h3"/></svg>`;
const ticketArt = new URL('./casino/assets/ticket-icon.svg', import.meta.url).href;

export function installSummoningUI(scene, catalog = SUMMONABLE_HEROES) {
    const ui = scene.ui;
    const nav = ui.root.querySelector('.hud-actions');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'summoning-open';
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = `<img class="casino-ticket-nav" src="${ticketArt}" alt=""><span>Draw die</span><b class="summoning-nav-count">0</b>`;
    nav.insertBefore(button, nav.firstChild);

    const backdrop = document.createElement('div');
    backdrop.className = 'summoning-backdrop';
    backdrop.hidden = true;
    const panel = document.createElement('section');
    panel.className = 'summoning-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Hall of Summoning');
    panel.hidden = true;
    panel.innerHTML = `
        <header class="summoning-heading casino-static"><div><small>THE GREEK REALM</small><h2>Hall of Summoning</h2><p>Buy tickets with gold chips to add new dice to your roster.</p></div><button type="button" class="summoning-close" aria-label="Close summoning">×</button></header>
        <div class="summoning-body">
            <div class="summoning-scroll-balance casino-static"><span class="summoning-scroll-emblem"><img src="${ticketArt}" alt=""></span><div><small>SUMMON TICKETS</small><strong class="summoning-balance">0</strong></div><p><strong class="summoning-gold-balance">0</strong> gold chips<br>+5 gold chips every 10 new waves</p></div>
            <h3>Dice</h3>
            <label class="casino-roster-search">Search collection <input type="search" aria-label="Search dice by name, ability or rarity" placeholder="Search 100 dice"></label>
            <div class="summoning-roster"></div>
        </div>`;
    ui.root.append(backdrop, panel);
    const roster = panel.querySelector('.summoning-roster');
    const balance = panel.querySelector('.summoning-balance');
    const count = button.querySelector('.summoning-nav-count');
    const drawArea = document.createElement('div');
    drawArea.className = 'casino-ticket-draw';
    drawArea.innerHTML = `<img src="${ticketArt}" alt="Summon ticket"><div><strong>Ticket Draw</strong><p>Buy a ticket for ${GOLD_CHIP_RULES.ticketCost} gold chips. Each ticket draws one new die.</p><small class="casino-draw-odds"></small><div class="casino-ticket-actions"><button type="button" class="casino-ticket-buy">BUY TICKET · ${GOLD_CHIP_RULES.ticketCost} GOLD CHIPS</button><button type="button" class="casino-draw-button">DRAW · 1 TICKET</button></div><output class="casino-draw-result" aria-live="polite"></output></div>`;
    drawArea.classList.add('casino-static');
    panel.querySelector('.summoning-scroll-balance').after(drawArea);

    const starter = document.createElement('article');
    starter.className = 'summoning-hero starter';
    starter.dataset.heroId = HYPERION.id;
    starter.innerHTML = `<span class="summoning-portrait"><img src="${HERO_ART[HYPERION.id].portrait}" alt=""></span><span class="summoning-hero-copy"><small>STARTER HERO</small><strong>${HYPERION.name}</strong><span>${HYPERION.title}</span></span><b>AVAILABLE</b>`;
    roster.append(starter);

    const entries = new Map();
    for (const hero of catalog) {
        const card = document.createElement('article');
        card.className = 'summoning-hero';
        card.dataset.heroId = hero.id;
        const portrait = document.createElement('span');
        portrait.className = 'summoning-portrait';
        if (hero.portrait) {
            const image = document.createElement('img');
            image.src = hero.portrait;
            image.alt = '';
            portrait.append(image);
        } else portrait.textContent = '✦';
        const copy = document.createElement('span');
        copy.className = 'summoning-hero-copy';
        const title = document.createElement('small');
        title.textContent = hero.rarity ? `${hero.rarity.toUpperCase()} DIE` : 'SUMMONABLE HERO';
        const name = document.createElement('strong');
        name.textContent = hero.name;
        const description = document.createElement('span');
        description.textContent = hero.title ?? '';
        const advantage = document.createElement('span');
        advantage.className = 'casino-trait-advantage';
        advantage.textContent = hero.advantage ?? '';
        copy.append(title, name, description, advantage);
        const summon = document.createElement('button');
        summon.type = 'button';
        summon.disabled = true;
        card.append(portrait, copy, summon);
        roster.append(card);
        entries.set(hero.id, { card, summon, cost: hero.scrollCost ?? DEFAULT_SUMMON_COST });
    }
    const search = panel.querySelector('.casino-roster-search input');
    search.addEventListener('input', () => {
        const query = search.value.trim().toLowerCase();
        for (const hero of catalog) {
            const card = entries.get(hero.id).card;
            card.hidden = !!query && !`${hero.name} ${hero.rarity} ${hero.ability} ${hero.advantage}`.toLowerCase().includes(query);
        }
    });
    if (!catalog.length) {
        const empty = document.createElement('p');
        empty.className = 'summoning-empty';
        empty.textContent = 'More dice will appear here when they join the game. Your tickets stay saved until then.';
        roster.append(empty);
    }

    let open = false;
    let previousFocus = null;
    let revealing = false;
    const drawButton = drawArea.querySelector('.casino-draw-button');
    const buyButton = drawArea.querySelector('.casino-ticket-buy');
    const drawResult = drawArea.querySelector('.casino-draw-result');
    buyButton.addEventListener('click', () => { if (scene.sim.buySummonTicket()) sync(); });
    drawButton.addEventListener('click', () => {
        if (revealing) return;
        const hero = scene.sim.summonRandomHero();
        if (!hero) return;
        revealing = true; drawArea.classList.add('drawing');
        drawResult.textContent = 'Drawing…'; sync();
        window.setTimeout(() => {
            revealing = false; drawArea.classList.remove('drawing');
            drawResult.innerHTML = diePortrait(DICE_LOOKS.find(die => die.heroId === hero.id)) + `${hero.name} unlocked!`;
            ui.render();
        }, 650);
    });
    function sync() {
        count.textContent = String(scene.sim.summonScrolls);
        balance.textContent = String(scene.sim.summonScrolls);
        panel.querySelector('.summoning-gold-balance').textContent = formatNumber(scene.sim.economy.goldChips);
        button.setAttribute('aria-label', `Open dice draw, ${scene.sim.summonScrolls} tickets available`);
        button.setAttribute('aria-expanded', String(open));
        panel.hidden = backdrop.hidden = !open;
        const odds = scene.sim.drawOdds?.();
        const remaining = odds?.remaining ?? catalog.filter(hero => !scene.sim.summonedHeroIds.includes(hero.id)).length;
        drawButton.disabled = revealing || scene.sim.summonScrolls < 1 || remaining === 0;
        buyButton.disabled = revealing || scene.sim.economy.goldChips < GOLD_CHIP_RULES.ticketCost || remaining === 0;
        drawButton.textContent = remaining ? 'DRAW · 1 TICKET' : 'COLLECTION COMPLETE';
        drawArea.querySelector('.casino-draw-odds').textContent = remaining
            ? `${remaining} unowned dice · ${odds ? Object.entries(odds.rarity).filter(([, p]) => p > 0).map(([r, p]) => `${r} ${(p * 100).toFixed(1)}%`).join(' · ') : 'no duplicates'} · no duplicates`
            : 'All dice collected · keep your remaining tickets';
        if (revealing) return;
        for (const [id, { card, summon }] of entries) {
            const owned = scene.sim.summonedHeroIds.includes(id);
            if (card.dataset.ownedState === String(owned)) continue;
            card.dataset.ownedState = String(owned);
            card.classList.toggle('owned', owned);
            summon.disabled = true;
            summon.textContent = owned ? 'OWNED' : 'IN THE DRAW';
        }
    }
    function close() {
        if (!open) return;
        open = false;
        sync();
        previousFocus?.focus();
    }
    button.addEventListener('click', () => {
        if (open) { close(); return; }
        previousFocus = document.activeElement;
        open = true;
        sync();
        panel.querySelector('.summoning-close').focus();
    });
    backdrop.addEventListener('click', close);
    panel.querySelector('.summoning-close').addEventListener('click', close);
    function onKeyDown(event) {
        if (!open) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopImmediatePropagation();
            close();
        } else if (event.key === 'Tab') {
            const focusable = [...panel.querySelectorAll('button:not(:disabled)')];
            const first = focusable[0], last = focusable.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    }
    window.addEventListener('keydown', onKeyDown, true);
    const originalRender = ui.render.bind(ui);
    ui.render = function renderWithSummoning() { originalRender(); sync(); };
    const originalDestroy = ui.destroy.bind(ui);
    ui.destroy = function destroyWithSummoning() {
        window.removeEventListener('keydown', onKeyDown, true);
        backdrop.remove(); panel.remove(); button.remove();
        originalDestroy();
    };
    sync();
}
