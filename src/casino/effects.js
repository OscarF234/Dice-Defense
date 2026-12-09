import { CASINO_STYLE, DICE_LOOKS } from './config.js';
import { DICE_ART_STYLE } from './diceArtStyle.js';
import { GRID_RULES } from '../chessGrid.js';

// Visual timing and density are kept here, away from combat and wave balance.
export const CASINO_EFFECTS = Object.freeze({
    maxParticles: CASINO_STYLE.maxParticles,
    trailSpacing: 20, maxTrailSpawnsPerFrame: 8,
    deathShakeIntervalMs: 280, deathShakeDurationMs: 170, deathShakeIntensity: .0035,
    bossShakeDurationMs: 210, bossShakeIntensity: .007,
    upgradeShakeIntervalMs: 180, upgradeShakeDurationMs: 160, upgradeShakeIntensity: .006,
    deathPieces: 7, upgradePieces: 14, unlockPieces: 12
});

const palette = {
    death: [0xe24851, 0xffffff, 0xaaa6a8, 0x74252c],
    upgrade: [0xffd27a, 0xfff4d2, 0xf2ad57, 0x82d8cd],
    unlock: [0x82d8cd, 0xe4fff1, 0xffd27a, 0x5794ac],
    hit: [0xffffff, 0xe9e6e7, 0xd5424b]
};

export function createCasinoEffects(scene) {
    const trailLayer = scene.add.graphics().setDepth(10.5);
    const burstLayer = scene.add.graphics().setDepth(21);
    const particles = [], rings = [], lastProjectiles = new Map(), lastActivations = new Map();
    let elapsedMs = 0, nextShakeMs = 0, nextUpgradeShakeMs = 0;

    function addParticle(p, important = false) {
        if (scene.reducedMotion) return;
        if (particles.length >= CASINO_EFFECTS.maxParticles) {
            if (!important) return;
            const disposable = particles.findIndex(particle => particle.kind === 'trail' || particle.kind === 'hit');
            particles.splice(disposable < 0 ? 0 : disposable, 1);
        }
        particles.push(p);
    }
    function burst(x, y, kind, count, speed = 70) {
        if (scene.reducedMotion) return;
        const colors = palette[kind], rotation = elapsedMs * .006;
        for (let i = 0; i < count; i++) {
            const angle = rotation + i * Math.PI * 2 / count;
            const velocity = speed * (.72 + i % 4 * .13);
            const edge = kind === 'upgrade' ? CASINO_STYLE.dieSize * .58 : 0;
            addParticle({ kind, x: x + Math.cos(angle) * edge, y: y + Math.sin(angle) * edge,
                vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - 16,
                age: 0, life: kind === 'death' || kind === 'upgrade' ? .55 + i % 3 * .09 : .4 + i % 3 * .08,
                size: kind === 'hit' ? 3.5 : kind === 'trail' ? 3 : 5.5 + i % 3 * 1.5,
                color: colors[i % colors.length], diamond: i % 3 === 0, gravity: kind === 'death' ? 90 : 40 }, kind !== 'hit');
        }
    }
    function ring(x, y, color, from, to, life = .36) {
        if (!scene.reducedMotion && rings.length < 12) rings.push({ x, y, color, from, to, life, age: 0 });
    }
    function activate(id) {
        if (scene.reducedMotion || elapsedMs < (lastActivations.get(id) ?? 0)) return;
        const hero = scene.sim.towers.find(unit => unit.id === id);
        const look = DICE_LOOKS.find(die => die.heroId === hero?.definition.id);
        if (!hero || !look?.artEffect) return;
        lastActivations.set(id, elapsedMs + DICE_ART_STYLE.activationIntervalMs);
        const projectile = scene.sim.projectiles.find(shot => shot.alive && shot.sourceHeroId === id);
        const target = projectile?.target;
        const direction = target ? Math.atan2(target.y - hero.y, target.x - hero.x) : -Math.PI / 2;
        const style = look.artEffect, color = Number.parseInt(look.color.slice(1), 16);
        const count = style === 'dragon' ? 5 : style === 'smoke' ? 4 : 3;
        for (let i = 0; i < count; i++) {
            const angle = direction + (i - (count - 1) / 2) * .22;
            const speed = style === 'smoke' ? 22 : style === 'dragon' ? 54 : 34;
            addParticle({ kind: 'activation', shape: style,
                x: hero.x + Math.cos(angle) * 19, y: hero.y - 7 + Math.sin(angle) * 19,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - (style === 'smoke' ? 18 : 3),
                age: 0, life: style === 'smoke' ? .38 : .26,
                size: style === 'smoke' ? 3.8 : style === 'dragon' ? 3.2 : 2.5,
                color: style === 'smoke' ? (i ? 0xc8c4d2 : 0xffd079) : i % 2 ? 0xfff7dc : color,
                diamond: ['ice', 'arcane', 'sparkle'].includes(style), gravity: style === 'ember' ? -35 : 0 });
        }
    }
    function onEvent(event) {
        if (event.type === 'fire') { activate(event.id); return; }
        if (!Number.isFinite(event.x) || !Number.isFinite(event.y)) return;
        if (event.type === 'kill') {
            burst(event.x, event.y, 'death', CASINO_EFFECTS.deathPieces, 130);
            ring(event.x, event.y, 0xffffff, 5, 22, .23);
            if (event.boss) ring(event.x, event.y, 0xe24851, 8, 58, .55);
            if (!scene.reducedMotion && (event.boss || elapsedMs >= nextShakeMs)) {
                scene.cameras.main.shake(event.boss ? CASINO_EFFECTS.bossShakeDurationMs : CASINO_EFFECTS.deathShakeDurationMs,
                    event.boss ? CASINO_EFFECTS.bossShakeIntensity : CASINO_EFFECTS.deathShakeIntensity, true);
                nextShakeMs = elapsedMs + CASINO_EFFECTS.deathShakeIntervalMs;
            }
        } else if (event.type === 'hit') {
            if (event.critical) burst(event.x, event.y, 'hit', 2, 38);
        } else if (event.type === 'upgrade') {
            burst(event.x, event.y - 7, 'upgrade', CASINO_EFFECTS.upgradePieces, 140);
            ring(event.x, event.y - 7, 0xffd27a, 32, 78, .5);
            if (!scene.reducedMotion && elapsedMs >= nextUpgradeShakeMs) {
                scene.cameras.main.shake(CASINO_EFFECTS.upgradeShakeDurationMs, CASINO_EFFECTS.upgradeShakeIntensity, true);
                nextUpgradeShakeMs = elapsedMs + CASINO_EFFECTS.upgradeShakeIntervalMs;
            }
        } else if (event.type === 'weaponProc') {
            const hero = scene.sim.towers.find(h => h.id === event.sourceHeroId);
            const look = DICE_LOOKS.find(d => d.heroId === hero?.definition.id);
            const color = Number.parseInt((look?.color ?? '#ffd580').slice(1),16);
            ring(event.fromX, event.fromY - 7, color, CASINO_STYLE.dieSize * .35, CASINO_STYLE.dieSize * .62, .28);
            ring(event.x, event.y, color, 8, event.pattern === 'surge' ? 44 : 27, .3);
            for (let n=0;n<4;n++) {
                const angle = n * Math.PI / 2;
                addParticle({ kind:'weapon', x:event.x,y:event.y,vx:Math.cos(angle)*55,vy:Math.sin(angle)*55,
                    color,age:0,life:.3,size:3,diamond:event.pattern==='fragmentation',gravity:0 });
            }
        } else if (event.type === 'tileUnlocked') {
            // The glow starts at the four corners of the purchased tile.
            const edge = GRID_RULES.tileSize * .38;
            for (const [dx, dy] of [[-edge, -edge], [edge, -edge], [edge, edge], [-edge, edge]])
                burst(event.x + dx, event.y + dy, 'unlock', CASINO_EFFECTS.unlockPieces / 4, 45);
            ring(event.x, event.y, CASINO_STYLE.mint, 12, GRID_RULES.tileSize * .67, .48);
        } else if (event.type === 'placed') {
            burst(event.x, event.y, 'unlock', 7, 52);
        }
    }
    function trail() {
        const active = new Set(), heroes = new Map(scene.sim.towers.map(hero => [hero.id, hero]));
        let budget = CASINO_EFFECTS.maxTrailSpawnsPerFrame;
        for (const projectile of scene.sim.projectiles) {
            if (!projectile.alive || !projectile.target) continue;
            active.add(projectile.id);
            const before = lastProjectiles.get(projectile.id) ?? { x: projectile.x, y: projectile.y, distance: 0 };
            const dx = projectile.x - before.x, dy = projectile.y - before.y, length = Math.hypot(dx, dy);
            const look = DICE_LOOKS.find(die => die.heroId === heroes.get(projectile.sourceHeroId)?.definition.id);
            const color = Number.parseInt((look?.color ?? '#ff9755').slice(1), 16);
            let traveled = before.distance + length;
            if (!lastProjectiles.has(projectile.id)) traveled = CASINO_EFFECTS.trailSpacing;
            while (traveled >= CASINO_EFFECTS.trailSpacing && budget > 0) {
                const overshoot = traveled - CASINO_EFFECTS.trailSpacing;
                const fraction = length ? Math.max(0, Math.min(1, 1 - overshoot / length)) : 1;
                addParticle({ kind: 'trail', x: before.x + dx * fraction, y: before.y + dy * fraction,
                    vx: 0, vy: 0, age: 0, life: .19, size: projectile.burst ? 3.3 : 2.5,
                    color, gravity: 0 }, false);
                traveled -= CASINO_EFFECTS.trailSpacing; budget--;
            }
            lastProjectiles.set(projectile.id, { x: projectile.x, y: projectile.y,
                distance: Math.min(CASINO_EFFECTS.trailSpacing - 1, traveled) });
        }
        for (const id of lastProjectiles.keys()) if (!active.has(id)) lastProjectiles.delete(id);
    }
    function drawParticle(graphics, particle) {
        const progress = particle.age / particle.life, fade = (1 - progress) ** 1.5;
        const x = particle.x + particle.vx * particle.age;
        const y = particle.y + particle.vy * particle.age + .5 * particle.gravity * particle.age ** 2;
        const size = particle.size * (particle.kind === 'trail' ? 1 - progress * .5 : 1 - progress * .25);
        graphics.fillStyle(particle.color, fade * (particle.shape === 'smoke' ? .45 : particle.kind === 'trail' ? .78 : 1));
        if (particle.shape === 'electric') {
            graphics.lineStyle(1.5, particle.color, fade).lineBetween(x - size, y - size, x + size, y)
                .lineBetween(x + size, y, x - size, y + size);
        } else if (particle.shape === 'wind') {
            graphics.lineStyle(1.3, particle.color, fade * .7).lineBetween(x - size * 2, y, x + size, y - size);
        } else if (particle.shape === 'ember' || particle.shape === 'dragon') {
            graphics.fillTriangle(x - size, y + size, x, y - size * 1.6, x + size, y + size);
        } else if (particle.diamond) graphics.fillPoints([
            { x, y: y - size * 1.6 }, { x: x + size, y }, { x, y: y + size * 1.6 }, { x: x - size, y }
        ], true);
        else graphics.fillCircle(x, y, size);
    }
    function update(dt) {
        dt = Math.min(.1, Math.max(0, dt || 0)); elapsedMs += dt * 1000;
        if (!scene.reducedMotion) trail();
        else lastProjectiles.clear();
        const live = new Set(scene.sim.towers.map(hero => hero.id));
        for (const id of lastActivations.keys()) if (!live.has(id)) lastActivations.delete(id);
        trailLayer.clear(); burstLayer.clear();
        for (let i = particles.length - 1; i >= 0; i--) {
            const particle = particles[i]; particle.age += dt;
            if (particle.age >= particle.life) { particles.splice(i, 1); continue; }
            drawParticle(particle.kind === 'trail' ? trailLayer : burstLayer, particle);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
            const circle = rings[i]; circle.age += dt;
            if (circle.age >= circle.life) { rings.splice(i, 1); continue; }
            const progress = circle.age / circle.life;
            burstLayer.lineStyle(2.5 - progress, circle.color, .8 * (1 - progress))
                .strokeCircle(circle.x, circle.y, circle.from + (circle.to - circle.from) * progress);
        }
    }
    return { onEvent, update,
        get particleCount() { return particles.length; },
        destroy() { particles.length = 0; rings.length = 0; lastProjectiles.clear(); lastActivations.clear(); trailLayer.destroy(); burstLayer.destroy(); }
    };
}
