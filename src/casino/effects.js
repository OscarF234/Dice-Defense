import { CASINO_STYLE, DICE_LOOKS } from './config.js';
import { DICE_ART_STYLE } from './diceArtStyle.js';
import { GRID_RULES } from '../chessGrid.js';
import { drawPlayingCard } from './cardArt.js';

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
    const trailLayer = scene.add.graphics().setDepth(27);
    // Keep combat FX above enemy sprites, status badges, and battlefield actors.
    const burstLayer = scene.add.graphics().setDepth(28);
    const particles = [], rings = [], blasts = [], chipRains = [], impactBursts = [], chainBolts = [], ricochetCards = [], lastProjectiles = new Map(), lastActivations = new Map();
    let elapsedMs = 0, nextShakeMs = 0, nextUpgradeShakeMs = 0, nextSpecialShakeMs = 0;

    function addParticle(p, important = false) {
        if (scene.reducedMotion && !p.essential) return;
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
    function explosion(x, y, radius = 72, color = 0xff6848) {
        // A broad flash and jagged shockwave make Blast readable even in a busy fight.
        if (blasts.length < 12)
            blasts.push({ x, y, radius: Math.max(86, radius), color, age: 0, life: .58 });
        ring(x, y, 0xfff6c9, 5, Math.max(58, radius * .62), .34);
        ring(x, y, color, 10, Math.max(110, radius * 1.2), .62);
        ring(x, y, 0xffffff, 3, Math.max(74, radius * .9), .48);
        const pieces = scene.reducedMotion ? 8 : 12;
        for (let i = 0; i < pieces; i++) {
            const a = i * Math.PI * 2 / pieces + elapsedMs * .001, speed = scene.reducedMotion ? 48 + i % 3 * 10 : 88 + i % 3 * 26;
            addParticle({ kind: 'weapon', shape: 'mini-die', x, y,
                vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - (scene.reducedMotion ? 22 : 52),
                age: 0, life: scene.reducedMotion ? 1 : .76 + i % 3 * .1, size: 12 + i % 3 * 2,
                color: [0xe64c51, 0xffbe54, 0xfff2d4, 0x8a5fe8][i % 4], rotation: a,
                spin: scene.reducedMotion ? 0 : (i % 2 ? 1 : -1) * 7, gravity: scene.reducedMotion ? 30 : 112, essential: true }, true);
        }
    }
    function impactBurst(x, y, kind, color, delay = 0) {
        if (impactBursts.length >= 90) impactBursts.splice(0, impactBursts.length - 89);
        impactBursts.push({ x, y, kind, color, age: -delay, life: kind === 'chip' ? .92 : .5, seed: impactBursts.length * 13.7 + elapsedMs });
    }
    function specialImpactShake() {
        if (elapsedMs < nextSpecialShakeMs) return;
        scene.cameras.main.shake(105, .004, true);
        nextSpecialShakeMs = elapsedMs + 220;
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
        } else if (event.type === 'enemyShocked') {
            const radius = event.boss ? 37 : 30;
            ring(event.x, event.y, 0x4fdcff, 6, radius, .42);
            ring(event.x, event.y, 0xf3ffff, 2, radius * .58, .27);
            if (!scene.reducedMotion) for (let i = 0; i < 5; i++) {
                const angle = elapsedMs * .003 + i * Math.PI * 2 / 5;
                const speed = 44 + i % 2 * 18;
                addParticle({ kind: 'weapon', shape: 'electric', x: event.x, y: event.y - 5,
                    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 8,
                    age: 0, life: .34 + i % 2 * .09, size: 5 + i % 2 * 2,
                    color: i % 2 ? 0x50dfff : 0xf2ffff, gravity: 0 }, true);
            }
        } else if (event.type === 'specialBlast') {
            explosion(event.x, event.y, event.radius ?? 72, event.color ?? 0xff6247);
        } else if (event.type === 'attackPulse' && event.pattern === 'aftershock') {
            ring(event.x, event.y, 0xffb555, 8, event.radius ?? 66, .32);
            if (!scene.reducedMotion) for (let i = 0; i < 4; i++) {
                const a = i * Math.PI / 2 + elapsedMs * .002, speed = 38 + i % 2 * 15;
                addParticle({ kind: 'weapon', shape: 'chip-fragment', x: event.x + Math.cos(a) * 18,
                    y: event.y + Math.sin(a) * 18, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 15,
                    age: 0, life: .45, size: 7, color: 0xf2a84c, rotation: a, spin: 4, gravity: 55 }, true);
            }
        } else if (event.type === 'shieldShattered') {
            ring(event.x, event.y, 0xb7f3ff, 8, 43, .34);
            if (!scene.reducedMotion) for (let i = 0; i < 12; i++) {
                const a = i * Math.PI / 6, speed = 55 + i % 4 * 17;
                addParticle({ kind: 'weapon', shape: 'glass', x: event.x, y: event.y,
                    vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 14, age: 0,
                    life: .5 + i % 3 * .08, size: 5 + i % 3 * 2,
                    color: i % 2 ? 0x72dfff : 0xe5ffff, rotation: a, spin: i % 2 ? 6 : -5, gravity: 90 }, true);
            }
        } else if (event.type === 'diceCleansed') {
            ring(event.x, event.y, 0xffffff, 9, 58, .72);
            ring(event.x, event.y, 0xeafaff, 2, 36, .92);
            if (!scene.reducedMotion) for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4;
                addParticle({ kind: 'skill', x: event.x + Math.cos(a) * 16, y: event.y + Math.sin(a) * 10,
                    vx: Math.cos(a) * 20, vy: -24 - i % 3 * 9, age: 0, life: .72,
                    size: 4 + i % 3, color: 0xf8ffff, diamond: true, gravity: -5 }, true);
            }
        } else if (event.type === 'dicePulse') {
            const color = event.color ?? 0xffd27a, radius = Math.max(24, Math.min(120, event.radius ?? 36));
            ring(event.x, event.y, color, 5, radius, .42);
            ring(event.x, event.y, 0xfff8e7, 2, radius * .72, .28);
            const points = 6;
            for (let i = 0; i < points; i++) {
                const angle = i * Math.PI * 2 / points + elapsedMs * .001;
                addParticle({ kind: 'skill', x: event.x + Math.cos(angle) * 8, y: event.y + Math.sin(angle) * 8,
                    vx: Math.cos(angle) * (36 + i % 3 * 10), vy: Math.sin(angle) * (36 + i % 3 * 10),
                    age: 0, life: .34 + i % 2 * .08, size: 3.5 + i % 2, color: i % 2 ? color : 0xfff5cf,
                    diamond: i % 2 === 0, gravity: 0 }, true);
            }
        } else if (event.type === 'diceChain') {
            if (event.points?.length > 1 && chainBolts.length < 14) chainBolts.push({
                points: event.points.map(point => ({ x: point.x, y: point.y })), color: event.color ?? 0x72dfff,
                electric: !!event.electric, age: 0,
                life: scene.reducedMotion ? .18 : event.electric ? 1.05 : .34,
                seed: elapsedMs + chainBolts.length * 43
            });
        } else if (event.type === 'upgrade') {
            const skilled = event.kind === 'skill', weapon = event.kind?.startsWith('weapon'), equipped = event.kind === 'equipment';
            const reset = event.kind === 'respec';
            const color = skilled ? 0x8feaff : weapon ? 0xb69aff : reset ? 0xff9da5 : equipped ? 0xc4a2ff : 0xffd27a;
            const large = skilled || event.kind === 'weaponUnlock' || reset;
            burst(event.x, event.y - 7, 'upgrade', large ? CASINO_EFFECTS.upgradePieces + 9 : CASINO_EFFECTS.upgradePieces, large ? 175 : 140);
            ring(event.x, event.y - 7, color, 24, large ? 112 : 86, large ? .66 : .5);
            if (large) {
                ring(event.x, event.y - 7, 0xfff8df, 8, 54, .42);
                for (let i = 0; i < 6; i++) {
                    const angle = i * Math.PI / 3 - Math.PI / 2;
                    addParticle({ kind: 'skill', x: event.x + Math.cos(angle) * 14, y: event.y - 7 + Math.sin(angle) * 14,
                        vx: Math.cos(angle) * 75, vy: Math.sin(angle) * 75, age: 0, life: .55, size: 6,
                        color: i % 2 ? color : 0xfff7d7, diamond: true, gravity: -18 }, true);
                }
            }
            if (!scene.reducedMotion && elapsedMs >= nextUpgradeShakeMs) {
                scene.cameras.main.shake(CASINO_EFFECTS.upgradeShakeDurationMs, CASINO_EFFECTS.upgradeShakeIntensity, true);
                nextUpgradeShakeMs = elapsedMs + CASINO_EFFECTS.upgradeShakeIntervalMs;
            }
        } else if (event.type === 'weaponProc') {
            // Echo shakes on its landing below, after the chips hit the path.
            if (['blast', 'aftershock'].includes(event.pattern)) specialImpactShake();
            const hero = scene.sim.towers.find(h => h.id === event.sourceHeroId);
            const look = DICE_LOOKS.find(d => d.heroId === hero?.definition.id);
            const color = Number.parseInt((look?.color ?? '#ffd580').slice(1),16);
            ring(event.fromX, event.fromY - 7, color, CASINO_STYLE.dieSize * .35, CASINO_STYLE.dieSize * .62, .28);
            const radius = event.pattern === 'surge' ? 60 : ['blast', 'aftershock'].includes(event.pattern) ? 94
                : event.pattern === 'wave' || event.pattern === 'piercing' ? 48 : 36;
            if (event.pattern === 'surge') {
                ring(event.x, event.y, 0xf3334a, 14, radius, .52);
                if (!scene.reducedMotion) for (let i = 0; i < 8; i++) {
                    const a = i * Math.PI / 4;
                    addParticle({ kind: 'weapon', shape: 'sparkle', x: event.x + Math.cos(a) * 10, y: event.y + Math.sin(a) * 10,
                        vx: Math.cos(a) * 24, vy: Math.sin(a) * 24, age: 0, life: .43, size: 5,
                        color: 0xffdf9f, diamond: true, gravity: 0 }, true);
                }
            } else if (event.pattern === 'blast') explosion(event.x, event.y, 94, color);
            else if (event.pattern === 'fragmentation') {
                ring(event.x, event.y, color, 5, 44, .28);
                if (!scene.reducedMotion) for (let i = 0; i < 9; i++) {
                    const a = i * Math.PI * 2 / 9 + elapsedMs * .001;
                    addParticle({ kind: 'weapon', shape: 'chip-fragment', x: event.x, y: event.y,
                        vx: Math.cos(a) * (58 + i % 3 * 18), vy: Math.sin(a) * (58 + i % 3 * 18) - 10,
                        age: 0, life: .52 + i % 3 * .06, size: 8 + i % 3 * 2,
                        color, rotation: a, spin: i % 2 ? 5 : -5, gravity: 48 }, true);
                }
            } else if (event.pattern === 'ricochet' && event.points?.length > 1) {
                const suits = ['hearts', 'diamonds', 'clubs', 'spades'];
                if (ricochetCards.length >= 12) ricochetCards.shift();
                ricochetCards.push({ points: event.points.map(p => ({ x: p.x, y: p.y })),
                    rank: 2 + Math.floor(Math.random() * 9), suit: suits[Math.floor(Math.random() * suits.length)],
                    age: 0, life: .58 });
            } else if (event.pattern === 'barrage') {
                const targets = (event.points ?? []).slice(1, scene.reducedMotion ? 4 : undefined);
                for (const [i, point] of targets.entries()) {
                    const travel = scene.reducedMotion ? .5 : .34;
                    addParticle({ kind: 'weapon', shape: 'mini-die', x: event.fromX, y: event.fromY - 5,
                        vx: (point.x - event.fromX) / travel, vy: (point.y - event.fromY) / travel,
                        age: 0, life: travel, size: 7 + i % 2 * 2, color: i % 2 ? color : 0xffefbf,
                        rotation: i, spin: scene.reducedMotion ? 0 : i % 2 ? 8 : -8, gravity: 0, essential: true }, true);
                    impactBurst(point.x, point.y, 'barrage', color, travel);
                }
            } else if (event.pattern === 'echo') {
                const chipColors = [0xf04c59, 0xf5cb55, 0x55bf83, 0x5389e8, 0xa468dd];
                // Dedicated foreground objects keep the rain visible even when
                // reduced-motion mode suppresses decorative particle bursts.
                while (chipRains.length > 2) chipRains.shift();
                const path = scene.sim.path, baseProgress = Number.isFinite(event.progress) ? event.progress : 0;
                const batch = { remaining: 18 };
                for (let i = 0; i < 18; i++) {
                    const lane = (i - 8.5) * 10 + (Math.random() - .5) * 8;
                    const target = path.at(Math.max(0, Math.min(path.length, baseProgress + lane)));
                    const flight = .42 + Math.random() * .16;
                    chipRains.push({ x: target.x + (Math.random() - .5) * 24, y: target.y - 200 - Math.random() * 75,
                        targetX: target.x, targetY: target.y, age: -(i % 6) * .045, flight,
                        size: 13 + Math.random() * 5,
                        color: chipColors[Math.floor(Math.random() * chipColors.length)],
                        rotation: Math.random() * Math.PI, spin: scene.reducedMotion ? 0 : (Math.random() - .5) * 7,
                        colorSeed: i, batch });
                }
            } else if (event.pattern === 'aftershock') {
                ring(event.x, event.y, 0xffb555, 12, 94, .44);
                for (let i = 0; i < 8; i++) {
                    const a = i * Math.PI / 4;
                    addParticle({ kind: 'weapon', shape: 'chip-fragment', x: event.x + Math.cos(a) * 18,
                        y: event.y + Math.sin(a) * 18, vx: Math.cos(a) * 54, vy: Math.sin(a) * 54 - 16,
                        age: 0, life: .5, size: 7, color: 0xf2a84c, rotation: a, spin: 5, gravity: 60 }, true);
                }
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
        } else if (particle.shape === 'mini-die') {
            const rot = (particle.rotation ?? 0) + (particle.spin ?? 0) * particle.age, c = Math.cos(rot), s = Math.sin(rot), r = size;
            const corners = [[-r,-r],[r,-r],[r,r],[-r,r]].map(([px,py]) => ({ x: x + px*c - py*s, y: y + px*s + py*c }));
            graphics.fillStyle(particle.color, fade).fillPoints(corners, true);
            graphics.lineStyle(1.4, 0xfff5df, fade).strokePoints(corners, true);
            graphics.fillStyle(0xfff8e8, fade);
            for (const [px,py] of [[-.42,-.42],[.42,-.42],[0,0],[-.42,.42],[.42,.42]])
                graphics.fillCircle(x + (px*r)*c - (py*r)*s, y + (px*r)*s + (py*r)*c, Math.max(1, r*.12));
        } else if (particle.shape === 'poker-chip') {
            const r = size, spin = (particle.rotation ?? 0) + (particle.spin ?? 0) * particle.age;
            graphics.fillStyle(particle.color, fade).fillCircle(x, y, r);
            graphics.lineStyle(Math.max(1, r*.22), 0xfff2d1, fade).strokeCircle(x, y, r*.78);
            graphics.lineStyle(1, 0x551d45, fade).strokeCircle(x, y, r*.48);
            for (let i = 0; i < 4; i++) { const a = spin + i*Math.PI/2; graphics.fillStyle(0xfff5dc, fade).fillCircle(x+Math.cos(a)*r*.66,y+Math.sin(a)*r*.66,Math.max(1,r*.12)); }
        } else if (particle.shape === 'chip-fragment') {
            const r = size, rot = (particle.rotation ?? 0) + (particle.spin ?? 0) * particle.age, c = Math.cos(rot), s = Math.sin(rot);
            const shape = [[-r,-r*.45],[-r*.25,-r*.25],[-r*.08,-r],[r,-r*.62],[r*.55,r*.85],[-r*.65,r]].map(([px,py]) => ({x:x+px*c-py*s,y:y+px*s+py*c}));
            graphics.fillStyle(particle.color, fade).fillPoints(shape, true);
            graphics.lineStyle(1.5, 0xffe8b3, fade).strokePoints(shape, true);
            graphics.lineStyle(1, 0x662940, fade).strokeCircle(x, y, r*.38);
        } else if (particle.shape === 'glass') {
            const r = size, rot = (particle.rotation ?? 0) + (particle.spin ?? 0) * particle.age, c = Math.cos(rot), s = Math.sin(rot);
            const pts = [[0,-r*1.6],[r*.7,r],[-r*.8,r]].map(([px,py])=>({x:x+px*c-py*s,y:y+px*s+py*c}));
            graphics.fillStyle(particle.color, fade*.8).fillPoints(pts, true);
            graphics.lineStyle(1.2, 0xffffff, fade).strokePoints(pts, true);
        } else if (particle.shape === 'ember' || particle.shape === 'dragon') {
            graphics.fillTriangle(x - size, y + size, x, y - size * 1.6, x + size, y + size);
        } else if (particle.diamond) graphics.fillPoints([
            { x, y: y - size * 1.6 }, { x: x + size, y }, { x, y: y + size * 1.6 }, { x: x - size, y }
        ], true);
        else graphics.fillCircle(x, y, size);
    }
    function drawChainBolt(graphics, bolt) {
        const progress = bolt.age / bolt.life, alpha = (1 - progress) ** .7;
        for (let link = 1; link < bolt.points.length; link++) {
            const a = bolt.points[link - 1], b = bolt.points[link], dx = b.x - a.x, dy = b.y - a.y;
            const length = Math.hypot(dx, dy), nx = length ? -dy / length : 0, ny = length ? dx / length : 0;
            const steps = Math.min(7, Math.max(3, Math.ceil(length / 32))), points = [];
            for (let i = 0; i <= steps; i++) {
                const t = i / steps, flicker = Math.sin(bolt.seed * .13 + link * 7.7 + i * 14.3 + Math.floor(elapsedMs / 24) * 2.4);
                const offset = i === 0 || i === steps ? 0 : flicker * Math.min(13, length * .13);
                points.push({ x: a.x + dx * t + nx * offset, y: a.y + dy * t + ny * offset });
            }
            const width = bolt.electric ? (scene.reducedMotion ? 7 : 15) : (scene.reducedMotion ? 3 : 5.5);
            for (let i = 1; i < points.length; i++) {
                const p = points[i - 1], q = points[i];
                graphics.lineStyle(width * (bolt.electric ? 4.2 : 3.5), bolt.color, (bolt.electric ? .2 : .18) * alpha).lineBetween(p.x, p.y, q.x, q.y);
                graphics.lineStyle(width * (bolt.electric ? 1.75 : 1), bolt.color, (bolt.electric ? .56 : .98) * alpha).lineBetween(p.x, p.y, q.x, q.y);
                graphics.lineStyle(width, bolt.color, .98 * alpha).lineBetween(p.x, p.y, q.x, q.y);
                graphics.lineStyle(Math.max(2.5, width * .38), 0xf2ffff, alpha).lineBetween(p.x, p.y, q.x, q.y);
                if (!scene.reducedMotion && i === Math.floor(steps * .58) && link % 2 === 1) {
                    const side = (link % 3 ? 1 : -1), branch = { x: p.x + nx * 17 * side, y: p.y + ny * 17 * side };
                    graphics.lineStyle(width * 1.8, bolt.color, .72 * alpha).lineBetween(p.x, p.y, branch.x, branch.y);
                    graphics.lineStyle(1.5, 0xf2ffff, alpha).lineBetween(p.x, p.y, branch.x, branch.y);
                }
            }
            for (const p of [a, b]) {
                graphics.fillStyle(bolt.color, .32 * alpha).fillCircle(p.x, p.y, 8);
                graphics.fillStyle(0xf6ffff, alpha).fillCircle(p.x, p.y, 3.5);
            }
        }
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
        for (let i = chainBolts.length - 1; i >= 0; i--) {
            const bolt = chainBolts[i]; bolt.age += dt;
            if (bolt.age >= bolt.life) { chainBolts.splice(i, 1); continue; }
            drawChainBolt(burstLayer, bolt);
        }
        for (let i = blasts.length - 1; i >= 0; i--) {
            const blast = blasts[i]; blast.age += dt;
            if (blast.age >= blast.life) { blasts.splice(i, 1); continue; }
            const progress = blast.age / blast.life, fade = 1 - progress;
            const radius = blast.radius * (.18 + progress * .9), rays = 12, points = [];
            for (let p = 0; p < rays * 2; p++) {
                const angle = p * Math.PI / rays + .12;
                const reach = radius * (p % 2 ? .72 : 1.12);
                points.push({ x: blast.x + Math.cos(angle) * reach, y: blast.y + Math.sin(angle) * reach });
            }
            burstLayer.fillStyle(0xffefb5, .32 * fade).fillCircle(blast.x, blast.y, radius * .58);
            burstLayer.fillStyle(blast.color, .24 * fade).fillPoints(points, true);
            burstLayer.lineStyle(4 * fade + 1, 0xfff9dc, .9 * fade).strokePoints(points, true);
            burstLayer.fillStyle(0xffffff, .72 * fade).fillCircle(blast.x, blast.y, radius * (.22 * fade));
        }
        for (let i = ricochetCards.length - 1; i >= 0; i--) {
            const card = ricochetCards[i], progress = card.age / card.life; card.age += dt;
            if (card.age >= card.life) { ricochetCards.splice(i, 1); continue; }
            const position = progress * Math.max(1, card.points.length - 1), segment = Math.min(card.points.length - 2, Math.floor(position));
            const fraction = position - segment, a = card.points[segment], b = card.points[segment + 1];
            drawPlayingCard(burstLayer, a.x + (b.x-a.x)*fraction, a.y + (b.y-a.y)*fraction,
                .92 + Math.sin(progress * Math.PI) * .18, String(card.rank), card.suit, false);
        }
        for (let i = chipRains.length - 1; i >= 0; i--) {
            const chip = chipRains[i]; chip.age += dt;
            if (chip.age < 0) continue;
            const flight = chip.age / chip.flight;
            if (flight >= 1) {
                if (!chip.impacted) {
                    chip.impacted = true;
                    impactBurst(chip.targetX, chip.targetY, 'chip', chip.color);
                    if (chip.batch && --chip.batch.remaining === 0) specialImpactShake();
                }
                if (flight >= 1.12) { chipRains.splice(i, 1); continue; }
            }
            const progress = Math.max(0, Math.min(1, flight)), eased = progress * progress;
            const x = chip.x + (chip.targetX - chip.x) * eased;
            const y = chip.y + (chip.targetY - chip.y) * eased;
            const size = chip.size * (flight < 1 ? 1 - progress * .12 : Math.max(.52, 1 - (flight - 1) * 4));
            const rotation = chip.rotation + chip.spin * chip.age;
            const fade = flight < 1 ? 1 : Math.max(0, 1 - (flight - 1) * 9);
            if (flight < 1) {
                burstLayer.lineStyle(size * 2.8, chip.color, .16 * (1 - progress * .35))
                    .lineBetween(x, y - size * 2.5, x, y - size * .5);
                burstLayer.lineStyle(3, 0xfff5d9, .75 * (1 - progress * .35))
                    .lineBetween(x, y - size * 2.1, x, y - size * .55);
            } else {
                burstLayer.fillStyle(0xfff8e5, .8 * fade).fillEllipse(chip.targetX, chip.targetY + 3, size * 2.4, size * .72);
            }
            // Broad rim, casino edge marks and face shine keep the chips legible
            // while they drop and on the exact frame they hit the route.
            burstLayer.fillStyle(0x24172c, .58 * fade).fillCircle(x + 2, y + 3, size + 2);
            burstLayer.fillStyle(0xfff0c8, fade).fillCircle(x, y, size + 1.7);
            burstLayer.fillStyle(chip.color, fade).fillCircle(x, y, size);
            burstLayer.lineStyle(Math.max(1.8, size * .18), 0xfff2cf, fade).strokeCircle(x, y, size * .76);
            burstLayer.lineStyle(1.5, 0x54243e, .9 * fade).strokeCircle(x, y, size * .49);
            for (let notch = 0; notch < 4; notch++) {
                const angle = rotation + notch * Math.PI / 2, nx = Math.cos(angle), ny = Math.sin(angle);
                burstLayer.lineStyle(Math.max(2, size * .16), 0xfff5dc, fade)
                    .lineBetween(x + nx * size * .82, y + ny * size * .82, x + nx * size * .98, y + ny * size * .98);
            }
            burstLayer.fillStyle(0xfff8e5, fade).fillCircle(x - size * .16, y - size * .19, Math.max(2, size * .16));
        }
        for (let i = impactBursts.length - 1; i >= 0; i--) {
            const impact = impactBursts[i]; impact.age += dt;
            if (impact.age < 0) continue;
            if (impact.age >= impact.life) { impactBursts.splice(i, 1); continue; }
            const progress = impact.age / impact.life, fade = (1 - progress) ** 1.35;
            const isChip = impact.kind === 'chip', maxRadius = isChip ? 40 : 27;
            const radius = 5 + progress * maxRadius;
            burstLayer.fillStyle(impact.color, (isChip ? .28 : .38) * fade).fillCircle(impact.x, impact.y, radius * .5);
            burstLayer.fillStyle(0xfff5d9, .78 * fade).fillCircle(impact.x, impact.y, radius * .19);
            burstLayer.lineStyle((isChip ? 7 : 5) * fade + 1.2, impact.color, .85 * fade).strokeEllipse(impact.x, impact.y, radius * 2.1, radius * .78);
            burstLayer.lineStyle(2.1 * fade + .5, 0xfff5d9, .95 * fade).strokeEllipse(impact.x, impact.y, radius * 1.45, radius * .52);
            for (let ray = 0; ray < 8; ray++) {
                const a = ray * Math.PI / 4 + impact.seed, inner = radius * .55, outer = radius * (isChip ? 1.08 : .88);
                burstLayer.lineStyle(isChip ? 4 * fade : 3 * fade, impact.color, .82 * fade)
                    .lineBetween(impact.x + Math.cos(a) * inner, impact.y + Math.sin(a) * inner * .55,
                        impact.x + Math.cos(a) * outer, impact.y + Math.sin(a) * outer * .55);
            }
            if (isChip) for (let crack = 0; crack < 7; crack++) {
                const a = crack * Math.PI * 2 / 7 + impact.seed, nx = -Math.sin(a), ny = Math.cos(a);
                const reach = 12 + progress * 29, kink = (crack % 2 ? 1 : -1) * 5;
                const mx = impact.x + Math.cos(a) * reach * .56 + nx * kink;
                const my = impact.y + Math.sin(a) * reach * .3 + ny * kink * .55;
                const ex = impact.x + Math.cos(a) * reach, ey = impact.y + Math.sin(a) * reach * .48;
                burstLayer.lineStyle(5 * fade, 0x211827, .9 * fade)
                    .lineBetween(impact.x, impact.y, mx, my).lineBetween(mx, my, ex, ey);
                burstLayer.lineStyle(1.25 * fade, 0xffdfa0, .85 * fade)
                    .lineBetween(impact.x, impact.y - 1, mx, my - 1).lineBetween(mx, my - 1, ex, ey - 1);
            }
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
        destroy() { particles.length = 0; rings.length = 0; blasts.length = 0; chipRains.length = 0; impactBursts.length = 0; chainBolts.length = 0; ricochetCards.length = 0; lastProjectiles.clear(); lastActivations.clear(); trailLayer.destroy(); burstLayer.destroy(); }
    };
}
