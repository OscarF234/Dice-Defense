import { Scene } from 'phaser';
import { GAME, MAP, HYPERION, ENEMIES } from '../config.js';
import { Simulation } from '../systems/Simulation.js';
import { loadSave, saveGame } from '../systems/Save.js';
import { GameUI } from '../ui/GameUI.js';
import { formatNumber } from '../utils/format.js';
import { drawBattlefield, drawMeadowLife, drawAltarHighlights, fitMeadowGround } from '../rendering/Battlefield.js';
import { meadowSVG } from '../rendering/MeadowArt.js';
import { MEADOW_ART } from '../rendering/MapArt.js';
import { HERO_ART } from '../art/heroArt.js';
import { beginHeroAttack, attackPose, drawHeroAttackEffects } from '../rendering/HeroAttackAnimation.js';

export class Game extends Scene {
    constructor() { super('Game'); }
    prepare() {
        let saved = null;
        try { saved = loadSave(localStorage); } catch { /* Storage may be disabled. */ }
        this.sim = new Simulation(saved);
        this.placement = null; this.previewPoint = null;
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.selectionPulse = 0;
        this.shotPulses = new Map();
        this.attackAnimations = new Map();
        this.activeLabels = 0; this.activeRings = 0; this.activeSparks = 0;
        this.ui = new GameUI(this, this.sim);
    }
    preload() {
        const art = meadowSVG(MAP, this.sim.path);
        this.load.svg('green-meadow-art', `data:image/svg+xml;base64,${btoa(art)}`, { scale: 1.25 });
        for (const art of Object.values(MEADOW_ART)) this.load.image(art.key, art.url);
        for (const art of Object.values(HERO_ART)) this.load.image(art.texture, art.sprite);
    }
    create() {
        this.drawMap();
        this.rangeGraphics = this.add.graphics().setDepth(5);
        this.units = this.add.graphics().setDepth(10);
        this.heroSprites = new Map();
        this.attackGraphics = this.add.graphics().setDepth(12);
        this.heroPreview = this.add.image(0, 0, HERO_ART[HYPERION.id].texture).setOrigin(0.5, 1).setDepth(13).setVisible(false);
        this.input.mouse.disableContextMenu();
        this.input.on('pointermove', pointer => { this.previewPoint = this.worldPoint(pointer); this.updatePointer(); });
        this.input.on('gameout', () => { this.previewPoint = null; this.updatePointer(); });
        this.input.on('pointerdown', pointer => {
            if (pointer.rightButtonDown()) { this.cancelPlacement(); return; }
            const { x, y } = this.worldPoint(pointer);
            this.previewPoint = { x, y };
            const spot = this.sim.path.spotAt(x, y);
            const occupant = spot && this.sim.towers.find(t => t.slotId === spot.id);
            if (this.placement === 'summon') {
                if (occupant) { this.ui.select(occupant.id); return; }
                const hero = this.sim.place(x, y);
                if (hero) { this.ui.select(hero.id); this.persist(); }
                else this.sim.notify(this.sim.economy.gold < HYPERION.cost ? 'Not enough gold to summon Hyperion.' : 'Choose one of the eight unoccupied sacred altars.');
            } else if (this.placement === 'move') {
                if (this.sim.move(this.ui.selectedId, x, y)) { this.cancelPlacement(); this.persist(); }
                else this.sim.notify('Choose an unoccupied sacred altar.');
            } else {
                const hero = occupant ?? this.sim.towers.find(t => Math.hypot(t.x - x, t.y - y) < HYPERION.radius + 8);
                if (hero) this.ui.select(hero.id);
                else if (spot) {
                    const summoned = this.sim.place(x, y);
                    if (summoned) { this.ui.select(summoned.id); this.persist(); }
                    else this.sim.notify('Not enough gold to summon Hyperion.');
                } else this.ui.select(null);
            }
            this.ui.render(); this.updatePointer();
        });
        this.keyHandler = event => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
            if (event.key === 'Escape') { this.ui.select(null); return; }
            if (['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName) || event.target.isContentEditable) return;
            if (event.code === 'Space' && event.target.tagName !== 'BUTTON') { event.preventDefault(); this.sim.paused = !this.sim.paused; this.ui.render(); }
            if (event.key === '1') this.ui.toggleSummon();
            if (event.key.toLowerCase() === 'u') this.ui.upgrade();
            if (event.key.toLowerCase() === 'f') this.ui.fullscreen();
        };
        window.addEventListener('keydown', this.keyHandler);
        this.saveHandler = () => this.persist();
        window.addEventListener('pagehide', this.saveHandler);
        this.time.addEvent({ delay: 5000, loop: true, callback: () => this.persist() });
        this.time.addEvent({ delay: 120, loop: true, callback: () => this.ui.render() });
        this.scale.on('resize', this.fitBattlefield, this);
        this.resizeObserver = new ResizeObserver(() => {
            const host = document.getElementById('game-container');
            if (host && (this.scale.width !== host.clientWidth || this.scale.height !== host.clientHeight)) this.scale.resize(host.clientWidth, host.clientHeight);
        });
        this.resizeObserver.observe(document.getElementById('game-container'));
        this.fitBattlefield();
        this.ui.notify(this.sim.message);
        this.events.once('shutdown', () => {
            this.persist(); window.removeEventListener('pagehide', this.saveHandler);
            window.removeEventListener('keydown', this.keyHandler); this.ui.destroy();
            this.scale.off('resize', this.fitBattlefield, this); this.resizeObserver.disconnect();
            this.heroSprites.clear();
            this.attackAnimations.clear();
        });
    }
    worldPoint(pointer) { return this.cameras.main.getWorldPoint(pointer.x, pointer.y); }
    fitBattlefield() {
        const { width, height } = this.scale;
        const top = width < 651 ? 110 : 76;
        const zoom = Math.max(0.1, Math.min((width - 58) / (MAP.width + 15), (height - top - 45) / (MAP.height + 12)));
        this.cameras.main.setZoom(zoom).centerOn(MAP.width / 2, MAP.height / 2 - (top - 30) / 2 / zoom);
        fitMeadowGround(this);
        this.previewPoint = null;
    }
    persist() {
        let success = false;
        try { success = saveGame(localStorage, this.sim); } catch { /* Browser storage is optional. */ }
        if (this.ui) this.ui.text('save-status', success ? 'LOCAL SAVE' : 'SAVE UNAVAILABLE');
    }
    cancelPlacement() { this.placement = null; this.updatePointer(); this.ui?.render(); }
    updatePointer() {
        if (!this.game?.canvas) return;
        const spot = this.previewPoint && this.sim.path.spotAt(this.previewPoint.x, this.previewPoint.y);
        this.game.canvas.style.cursor = spot ? 'pointer' : this.placement ? 'not-allowed' : 'default';
    }
    label(x, y, text, size = 11, color = '#c9d3be') {
        return this.add.text(x, y, text, { fontFamily: 'Bahnschrift, Segoe UI, sans-serif', fontSize: size, color, letterSpacing: 1.5, resolution: 2 }).setOrigin(0.5).setDepth(3);
    }
    drawMap() { drawBattlefield(this); }
    drawHeroMarker(g, hero, ghost = false, valid = true) {
        const { x, y } = hero, selected = this.ui.selectedId === hero.id;
        const gold = ghost && !valid ? 0xef8f87 : 0xeac86e;
        g.fillStyle(0x102016, ghost ? 0.25 : 0.4); g.fillEllipse(x, y + 11, 38, 12);
        g.fillStyle(0xdcb75d, ghost ? 0.03 : 0.06); g.fillCircle(x, y - 5, 29);
        g.lineStyle(selected || ghost ? 2 : 1, gold, selected || ghost ? 0.95 : 0.5); g.strokeEllipse(x, y + 13, 46, 23);
        const pulse = this.shotPulses.get(hero.id) ?? 0;
        if (pulse > 0 && !this.reducedMotion) {
            g.lineStyle(1.5, 0xffe4a0, pulse * 0.7); g.strokeCircle(x - 22, y - 32, 5 + (1 - pulse) * 12);
        }
        if (!ghost) { g.fillStyle(0x102435); g.fillCircle(x - 19, y + 11, 7); g.fillStyle(gold); g.fillCircle(x - 19, y + 11, 3 + Math.min(4, hero.level - 1) * 0.7); }
    }
    sizeHeroSprite(image, art, scaleX = 1, scaleY = scaleX) {
        const source = this.textures.get(art.texture).getSourceImage();
        image.setDisplaySize(art.height * source.width / source.height * scaleX, art.height * scaleY);
        return image;
    }
    syncHeroSprites() {
        const live = new Set();
        for (const hero of this.sim.towers) {
            live.add(hero.id);
            const art = HERO_ART[hero.definition.id];
            if (!art) continue;
            let sprite = this.heroSprites.get(hero.id);
            if (!sprite) {
                sprite = this.add.image(hero.x, hero.y + art.footOffset, art.texture).setOrigin(0.5, 1).setDepth(11);
                this.heroSprites.set(hero.id, sprite);
            }
            const attack = this.reducedMotion ? null : this.attackAnimations.get(hero.id);
            const { kick, flash } = attackPose(attack);
            const strength = attack?.burst ? 1.25 : 1;
            const dx = attack ? Math.cos(attack.angle) : 0;
            const dy = attack ? Math.sin(attack.angle) : 0;
            this.sizeHeroSprite(sprite, art, 1 + kick * 0.065 * strength, 1 - kick * 0.035 * strength)
                .setPosition(hero.x + dx * kick * 3, hero.y + art.footOffset + dy * kick * 1.5 - kick * 2)
                .setRotation(dx * kick * 0.075)
                .setTint(flash > 0 ? (attack.burst ? 0xffe6aa : 0xfff2d0) : 0xffffff);
        }
        for (const [id, sprite] of this.heroSprites) {
            if (!live.has(id)) { sprite.destroy(); this.heroSprites.delete(id); this.attackAnimations.delete(id); }
        }
    }
    drawUnits(time) {
        const g = this.units; g.clear(); const range = this.rangeGraphics; range.clear();
        this.heroPreview.setVisible(false);
        const selected = this.sim.towers.find(t => t.id === this.ui.selectedId);
        if (selected && !this.placement) {
            range.fillStyle(0xe5ca7b, 0.055); range.fillCircle(selected.x, selected.y, selected.stats().range);
            range.lineStyle(1.5, 0xe5ca7b, 0.4); range.strokeCircle(selected.x, selected.y, selected.stats().range);
        }
        if (selected && this.selectionPulse > 0 && !this.reducedMotion) {
            range.lineStyle(2, 0xffe1a1, this.selectionPulse * 0.8);
            range.strokeCircle(selected.x, selected.y, 28 + (1 - this.selectionPulse) * 20);
        }
        for (const hero of this.sim.towers) this.drawHeroMarker(g, hero);
        this.syncHeroSprites();
        if (this.reducedMotion) this.attackGraphics.clear();
        else drawHeroAttackEffects(this.attackGraphics, this.sim.towers, this.attackAnimations);
        for (const enemy of this.sim.enemies) {
            const { x, y, radius: r } = enemy; const color = enemy.hitFlash > 0 ? 0xffedc0 : ENEMIES[enemy.type].color;
            g.fillStyle(0x050d17, 0.5); g.fillEllipse(x, y + 10, 28, 12); g.fillStyle(color, 0.12); g.fillCircle(x, y, r + 7);
            if (enemy.type === 'fast') {
                g.fillStyle(color); g.fillTriangle(x, y - 13, x - 10, y + 7, x + 10, y + 7);
                g.fillStyle(0xc2f2dd); g.fillCircle(x, y - 3, 4);
                g.lineStyle(2, color, 0.5); g.lineBetween(x - 5, y + 8, x - 12, y + 14); g.lineBetween(x + 5, y + 8, x + 11, y + 14);
            } else {
                g.fillStyle(color); g.fillRoundedRect(x - 9, y - 10, 18, 21, 7); g.fillTriangle(x - 9, y + 3, x - 14, y + 12, x + 8, y + 10);
                g.fillStyle(0x312b43); g.fillEllipse(x, y - 3, 12, 10);
                g.fillStyle(0xf7cba7); g.fillCircle(x - 3, y - 4, 1.5); g.fillCircle(x + 3, y - 4, 1.5);
            }
            g.fillStyle(0x071320); g.fillRoundedRect(x - 15, y - 23, 30, 5, 2);
            g.fillStyle(enemy.type === 'fast' ? 0x93d8cc : 0xdcb0c3); g.fillRect(x - 14, y - 22, 28 * enemy.hp / enemy.maxHP, 3);
        }
        for (const p of this.sim.projectiles) {
            const angle = Math.atan2(p.target.y - p.y, p.target.x - p.x);
            g.lineStyle(p.burst ? 6 : 3, 0xeac15b, 0.3); g.lineBetween(p.x, p.y, p.x - Math.cos(angle) * 17, p.y - Math.sin(angle) * 17);
            g.fillStyle(0xffdb76, 0.13); g.fillCircle(p.x, p.y, p.burst ? 15 : 8);
            g.fillStyle(p.burst ? 0xffce58 : 0xf8df96); g.fillCircle(p.x, p.y, p.burst ? 7 : 3.5);
            g.fillStyle(0xfffae5); g.fillCircle(p.x, p.y, p.burst ? 3 : 1.6);
        }
        const hoveredSpot = this.previewPoint && this.sim.path.spotAt(this.previewPoint.x, this.previewPoint.y);
        const occupiedHover = hoveredSpot && this.sim.towers.some(t => t.slotId === hoveredSpot.id && (this.placement !== 'move' || t.id !== this.ui.selectedId));
        if (hoveredSpot && !occupiedHover && (this.placement || !selected)) {
            const hero = this.placement === 'move' ? selected : { ...hoveredSpot, id: -1, level: 1 };
            if (hero) {
                const { x, y } = hoveredSpot;
                const valid = this.sim.path.canPlace(x, y, HYPERION.radius, this.sim.towers, this.placement === 'move' ? hero.id : undefined) && (this.placement === 'move' || this.sim.economy.gold >= HYPERION.cost);
                const color = valid ? 0xe9cd83 : 0xf19586, radius = this.placement === 'move' ? hero.stats().range : HYPERION.range;
                range.fillStyle(color, 0.09); range.fillCircle(x, y, radius); range.lineStyle(2, color, 0.65); range.strokeCircle(x, y, radius);
                if (this.placement) {
                    this.drawHeroMarker(g, { ...hero, x, y }, true, valid);
                    const art = HERO_ART[HYPERION.id];
                    this.sizeHeroSprite(this.heroPreview, art)
                        .setPosition(x, y + art.footOffset).setAlpha(valid ? 0.68 : 0.5)
                        .setTint(valid ? 0xffffff : 0xffaaa0).setVisible(true);
                }
            }
        }
        drawMeadowLife(this, time);
        drawAltarHighlights(this, time);
    }

    ring(x, y, radius, color, duration = 450) {
        if (this.activeRings >= 10 || this.reducedMotion) return;
        this.activeRings++;
        const ring = this.add.circle(x, y, 5, color, 0.2).setStrokeStyle(2, color, 0.8).setDepth(20);
        this.tweens.add({ targets: ring, radius, alpha: 0, duration, onComplete: () => { ring.destroy(); this.activeRings--; } });
    }
    float(x, y, text, color = '#f3d88c') {
        if (this.activeLabels >= 24) return;
        this.activeLabels++;
        const label = this.add.text(x, y, text, { fontFamily: 'Segoe UI, Arial', fontSize: 12, fontStyle: 'bold', color, stroke: '#091322', strokeThickness: 3, resolution: 2 }).setOrigin(0.5).setDepth(25);
        this.tweens.add({ targets: label, y: y - (this.reducedMotion ? 0 : 25), alpha: 0, duration: 700, onComplete: () => { label.destroy(); this.activeLabels--; } });
    }
    handleEvents() {
        for (const e of this.sim.events.splice(0)) {
            if (e.type === 'notice') this.ui.notify(e.message);
            if (e.type === 'fire') {
                this.shotPulses.set(e.id, 1);
                if (!this.reducedMotion) {
                    const hero = this.sim.towers.find(t => t.id === e.id);
                    if (hero) this.attackAnimations.set(e.id, beginHeroAttack(hero, e));
                }
            }
            if (e.type === 'burst') {
                this.ring(e.x, e.y, e.radius, 0xffda6c, 520);
                this.ring(e.x, e.y, e.radius * 0.65, 0xfff2c1, 350);
            }
            if (e.type === 'kill') {
                if (e.reward) this.float(e.x, e.y - 23, `+${formatNumber(e.reward)}`, '#a5ffe1');
                for (let i = 0; !this.reducedMotion && i < 5 && this.activeSparks < 80; i++) {
                    this.activeSparks++;
                    const p = this.add.circle(e.x, e.y, 1.7, i % 2 ? 0x9bdfcd : 0xe9bd75).setDepth(18);
                    this.tweens.add({ targets: p, x: e.x + Math.cos(i * 1.3) * 23, y: e.y + Math.sin(i * 1.3) * 23, alpha: 0, duration: 380, onComplete: () => { p.destroy(); this.activeSparks--; } });
                }
            }
            if (e.type === 'placed' || e.type === 'upgrade') this.ring(e.x, e.y, 46, 0xf6d67b);
            if (e.type === 'hit') this.float(e.x, e.y - 5, formatNumber(e.amount), '#f6e7ba');
            if (e.type === 'escape') {
                if (!this.reducedMotion) this.cameras.main.shake(120, 0.0015);
                this.ring(MAP.sanctuary.x, MAP.sanctuary.y, 70, 0xe78d7c); this.float(MAP.sanctuary.x, MAP.sanctuary.y - 55, `-${e.damage} HP`, '#efac99');
            }
            if (e.type === 'wave') this.ui.announce(`WAVE ${String(e.wave).padStart(2, '0')}`);
            if (e.type === 'clear') this.ui.announce(`WAVE ${this.sim.wave} CLEARED`);
            if (e.type === 'defeat') this.ui.announce('FARM MODE');
            if (['clear', 'defeat', 'wave'].includes(e.type)) this.persist();
        }
    }
    update(time, delta) {
        if (!this.sim || !this.units) return;
        this.sim.update(delta / 1000); this.handleEvents();
        const dt = Math.min(0.1, delta / 1000);
        this.selectionPulse = Math.max(0, this.selectionPulse - dt * 2.8);
        for (const [id, pulse] of this.shotPulses) {
            if (pulse <= dt * 5) this.shotPulses.delete(id);
            else this.shotPulses.set(id, pulse - dt * 5);
        }
        for (const [id, attack] of this.attackAnimations) {
            attack.elapsed += dt;
            if (attack.elapsed >= attack.duration) this.attackAnimations.delete(id);
        }
        this.drawUnits(time);
    }
}
