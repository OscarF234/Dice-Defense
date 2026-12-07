import { GAME, HYPERION, MAP } from '../config.js';
import { formatNumber as fmt } from '../utils/format.js';
import { HERO_ART } from '../art/heroArt.js';

const paths = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    gold: '<path d="m12 2 9 10-9 10L3 12Z"/><path d="m12 7 4 5-4 5-4-5Z"/>',
    shield: '<path d="m12 2 8 3v7c0 5-8 10-8 10S4 17 4 12V5Z"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    loop: '<path d="M20 8a9 9 0 1 0 1 8M20 2v6h-6"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    play: '<path d="m8 4 12 8-12 8Z"/>',
    full: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    move: '<path d="M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4"/>'
};
export const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.sun}</svg>`;
const titan = `<img src="${HERO_ART[HYPERION.id].portrait}" alt="" draggable="false">`;

export class GameUI {
    constructor(scene, simulation) {
        this.scene = scene; this.sim = simulation; this.selectedId = null;
        this.root = document.getElementById('app');
        this.root.className = 'mythbound-game';
        this.root.innerHTML = `
        <main class="world-stage" aria-label="Mythbound battlefield">
            <div id="game-container" aria-label="Battlefield. Select Hyperion below, then click one of the eight sacred altars to summon. Click a guardian to upgrade."></div>
            <header class="game-hud">
                <div class="hud-left"><div class="gold-readout" title="Gold">${icon('gold')}<strong id="gold">180</strong></div><div class="base-readout" title="Base health">${icon('shield')}<span id="hp">20 / 20</span><span class="hp-track"><i id="hp-fill"></i></span></div></div>
                <div class="wave-readout"><div><span>WAVE <strong id="wave">1</strong></span><span class="mode-badge" id="mode">PUSH</span><small>BEST <b id="highest">0</b><span id="cleared">0 cleared</span></small></div><div class="wave-track"><i id="wave-fill"></i></div></div>
                <nav class="hud-actions" aria-label="Game controls"><button id="speed" title="Toggle game speed">1×</button><button id="pause" class="icon-button" aria-label="Pause game">${icon('pause')}</button><button id="fullscreen" class="icon-button" aria-label="Toggle fullscreen" title="Fullscreen · F">${icon('full')}</button></nav>
            </header>
            <div class="wave-announcement" id="announcement" aria-live="polite" hidden></div>
            <div class="world-status"><span id="battle-status">Place your first guardian</span><span id="enemy-count"></span><span id="save-status" title="Saved locally in this browser. No offline progression.">LOCAL SAVE</span></div>
            <div class="game-notice" id="notice" role="status" aria-live="polite"><span id="notice-text">Green Meadow. Click a sacred altar to summon Hyperion.</span></div>
        </main>
        <aside class="management-dock" aria-label="Guardian management">
            <section class="hero-roster"><small class="dock-label">GREEN MEADOW <span id="tower-count">0/8</span></small><button id="summon" class="hero-choice" title="Summon Hyperion · 1" aria-pressed="false"><span class="hero-portrait">${titan}</span><span class="hero-choice-copy"><strong>Hyperion</strong><span>Titan of heavenly light</span><b>${icon('gold')} ${HYPERION.cost} <small>SUMMON</small></b></span><kbd>1</kbd></button></section>
            <section class="guardian-detail" aria-label="Selected guardian details"><div class="detail-heading"><strong id="inspector-title">Hyperion</strong><span id="level-tag">SUN TITAN</span><button id="close-selection" class="icon-button" aria-label="Close guardian details" hidden>${icon('close')}</button></div><div class="guardian-content"><div class="stats"><span><small>Damage</small><strong id="damage">18</strong></span><span><small>Attack speed</small><strong id="attack-speed">0.85/s</strong></span><span><small>Range</small><strong id="range">163</strong></span></div><div class="solar-ability"><div class="ability-heading">${icon('sun')}<strong>Solar Burst</strong><div id="attack-pips" class="attack-pips"></div></div><p id="burst-info"></p></div><div class="upgrade-actions" id="selected-actions" hidden><button id="upgrade" class="buy-button"><span>Upgrade</span><b id="upgrade-cost"></b></button><div class="upgrade-footer"><span id="upgrade-preview"></span><button id="move" class="icon-button" title="Reposition guardian for free" aria-label="Reposition guardian">${icon('move')}</button></div></div><div class="placement-controls" id="placement-controls"><span id="placement-hint">Click an empty altar to summon.</span><button id="cancel" class="quiet-button" hidden>Cancel</button></div></div></section>
            <section class="expedition-controls" aria-label="Push and farming controls"><small class="dock-label" id="mode-help">EXPEDITION</small><div class="farm-control"><label for="farm-wave">Farm wave</label><select id="farm-wave" aria-label="Choose a cleared wave to farm"><option value="1">1 · recovery</option></select><button id="farm" class="quiet-button">${icon('loop')}<span id="farm-label">Farm</span></button></div><button id="push" class="push-button"><span id="push-label">Begin defense</span>${icon('arrow')}</button></section>
        </aside>`;
        this.el = Object.fromEntries([...this.root.querySelectorAll('[id]')].map(e => [e.id, e]));
        this.el.summon.onclick = () => this.toggleSummon();
        this.el.upgrade.onclick = () => this.upgrade();
        this.el.move.onclick = () => { this.scene.placement = 'move'; this.scene.updatePointer(); this.render(); };
        this.el.cancel.onclick = () => this.scene.cancelPlacement();
        this.el['close-selection'].onclick = () => this.select(null);
        this.el.farm.onclick = () => { this.sim.switchMode('farm', Number(this.el['farm-wave'].value)); this.persist(); this.render(); };
        this.el['farm-wave'].onchange = () => {
            if (this.sim.progression.mode === 'farm') { this.sim.switchMode('farm', Number(this.el['farm-wave'].value)); this.persist(); }
        };
        this.el.push.onclick = () => {
            if (this.sim.phase === 'ready') this.sim.startWave();
            else if (this.sim.progression.mode === 'farm') this.sim.switchMode('push');
            else if (this.sim.phase === 'intermission') this.sim.countdown = 0;
            this.persist(); this.render();
        };
        this.el.pause.onclick = () => { this.sim.paused = !this.sim.paused; this.render(); };
        this.el.speed.onclick = () => { this.sim.speed = this.sim.speed === 1 ? 2 : 1; this.render(); };
        this.el.fullscreen.onclick = () => this.fullscreen();
        this.render();
    }
    toggleSummon() {
        if (this.scene.placement === 'summon') this.scene.cancelPlacement();
        else if (this.sim.economy.gold >= HYPERION.cost && this.sim.towers.length < MAP.summonSpots.length) { this.scene.placement = 'summon'; this.scene.updatePointer(); }
        else this.sim.notify(this.sim.towers.length >= MAP.summonSpots.length ? 'All eight altars are occupied. Upgrade or reposition a guardian.' : 'Not enough gold to summon Hyperion.');
        this.render();
    }
    upgrade() {
        if (this.sim.upgrade(this.selectedId)) {
            if (!this.scene.reducedMotion) this.el.upgrade.animate([{ background: '#b1f4d8' }, { background: '#32766c' }], { duration: 360 });
            this.persist(); this.render();
        }
    }
    async fullscreen() {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch { this.sim.notify('Fullscreen is unavailable. Maximize the browser to expand the battlefield.'); }
    }
    select(id) {
        const changed = this.selectedId !== id;
        this.selectedId = id; this.scene.cancelPlacement();
        if (changed && id !== null) this.scene.selectionPulse = 1;
        this.render();
    }
    announce(text) {
        this.text('announcement', text); this.el.announcement.hidden = false;
        this.el.announcement.classList.remove('show');
        void this.el.announcement.offsetWidth;
        this.el.announcement.classList.add('show');
        clearTimeout(this.announcementTimer);
        this.announcementTimer = setTimeout(() => { this.el.announcement.hidden = true; }, 2100);
    }
    notify(message) {
        this.text('notice-text', message); this.el.notice.hidden = false;
        clearTimeout(this.noticeTimer);
        this.noticeTimer = setTimeout(() => { this.el.notice.hidden = true; }, 6500);
    }
    persist() { this.scene.persist(); }
    text(id, text) { if (this.el[id].textContent !== String(text)) this.el[id].textContent = text; }
    render() {
        const s = this.sim, p = s.progression, hero = s.towers.find(t => t.id === this.selectedId);
        const stats = hero?.stats() ?? { damage: HYPERION.damage, attacksPerSecond: HYPERION.attacksPerSecond, range: HYPERION.range, burstMultiplier: HYPERION.burstMultiplier, burstEvery: HYPERION.burstEvery, splashRadius: HYPERION.splashRadius };
        this.text('gold', fmt(s.economy.gold)); this.text('wave', s.wave);
        this.text('highest', p.highestReached); this.text('cleared', `${p.highestCleared} cleared`);
        this.text('hp', `${s.baseHP} / ${GAME.baseHP}`);
        this.el['hp-fill'].style.width = `${s.baseHP / GAME.baseHP * 100}%`;
        this.text('mode', p.mode.toUpperCase()); this.el.mode.classList.toggle('farming', p.mode === 'farm');
        const remaining = s.phase === 'combat' ? s.waves.remaining(s.enemies.length) : 0;
        this.text('enemy-count', s.phase === 'combat' ? `${remaining} enemies remaining` : '');
        this.el['wave-fill'].style.width = `${s.phase === 'combat' ? 100 * (1 - remaining / s.waves.definition.count) : s.phase === 'intermission' ? 100 : 0}%`;
        this.text('battle-status', s.paused ? 'PAUSED' : s.phase === 'ready' ? 'Place your first guardian' : s.phase === 'intermission' ? `Next wave in ${Math.max(0, s.countdown).toFixed(1)}s` : `Wave ${s.wave} · ${p.mode === 'farm' ? 'Farming' : 'Defending'}`);
        this.text('mode-help', p.mode === 'farm' ? `FARMING WAVE ${p.farmWave}` : 'EXPEDITION');
        this.text('push-label', s.phase === 'ready' ? 'Begin defense' : p.mode === 'farm' ? `Push wave ${p.nextPush}` : s.phase === 'intermission' ? 'Next wave' : 'Pushing');
        this.el.push.disabled = !s.towers.length || (p.mode === 'push' && s.phase === 'combat');
        this.text('farm-label', p.mode === 'farm' ? 'Farming' : 'Farm'); this.el.farm.disabled = p.mode === 'farm';
        const optionsKey = `${p.highestCleared}:${p.mode}:${p.farmWave}`;
        if (this.optionsKey !== optionsKey) {
            const previous = Number(this.el['farm-wave'].value);
            this.el['farm-wave'].replaceChildren(...Array.from({ length: Math.max(1, p.highestCleared) }, (_, i) => new Option(p.highestCleared ? `${i + 1}` : '1 · recovery', i + 1)));
            this.el['farm-wave'].value = p.mode === 'farm' ? p.farmWave : p.clampFarm(previous);
            this.optionsKey = optionsKey;
        }
        const paused = String(s.paused);
        if (this.pauseState !== paused) {
            this.el.pause.innerHTML = icon(s.paused ? 'play' : 'pause');
            this.el.pause.setAttribute('aria-label', s.paused ? 'Resume game' : 'Pause game'); this.pauseState = paused;
        }
        this.text('speed', `${s.speed}×`); this.text('tower-count', `${s.towers.length}/${MAP.summonSpots.length}`);
        this.el.summon.disabled = (s.economy.gold < HYPERION.cost || s.towers.length >= MAP.summonSpots.length) && this.scene.placement !== 'summon';
        this.el.summon.classList.toggle('active', this.scene.placement === 'summon');
        this.el.summon.setAttribute('aria-pressed', this.scene.placement === 'summon' ? 'true' : 'false');
        this.text('placement-hint', this.scene.placement ? 'Choose an empty altar. Right-click to cancel.' : 'Click an empty altar to summon.');
        this.el.cancel.hidden = !this.scene.placement;
        this.el['placement-controls'].hidden = !!hero && !this.scene.placement;
        this.text('inspector-title', 'Hyperion'); this.text('level-tag', hero ? `ALTAR ${hero.slotId} / LEVEL ${hero.level}` : 'SUN TITAN');
        this.text('damage', fmt(stats.damage)); this.text('attack-speed', `${stats.attacksPerSecond.toFixed(2)}/s`); this.text('range', fmt(stats.range));
        this.text('burst-info', `Every ${stats.burstEvery}th shot · ${stats.burstMultiplier.toFixed(2)}× damage · ${Math.round(HYPERION.splashRatio * 100)}% splash / ${Math.round(stats.splashRadius)} range`);
        this.el['selected-actions'].hidden = !hero || !!this.scene.placement;
        this.el['close-selection'].hidden = !hero;
        const charge = hero ? hero.attacks % HYPERION.burstEvery : 0;
        if (charge !== this.lastCharge || this.lastCharge === undefined) {
            this.el['attack-pips'].innerHTML = Array.from({ length: HYPERION.burstEvery }, (_, i) => `<i class="${i < charge ? 'filled' : ''}"></i>`).join(''); this.lastCharge = charge;
        }
        if (hero) {
            const next = hero.stats(hero.level + 1);
            this.text('upgrade-preview', `${fmt(stats.damage)} → ${fmt(next.damage)} damage`);
            this.el.upgrade.title = `Next level: ${fmt(next.damage)} damage, ${next.attacksPerSecond.toFixed(2)} attacks/s, ${next.range} range, ${next.burstMultiplier.toFixed(2)}× Solar Burst`;
            this.text('upgrade-cost', `${fmt(hero.upgradeCost)} gold`);
            this.el.upgrade.disabled = s.economy.gold < hero.upgradeCost;
        }
    }
    destroy() { clearTimeout(this.noticeTimer); clearTimeout(this.announcementTimer); this.root.innerHTML = ''; }
}
