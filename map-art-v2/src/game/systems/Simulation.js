import { GAME, MAP, HYPERION, ENEMIES } from '../config.js';
import { Path } from '../core/Path.js';
import { Hero } from '../entities/Hero.js';
import { Enemy } from '../entities/Enemy.js';
import { Projectile } from '../entities/Projectile.js';
import { WaveManager } from './WaveManager.js';
import { Economy } from './Economy.js';
import { Progression } from './Progression.js';

export class Simulation {
    constructor(saved = null) {
        this.path = new Path(MAP);
        this.economy = new Economy(saved?.gold, saved?.credits);
        this.progression = new Progression(saved?.progression);
        this.towers = (saved?.towers ?? []).map(t => Object.assign(new Hero(t.id, t.x, t.y, HYPERION, t.level), { slotId: t.slotId }));
        this.nextId = Math.max(0, ...this.towers.map(t => t.id)) + 1;
        this.enemies = []; this.projectiles = []; this.events = [];
        this.baseHP = GAME.baseHP; this.wave = this.progression.nextWave;
        this.waves = new WaveManager(); this.waves.start(this.wave);
        this.phase = this.towers.length ? 'intermission' : 'ready';
        this.countdown = GAME.intermission; this.paused = false; this.speed = 1;
        this.kills = 0;
        this.message = saved?.migrated ? 'Welcome to Green Meadow. Your guardians have moved to sacred altars; all progress is preserved.' : saved ? 'Your guardians await. Progress restored.' : 'Green Meadow. Click a sacred altar to summon Hyperion.';
    }
    emit(type, data = {}) { this.events.push({ type, ...data }); }
    notify(message) { this.message = message; this.emit('notice', { message }); }
    place(x, y) {
        const spot = this.path.spotAt(x, y);
        if (MAP.summonSpots.length && !spot) return null;
        if (spot) ({ x, y } = spot);
        if (!this.path.canPlace(x, y, HYPERION.radius, this.towers)) return null;
        if (!this.economy.spend(HYPERION.cost)) return null;
        const hero = new Hero(this.nextId++, x, y, HYPERION);
        hero.slotId = spot?.id;
        this.towers.push(hero);
        this.emit('placed', { x, y });
        this.notify(`Hyperion summoned at ${spot?.name ?? 'the meadow'}.`);
        return hero;
    }
    move(id, x, y) {
        const hero = this.towers.find(t => t.id === id);
        const spot = this.path.spotAt(x, y);
        if (MAP.summonSpots.length && !spot) return false;
        if (spot) ({ x, y } = spot);
        if (!hero || !this.path.canPlace(x, y, HYPERION.radius, this.towers, id)) return false;
        Object.assign(hero, { x, y, slotId: spot?.id });
        this.notify('Guardian repositioned.'); return true;
    }
    upgrade(id) {
        const hero = this.towers.find(t => t.id === id);
        if (!hero || !this.economy.spend(hero.upgradeCost)) return false;
        hero.level++; this.emit('upgrade', { x: hero.x, y: hero.y });
        this.notify(`Hyperion ascends to level ${hero.level}.`); return true;
    }
    startWave() {
        this.enemies = []; this.projectiles = [];
        this.wave = this.progression.nextWave;
        this.progression.highestReached = Math.max(this.progression.highestReached, this.wave);
        this.waves.start(this.wave);
        this.phase = 'combat';
        this.emit('wave', { wave: this.wave });
    }
    switchMode(mode, wave) {
        if (mode === 'farm') this.progression.enterFarm(wave);
        else this.progression.mode = 'push';
        this.resetBattle();
        this.notify(mode === 'push' ? `Base restored. Pushing wave ${this.progression.nextPush}.` : `Farming wave ${this.progression.farmWave}. Rewards renew on a successful clear.`);
    }
    resetBattle() {
        this.enemies = []; this.projectiles = []; this.baseHP = GAME.baseHP;
        this.wave = this.progression.nextWave;
        this.waves.start(this.wave);
        this.phase = 'intermission'; this.countdown = GAME.intermission;
    }
    damage(enemy, amount) {
        if (!enemy.alive) return;
        enemy.hp = Math.max(0, enemy.hp - amount); enemy.hitFlash = 0.12;
        this.emit('hit', { x: enemy.x, y: enemy.y, amount });
        if (enemy.hp <= 0) {
            enemy.alive = false; this.kills++;
            const rewarded = this.economy.reward(this.wave, enemy.slot, enemy.reward);
            this.emit('kill', { x: enemy.x, y: enemy.y, reward: rewarded ? enemy.reward : 0 });
        }
    }
    impact(projectile) {
        const { target, stats, burst } = projectile;
        if (!target.alive) return;
        const { x, y } = target;
        this.damage(target, stats.damage * (burst ? stats.burstMultiplier : 1));
        if (burst) {
            for (const enemy of this.enemies) {
                if (enemy !== target && enemy.alive && Math.hypot(enemy.x - x, enemy.y - y) <= stats.splashRadius) this.damage(enemy, stats.damage * stats.burstMultiplier * stats.splashRatio);
            }
            this.emit('burst', { x, y, radius: stats.splashRadius });
        }
    }
    fail() {
        if (this.progression.mode === 'push') {
            this.progression.enterFarm();
            this.notify(`The base fell. Guardians and gold preserved. Farming wave ${this.progression.farmWave}.`);
        } else {
            this.progression.fallback();
            this.notify(this.progression.farmWave === 1 ? 'Recovery at wave 1. Upgrade or freely reposition guardians to secure the path.' : `Defense strained. Switching to safer farm wave ${this.progression.farmWave}.`);
        }
        this.resetBattle(); this.emit('defeat');
    }
    finishWave() {
        if (this.progression.mode === 'farm' && this.waves.escaped > 0) { this.fail(); return; }
        this.economy.complete(this.wave);
        this.progression.clear(this.wave);
        this.projectiles = [];
        if (this.progression.mode === 'farm' && GAME.farm.restoreEachWave) this.baseHP = GAME.baseHP;
        this.phase = 'intermission'; this.countdown = GAME.intermission;
        this.notify(this.progression.mode === 'farm' ? `Wave ${this.wave} secured. Farming again shortly.` : `Wave ${this.wave} cleared. The next host approaches.`);
        this.emit('clear');
    }
    update(dt) {
        if (this.paused || this.phase === 'ready') return;
        // Fixed maximum substeps prevent skipped attacks/escapes at 2x or slow frames.
        let remaining = Math.min(0.25, Math.max(0, dt)) * this.speed;
        while (remaining > 0) {
            const step = Math.min(GAME.maxStep, remaining);
            this.step(step); remaining -= step;
        }
    }
    step(dt) {
        if (this.phase === 'intermission') {
            this.countdown -= dt;
            if (this.countdown <= 0) this.startWave();
            return;
        }
        this.waves.update(dt, (slot, type, scaling) => this.enemies.push(new Enemy(this.nextId++, slot, type, ENEMIES[type], scaling, this.path)));
        for (const enemy of this.enemies) {
            if (!enemy.alive) continue;
            enemy.update(dt, this.path);
            if (enemy.progress >= this.path.length) {
                enemy.alive = false; this.waves.escaped++;
                this.baseHP = Math.max(0, this.baseHP - enemy.baseDamage);
                this.emit('escape', { damage: enemy.baseDamage });
                if (this.baseHP === 0) { this.fail(); return; }
            }
        }
        for (const hero of this.towers) hero.update(dt, this.enemies, (hero, target, stats, burst) => {
            this.projectiles.push(new Projectile(this.nextId++, hero, target, stats, burst));
            this.emit('fire', { id: hero.id, burst, targetX: target.x, targetY: target.y });
        });
        for (const projectile of this.projectiles) if (projectile.alive) projectile.update(dt, p => this.impact(p));
        this.projectiles = this.projectiles.filter(p => p.alive);
        this.enemies = this.enemies.filter(e => e.alive);
        if (this.waves.complete(this.enemies.length)) this.finishWave();
    }
    snapshot() {
        return { version: GAME.saveVersion, mapId: MAP.id, gold: this.economy.gold, credits: this.economy.credits,
            progression: { ...this.progression }, towers: this.towers.map(({ id, x, y, level, slotId }) => ({ id, x, y, level, slotId })) };
    }
}
