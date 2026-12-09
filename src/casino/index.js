import { paintAttackPatterns } from './weaponPresentation.js';
import { SHARED_DIE_RIM } from './coreArt.js';
import { FACE_VEIL_TEXTURE, FACE_VEIL_URL } from './artifactPresentation.js';
import { createDamageAggregator, DAMAGE_POPUPS } from './combatReadability.js';
import { CASINO_ART, CASINO_STYLE as C, CHIP_SYMBOL } from './config.js';
import { registerCasinoFrames, paintDice, paintEnemies, paintProjectiles, paintCasinoSkills, enemySize } from './actors.js';
import { drawCasinoMap, redrawCasinoRoute, paintCasinoFloor } from './board.js';
import { installCasinoUI } from './ui.js';
import { HERO_ART } from '../game/art/heroArt.js';
import { createCasinoEffects } from './effects.js';
import { formatNumber } from '../game/utils/format.js';
import './casino.css';
import { DICE_LOOKS } from './config.js';
import { CASINO_ENEMIES } from '../game/enemies/casinoRoster.js';
import { enemyArtUrl } from './enemyArt.js';
import { createStatusVisuals } from './statusVisuals.js';
import { createBackgroundMusic, createCombatAudio, BGM_AUDIO, HIT_AUDIO, KILL_AUDIO } from './killAudio.js';

export function installCasinoPresentation(scene) {
    installCasinoUI(scene);
    // Load only the active presentation. Legacy art remains in the repository.
    scene.preload = function preloadCasino() {
        this.load.audio(KILL_AUDIO.key, KILL_AUDIO.url);
        this.load.audio(HIT_AUDIO.key, HIT_AUDIO.url);
        this.load.audio(BGM_AUDIO.key, BGM_AUDIO.url);
        for (const art of Object.values(CASINO_ART)) this.load.image(art.key, art.url);
        const loadedDice = new Set();
        this.load.image('core-die-rim', SHARED_DIE_RIM);
        this.load.svg(FACE_VEIL_TEXTURE, FACE_VEIL_URL, { width: 512, height: 512 });
        for (const look of DICE_LOOKS) if (look.faceArt) this.load.svg(look.faceArt.texture, look.faceArt.url, { width: 256, height: 256 });
        for (const look of DICE_LOOKS) if (look.texture && (look.cleanArt || this.sim.towers.some(h => h.definition.id === look.heroId)) && !loadedDice.has(look.texture)) { this.load.image(look.texture, look.artUrl); loadedDice.add(look.texture); }
        for (const enemy of CASINO_ENEMIES) this.load.image(enemy.art.key, enemyArtUrl(enemy));
        this.load.image(HERO_ART.hyperion.texture, CASINO_ART.dice.url); // Invisible legacy preview compatibility.
    };
    scene.drawMap = function createCasinoBoard() { registerCasinoFrames(this); drawCasinoMap(this); };
    const fit = scene.fitBattlefield.bind(scene);
    scene.fitBattlefield = function fitCasinoBoard() { fit(); this.casinoBaseZoom = this.cameras.main.zoom; redrawCasinoRoute(this); };
    scene.focusCasinoBoard = function focusCasinoBoard() {
        const hero = this.sim.towers.find(h => h.id === this.ui.selectedId) ?? this.sim.towers[0];
        const slot = this.sim.gridTiles.find(t => t.id === this.ui.selectedSpotId);
        const focus = slot ?? hero ?? { x: 640, y: 320 };
        this.casinoZoom = Math.min(3, (this.casinoZoom ?? 1) + .65);
        this.cameras.main.setZoom(this.casinoBaseZoom * this.casinoZoom).centerOn(focus.x, focus.y);
    };
    const create = scene.create.bind(scene);
    scene.create = function createCasinoPresentation() {
        create(); this.casinoDice = new Map(); this.casinoEnemies = new Map();
        this.casinoEffects = createCasinoEffects(this);
        this.casinoDamagePopups = createDamageAggregator(e => this.float(e.x, e.y, `${formatNumber(e.amount)}`, '#ffffff', e));
        this.casinoStatuses = createStatusVisuals(this);
        this.casinoCombatAudio = createCombatAudio(this);
        this.casinoBackgroundMusic = createBackgroundMusic(this);
        if (!this.casinoUpgradeHooksInstalled) {
            this.casinoUpgradeHooksInstalled = true;
            const learned = this.solarSkills.buy.bind(this.solarSkills);
            this.solarSkills.buy = (hero, id) => {
                const success = learned(hero, id);
                if (success) this.sim.emit('upgrade', { x: hero.x, y: hero.y });
                return success;
            };
            for (const name of ['buyPokerWeapon', 'buySymbolRune']) {
                if (!this.sim[name]) continue;
                const purchase = this.sim[name].bind(this.sim);
                this.sim[name] = (...args) => {
                    const before = this.sim.economy.gold, success = purchase(...args);
                    const hero = this.sim.towers.find(h => h.id === args[0]);
                    if (success && hero && this.sim.economy.gold < before)
                        this.sim.emit('upgrade', { x: hero.x, y: hero.y });
                    return success;
                };
            }
        }
        this.events.once('shutdown', () => {
            this.casinoDamagePopups.clear();
            this.casinoCombatAudio.destroy();
            this.casinoBackgroundMusic.destroy();
            this.casinoDice.clear(); this.casinoEnemies.clear(); this.casinoEffects.destroy(); this.casinoStatuses.destroy();
        });
    };
    scene.enemyVisualHeight = enemySize;
    scene.dieVisualRadius = C.dieSize * .52;
    scene.drawUnits = function drawCasinoUnits(time) {
        this.units.clear(); this.rangeGraphics.clear(); this.heroPreview.setVisible(false);
        paintCasinoFloor(this, time);
        const hero = this.sim.towers.find(h => h.id === this.ui.selectedId);
        if (hero && !this.placement) {
            this.rangeGraphics.fillStyle(C.mint, .04).fillCircle(hero.x, hero.y, hero.stats().range);
            this.rangeGraphics.lineStyle(1.5, C.mint, .35).strokeCircle(hero.x, hero.y, hero.stats().range);
        }
        if (!this.casinoDice) return;
        paintAttackPatterns(this, time); paintDice(this, time); paintEnemies(this, time); paintProjectiles(this);
    };
    let balanceAnimation;
    scene.float = function casinoPopup(x, y, text, color, options = {}) {
        const black = text.startsWith('◆');
        const reward = text.startsWith('+');
        const damage = !black && !reward && !text.includes('HP');
        const critical = !!options.critical;
        if (this.activeLabels >= DAMAGE_POPUPS.maxLabels + 3 || this.activeLabels >= DAMAGE_POPUPS.maxLabels && !options.critical && !options.major) return;
        this.activeLabels++;
        const label = this.add.text(x, y, reward ? `${CHIP_SYMBOL} ${text}` : text, {
            fontFamily: 'Arial', fontSize: critical ? 25 : reward || black || damage ? 17 : 13,
            fontStyle: 'bold', color: black ? '#e4d8fb' : critical ? '#ffe45c' : reward ? '#f04b5a' : damage ? '#ffffff' : color,
            stroke: '#160f12', strokeThickness: critical ? 5 : 4, resolution: 2
        }).setOrigin(.5).setDepth(30);
        this.tweens.add({ targets: label, y: y - (this.reducedMotion ? 0 : critical ? 45 : 34), alpha: 0,
            duration: this.reducedMotion ? 260 : critical ? 900 : 720,
            onComplete: () => { label.destroy(); this.activeLabels--; } });
    };
    const handle = scene.handleEvents.bind(scene);
    scene.handleEvents = function casinoEvents() {
        
        const earned = this.sim.events.some(event => event.type === 'kill' && event.reward > 0);
        for (const event of this.sim.events) {
            if (event.type === 'hit') { this.casinoCombatAudio?.playHit(); this.casinoDamagePopups?.add(event); }
            if (['wave', 'defeat'].includes(event.type)) this.casinoDamagePopups?.clear();
            if (event.type === 'kill') this.casinoCombatAudio?.playKill();
            this.casinoEffects?.onEvent(event);
            if (event.type === 'blackChipReward') this.float(event.x, event.y - 42, `◆ +${formatNumber(event.amount)}`, '#e4d8fb');
            if (event.type === 'dicePulse') this.ring(event.x, event.y, event.radius, event.color, 300);
            if (['enemyAbility', 'enemyTelegraph'].includes(event.type)) {
                const color = event.color ?? (event.type === 'enemyTelegraph' ? 0xffc96a : 0xc8a0f7);
                this.ring(event.x, event.y, Math.min(85, event.radius ?? 38), color, 500);
                if (!this.reducedMotion) {
                    const text = this.add.text(event.x, event.y - 46, event.name, { fontFamily: 'Arial', fontSize: 11, fontStyle: 'bold', color: `#${color.toString(16).padStart(6, '0')}`, stroke: '#18101f', strokeThickness: 3 }).setOrigin(.5).setDepth(29);
                    this.tweens.add({ targets: text, y: event.y - 65, alpha: 0, duration: 950, onComplete: () => text.destroy() });
                }
            }
            if (['diceShuffle', 'enemyBlink'].includes(event.type) && !this.reducedMotion) {
                const line = this.add.graphics().setDepth(27);
                line.lineStyle(5, 0xd8a1ff, .8).lineBetween(event.x, event.y, event.toX, event.toY);
                this.tweens.add({ targets: line, alpha: 0, duration: 650, onComplete: () => line.destroy() });
                this.ring(event.toX, event.toY, 38, 0xd8a1ff, 600);
            }
            if (event.type === 'diceChain' && event.points?.length > 1) {
                const arc = this.add.graphics().setDepth(22);
                arc.lineStyle(8, event.color, .16).strokePoints(event.points);
                arc.lineStyle(3, 0xeefbff, .9).strokePoints(event.points);
                this.tweens.add({ targets: arc, alpha: 0, duration: this.reducedMotion ? 80 : 250,
                    onComplete: () => arc.destroy() });
            }
        }
        handle();
        
        if (earned) {
            const readout = this.ui?.root?.querySelector('#gold');
            if (readout) {
                readout.textContent = formatNumber(this.sim.economy.gold);
                balanceAnimation?.cancel();
                if (!this.reducedMotion) balanceAnimation = readout.animate([
                    { transform: 'scale(1)' }, { transform: 'scale(1.35)', color: '#f04b5a', offset: .42 },
                    { transform: 'scale(1)' }
                ], { duration: 440, easing: 'ease-out' });
            }
        }
    };
    const update = scene.update.bind(scene);
    scene.update = function updateCasino(time, delta) {
        // Input can buy levels while combat is paused or catching up. Render
        // those purchases before advancing combat and pruning its visual events.
        if (this.sim.events.some(event => event.type === 'upgrade')) this.handleEvents();
        update(time, delta); paintCasinoSkills(this); this.casinoDamagePopups?.update(delta / 1000); this.casinoEffects?.update(delta / 1000); this.casinoStatuses?.update(time);
    };
}
