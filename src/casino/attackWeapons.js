import { abilitiesSuppressed } from '../game/combat/diceDebuffs.js';
import { launchSecondary, secondaryHit } from './attackDelivery.js';
import { GEAR_MAX_TIER, POKER_WEAPONS } from './equipment.js';

export const ATTACK_WEAPONS = {
    surge: { name: 'Surge', cost: 20, description: 'Every third impact creates a stationary field. Slower, more deliberate ticks carry the source die’s elemental effects; fields never trigger skills or other weapons.',
        duration: 2.4, radius: 48, interval: .82, ratio: .12, durationPerLevel: .3, radiusPerLevel: 5, intervalPerLevel: 0 },
    wave: { name: 'Wave', cost: 20, description: 'Every third impact launches a wave forward along the enemy route. Each enemy is hit once, including around corners.',
        distance: 300, speed: 240, radius: 35, ratio: .45, penetration: 5, distancePerLevel: 65, radiusPerLevel: 4, penetrationPerLevel: 1 },
    fragmentation: { name: 'Fragmentation', cost: 20, description: 'Every third impact fires smaller projectiles at different nearby enemies. Fragments carry the source die’s on-hit effects but cannot split, crit again or trigger skills.',
        fragments: 2, radius: 110, ratio: .3, fragmentsPerLevel: .5, radiusPerLevel: 15, ratioPerLevel: .025 },
    ricochet: { name: 'Ricochet', cost: 20, description: 'Every third hit leaps through nearby enemies, carrying the source die’s on-hit effects with each bounce.',
        jumps: 3, radius: 128, ratio: .52, falloff: .78, jumpsPerLevel: 1, radiusPerLevel: 14, ratioPerLevel: .025 },
    blast: { name: 'Blast', cost: 20, description: 'Every third hit detonates a bright expanding ring that damages nearby enemies and carries the source die’s on-hit effects.',
        radius: 74, ratio: .7, radiusPerLevel: 8, ratioPerLevel: .035 },
    barrage: { name: 'Barrage', cost: 20, description: 'Every third hit calls a fan of seeking shots onto nearby enemies; each shot carries the source die’s on-hit effects.',
        shots: 4, radius: 145, ratio: .34, shotsPerLevel: 1, radiusPerLevel: 12, ratioPerLevel: .025 },
    echo: { name: 'Echo', cost: 20, description: 'Every third hit repeats the strike a moment later, carrying the source die’s on-hit effects.',
        delay: .38, ratio: .72, ratioPerLevel: .05 },
    piercing: { name: 'Reverse Wave', cost: 20, description: 'Every third hit sends a slot-machine 7 down the route through a long line of enemies, carrying the source die’s on-hit effects.',
        distance: 390, speed: 310, radius: 22, ratio: .38, penetration: 9, distancePerLevel: 70, radiusPerLevel: 3, penetrationPerLevel: 1 },
    aftershock: { name: 'Aftershock', cost: 20, description: 'Every third hit triggers two expanding ground pulses around the target, carrying the source die’s on-hit effects.',
        duration: .62, radius: 66, interval: .23, ratio: .35, radiusPerLevel: 7, ratioPerLevel: .035 }
};
export const WEAPON_RULES = { procEvery: 3, cooldown: 1.25, upgradeBase: 6, upgradeGrowth: 1.8,
    maxLevel: GEAR_MAX_TIER, maxFields: 24, maxTicksPerStep: 3, targetsPerTick: 8 };
export const weaponUpgradeCost = level => Math.ceil(WEAPON_RULES.upgradeBase * WEAPON_RULES.upgradeGrowth ** Math.max(0, level - 1));
export function activeAttackPattern(hero, collection = {}) {
    const poker = POKER_WEAPONS[hero?.equipment?.weapon ?? 0];
    return poker?.attackPattern ? { id: poker.attackPattern,
        level: Math.max(1, Math.min(WEAPON_RULES.maxLevel, hero.equipment.weaponTier ?? 1)), source: 'poker', name: poker.name } : null;
}
export function weaponStats(id, level = 1) {
    const d = ATTACK_WEAPONS[id]; if (!d) return null;
    const n = Math.max(0, Math.min(WEAPON_RULES.maxLevel, level) - 1);
    if (id === 'surge' || id === 'aftershock') return { ...d, duration: d.duration + (d.durationPerLevel ?? 0) * n,
        radius: d.radius + n * d.radiusPerLevel, interval: d.interval - n * (d.intervalPerLevel ?? 0), ratio: d.ratio + n * (d.ratioPerLevel ?? 0) };
    if (id === 'blast') return { ...d, radius: d.radius + n * d.radiusPerLevel, ratio: d.ratio + n * d.ratioPerLevel };
    if (id === 'ricochet') return { ...d, jumps: d.jumps + n * d.jumpsPerLevel, radius: d.radius + n * d.radiusPerLevel,
        ratio: d.ratio + n * d.ratioPerLevel };
    if (id === 'barrage') return { ...d, shots: d.shots + n * d.shotsPerLevel, radius: d.radius + n * d.radiusPerLevel,
        ratio: d.ratio + n * d.ratioPerLevel };
    if (id === 'echo') return { ...d, ratio: d.ratio + n * d.ratioPerLevel };
    if (id === 'wave' || id === 'piercing') return { ...d, distance: d.distance + n * d.distancePerLevel, radius: d.radius + n * d.radiusPerLevel,
        penetration: d.penetration + n * d.penetrationPerLevel };
    return { ...d, fragments: d.fragments + Math.floor(n * d.fragmentsPerLevel), radius: d.radius + n * d.radiusPerLevel,
        ratio: d.ratio + n * d.ratioPerLevel };
}
export function restoreWeaponCollection(raw) {
    return Object.fromEntries(Object.keys(ATTACK_WEAPONS).filter(id => Number.isInteger(raw?.[id]) && raw[id] >= 1 && raw[id] <= WEAPON_RULES.maxLevel)
        .map(id => [id, raw[id]]));
}
export function installAttackWeapons(scene) {
    const sim = scene.sim, prepared = new WeakSet(), saved = new Map((scene.restoredProgress?.towers ?? []).map(h => [h.id, h.patternWeapon]));
    const damage = sim.damage.bind(sim);
    sim.damage = (enemy, amount, context) => {
        const shields = target => (target?.shield ?? 0) + [...(target?.statuses?.values() ?? [])]
            .reduce((sum, status) => sum + (status.remaining > 0 ? status.shield ?? 0 : 0), 0);
        const before = shields(enemy), result = damage(enemy, amount, context);
        if (result?.hit && before > 0 && shields(enemy) <= 0)
            sim.emit('shieldShattered', { x: enemy.x, y: enemy.y, enemyId: enemy.id });
        return result;
    };
    sim.attackWeapons = restoreWeaponCollection(scene.restoredProgress?.attackWeapons);
    sim.attackFields = [];
    function prepare(hero) {
        if (!hero || prepared.has(hero)) return hero;
        prepared.add(hero);
        // Legacy per-die pattern overrides are retired; poker gear owns the pattern.
        hero.patternWeapon = null;
        hero.patternRuntime = { hits: 0, cooldown: 0 }; syncPattern(hero); return hero;
    }
    function syncPattern(hero) {
        const pattern = activeAttackPattern(hero, sim.attackWeapons);
        const key = pattern ? `${pattern.source}:${pattern.id}:${pattern.level}:${hero.equipment?.weapon ?? 0}` : 'basic';
        const runtime = hero.patternRuntime;
        if (runtime.selection !== key) {
            runtime.hits = 0;
            if (runtime.selection && sim.phase === 'combat') runtime.cooldown = Math.max(runtime.cooldown, WEAPON_RULES.cooldown);
            runtime.selection = key;
            sim.attackFields = sim.attackFields.filter(field => field.owner !== hero.id);
        }
        return pattern;
    }
    sim.towers.forEach(prepare);
    sim.refreshAttackPattern = hero => { prepare(hero); return syncPattern(hero); };
    for (const method of ['place', 'deployHero']) if (sim[method]) {
        const previous = sim[method].bind(sim); sim[method] = (...args) => prepare(previous(...args));
    }
    const changed = (kind, hero = null) => {
        scene.persist?.(); scene.ui?.render();
        const anchor = hero ?? sim.towers.find(h => h.id === scene.ui?.selectedId) ?? sim.towers[0];
        sim.emit('upgrade', { x: anchor?.x ?? 640, y: anchor?.y ?? 320, sourceHeroId: anchor?.id, kind });
        return true;
    };
    sim.prepareBuild = () => {
        sim.resetBattle(); sim.phase = 'ready'; sim.paused = true;
        sim.notify('Prepare your build. Start Wave resumes the attempt; credited kills stay credited.');
        return changed();
    };
    sim.unlockAttackWeapon = id => {
        const d = ATTACK_WEAPONS[id];
        if (!d || sim.attackWeapons[id] || !sim.economy.spendGoldChips(d.cost)) return false;
        sim.attackWeapons[id] = 1; return changed('weaponUnlock');
    };
    sim.upgradeAttackWeapon = id => {
        const level = sim.attackWeapons[id];
        if (!level || level >= WEAPON_RULES.maxLevel || !sim.economy.spendGoldChips(weaponUpgradeCost(level))) return false;
        sim.attackWeapons[id]++; return changed('weaponUpgrade');
    };
    sim.equipAttackWeapon = (heroId, id) => {
        const hero = sim.towers.find(h => h.id === heroId);
        if (!hero || !['ready', 'intermission'].includes(sim.phase) || id != null && !sim.attackWeapons[id]) return false;
        hero.patternWeapon = id; hero.patternRuntime = { hits: 0, cooldown: 0 }; syncPattern(hero);
        sim.attackFields = sim.attackFields.filter(f => f.owner !== heroId); return changed('weaponEquip', hero);
    };
    const impact = sim.impact.bind(sim);
    sim.impact = projectile => {
        const source = sim.towers.find(h => h.id === projectile.sourceHeroId), target = projectile.target;
        const point = target ? { x: target.x, y: target.y, progress: target.progress } : null;
        const eligible = source && point && !projectile.secondaryAttack && !projectile.patternResolved && !abilitiesSuppressed(source);
        projectile.patternResolved = true;
        const result = impact(projectile);
        if (!eligible || !result?.hit || result.evaded) return result;
        prepare(source); const pattern = syncPattern(source); if (!pattern) return result;
        const runtime = source.patternRuntime; runtime.hits++;
        if (runtime.hits % WEAPON_RULES.procEvery || runtime.cooldown > 0) return result;
        runtime.cooldown = WEAPON_RULES.cooldown;
        const id = pattern.id, stats = weaponStats(id, pattern.level);
        const points = [{ x: target.x, y: target.y }];
        if (id === 'fragmentation') {
            const targets = sim.enemies.filter(e => e.alive && e !== target && Math.hypot(e.x - point.x, e.y - point.y) <= stats.radius)
                .sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
            for (const enemy of targets.slice(0, stats.fragments)) launchSecondary(sim, source, point, enemy, stats.ratio, 'fragment');
        } else if (id === 'ricochet') {
            const hit = new Set([target.id]); let current = target;
            for (let jump = 0; jump < stats.jumps; jump++) {
                const next = sim.enemies.filter(e => e.alive && !hit.has(e.id)
                    && Math.hypot(e.x - current.x, e.y - current.y) <= stats.radius)
                    .sort((a, b) => Math.hypot(a.x - current.x, a.y - current.y) - Math.hypot(b.x - current.x, b.y - current.y))[0];
                if (!next) break;
                hit.add(next.id); points.push({ x: next.x, y: next.y });
                secondaryHit(sim, source, next, source.stats().damage * stats.ratio * stats.falloff ** jump, 'ricochet');
                current = next;
            }
        } else if (id === 'blast') {
            for (const enemy of sim.enemies.filter(e => e.alive && e !== target && Math.hypot(e.x - point.x, e.y - point.y) <= stats.radius))
                secondaryHit(sim, source, enemy, source.stats().damage * stats.ratio, 'pattern-blast');
        } else if (id === 'barrage') {
            const targets = sim.enemies.filter(e => e.alive && e !== target && Math.hypot(e.x - point.x, e.y - point.y) <= stats.radius)
                .sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
            for (const enemy of targets.slice(0, stats.shots)) {
                points.push({ x: enemy.x, y: enemy.y }); launchSecondary(sim, source, point, enemy, stats.ratio, 'barrage');
            }
        } else if (['surge', 'wave', 'piercing', 'echo', 'aftershock'].includes(id)
                && sim.attackFields.length < WEAPON_RULES.maxFields) {
            // Replace the owner's old field: rapid attackers cannot carpet the map.
            sim.attackFields = sim.attackFields.filter(f => f.owner !== source.id);
            const suit = ['hearts', 'diamonds', 'clubs', 'spades'][Math.floor(Math.random() * 4)];
            const rank = ['J', 'Q', 'K'][Math.floor(Math.random() * 3)];
            sim.attackFields.push({ ...point, ...stats, id, owner: source.id, targetId: target.id, age: 0, tick: stats.interval ?? 0,
                start: point.progress, progress: point.progress, direction: id === 'wave' ? -1 : 1,
                rank: id === 'wave' ? rank : undefined, suit, slotDigit: id === 'piercing' ? 7 : undefined,
                hit: new Set(), amount: source.stats().damage * stats.ratio });
            if (id === 'surge') sim.attackFields.at(-1).amount *= source.stats().attacksPerSecond * stats.interval;
        }
        sim.emit('weaponProc', { pattern: id, sourceHeroId: source.id, x: point.x, y: point.y, progress: target.progress,
            fromX: source.x, fromY: source.y, points });
        return result;
    };
    const step = sim.step.bind(sim);
    sim.step = dt => {
        sim.towers.forEach(prepare);
        if (sim.phase === 'combat') {
            for (const hero of sim.towers) { syncPattern(hero); hero.patternRuntime.cooldown = Math.max(0, hero.patternRuntime.cooldown - dt); }
            for (const field of sim.attackFields) {
                const hero = sim.towers.find(h => h.id === field.owner);
                if (!hero || activeAttackPattern(hero, sim.attackWeapons)?.id !== field.id) { field.expired = true; continue; }
                field.age += dt;
                if (abilitiesSuppressed(hero)) {
                    if (field.age >= (field.duration ?? field.distance / field.speed)) field.expired = true;
                    continue;
                }
                if (field.id === 'echo') {
                    if (field.age >= field.delay) {
                        const target = sim.enemies.find(e => e.alive && e.id === field.targetId)
                            ?? sim.enemies.filter(e => e.alive && Math.hypot(e.x - field.x, e.y - field.y) <= 38)
                                .sort((a, b) => Math.hypot(a.x - field.x, a.y - field.y) - Math.hypot(b.x - field.x, b.y - field.y))[0];
                        if (target) secondaryHit(sim, hero, target, field.amount, 'pattern-echo');
                        field.expired = true;
                    }
                } else if (field.id === 'aftershock') {
                    field.tick -= dt; let budget = 2;
                    while (field.tick <= 0 && budget-- > 0) {
                        field.tick += field.interval;
                        sim.emit('attackPulse', { pattern: 'aftershock', x: field.x, y: field.y, radius: field.radius });
                        for (const enemy of sim.enemies.filter(e => e.alive && Math.hypot(e.x - field.x, e.y - field.y) <= field.radius))
                            secondaryHit(sim, hero, enemy, field.amount, 'aftershock');
                    }
                    if (field.age >= field.duration) field.expired = true;
                } else if (field.id === 'surge') {
                    const active = Math.max(0, Math.min(dt, field.duration - (field.age - dt)));
                    field.tick -= active;
                    let budget = WEAPON_RULES.maxTicksPerStep;
                    while (active > 0 && field.tick <= 0 && budget-- > 0) {
                        field.tick += field.interval;
                        for (const enemy of sim.enemies.filter(e => e.alive && Math.hypot(e.x - field.x, e.y - field.y) <= field.radius).slice(0, WEAPON_RULES.targetsPerTick))
                            secondaryHit(sim, hero, enemy, field.amount, 'surge');
                    }
                    if (field.age >= field.duration) field.expired = true;
                } else if (field.id === 'wave' || field.id === 'piercing') {
                    const before = field.progress;
                    const end = Math.max(0, Math.min(sim.path.length, field.start + field.direction * field.distance));
                    field.progress = field.direction < 0
                        ? Math.max(end, before - field.speed * dt)
                        : Math.min(end, before + field.speed * dt);
                    Object.assign(field, sim.path.at(field.progress));
                    const low = Math.min(before, field.progress) - field.radius, high = Math.max(before, field.progress) + field.radius;
                    for (const enemy of sim.enemies.filter(e => e.alive && !field.hit.has(e.id) && e.progress >= low && e.progress <= high)) {
                        if (field.hit.size >= field.penetration) break;
                        field.hit.add(enemy.id); secondaryHit(sim, hero, enemy, field.amount, field.id);
                    }
                    if (field.progress === end || field.hit.size >= field.penetration) field.expired = true;
                } else field.expired = true;
            }
            sim.attackFields = sim.attackFields.filter(f => !f.expired);
        }
        return step(dt);
    };
    for (const method of ['startWave', 'resetBattle', 'finishWave']) {
        const previous = sim[method].bind(sim); sim[method] = (...args) => {
            sim.attackFields.length = 0;
            for (const hero of sim.towers) hero.patternRuntime = { hits: 0, cooldown: 0 };
            return previous(...args);
        };
    }
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => {
        const save = snapshot(); save.attackWeapons = { ...sim.attackWeapons };
        for (const raw of save.towers) raw.patternWeapon = sim.towers.find(h => h.id === raw.id)?.patternWeapon ?? null;
        return save;
    };
}
