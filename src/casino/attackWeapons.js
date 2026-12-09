import { abilitiesSuppressed } from '../game/combat/diceDebuffs.js';
import { launchSecondary, secondaryHit } from './attackDelivery.js';
import { POKER_WEAPONS } from './equipment.js';

export const ATTACK_WEAPONS = {
    surge: { name: 'Surge', cost: 8, description: 'Every third impact creates a stationary field. Repeated ticks carry restrained elemental effects; fields never trigger skills or other weapons.',
        duration: 2.4, radius: 48, interval: .6, ratio: .14, durationPerLevel: .3, radiusPerLevel: 5, intervalPerLevel: .025 },
    wave: { name: 'Wave', cost: 8, description: 'Every third impact launches a wave forward along the enemy route. Each enemy is hit once, including around corners.',
        distance: 300, speed: 240, radius: 35, ratio: .45, penetration: 5, distancePerLevel: 65, radiusPerLevel: 4, penetrationPerLevel: 1 },
    fragmentation: { name: 'Fragmentation', cost: 8, description: 'Every third impact fires smaller projectiles at different nearby enemies. Fragments cannot split, crit again or trigger skills.',
        fragments: 2, radius: 110, ratio: .3, fragmentsPerLevel: .5, radiusPerLevel: 15, ratioPerLevel: .025 }
};
export const WEAPON_RULES = { procEvery: 3, cooldown: 1.25, upgradeBase: 6, upgradeGrowth: 1.8,
    maxLevel: 5, maxFields: 24, maxTicksPerStep: 3, targetsPerTick: 8 };
export const weaponUpgradeCost = level => Math.ceil(WEAPON_RULES.upgradeBase * WEAPON_RULES.upgradeGrowth ** Math.max(0, level - 1));
export function activeAttackPattern(hero, collection = {}) {
    const chosen = hero?.patternWeapon;
    if (ATTACK_WEAPONS[chosen] && collection[chosen]) return { id: chosen, level: collection[chosen], source: 'collection' };
    const poker = POKER_WEAPONS[hero?.equipment?.weapon ?? 0];
    return poker?.attackPattern ? { id: poker.attackPattern,
        level: Math.max(1, Math.min(WEAPON_RULES.maxLevel, hero.equipment.weaponTier ?? 1)), source: 'poker', name: poker.name } : null;
}
export function weaponStats(id, level = 1) {
    const d = ATTACK_WEAPONS[id]; if (!d) return null;
    const n = Math.max(0, Math.min(WEAPON_RULES.maxLevel, level) - 1);
    if (id === 'surge') return { ...d, duration: d.duration + n * d.durationPerLevel, radius: d.radius + n * d.radiusPerLevel,
        interval: d.interval - n * d.intervalPerLevel };
    if (id === 'wave') return { ...d, distance: d.distance + n * d.distancePerLevel, radius: d.radius + n * d.radiusPerLevel,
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
    sim.attackWeapons = restoreWeaponCollection(scene.restoredProgress?.attackWeapons);
    sim.attackFields = [];
    function prepare(hero) {
        if (!hero || prepared.has(hero)) return hero;
        prepared.add(hero);
        const id = hero.storedProgress?.patternWeapon ?? saved.get(hero.id);
        hero.patternWeapon = sim.attackWeapons[id] ? id : null;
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
    const changed = () => { scene.persist?.(); scene.ui?.render(); return true; };
    sim.prepareBuild = () => {
        sim.resetBattle(); sim.phase = 'ready'; sim.paused = true;
        sim.notify('Prepare your build. Start Wave resumes the attempt; credited kills stay credited.');
        return changed();
    };
    sim.unlockAttackWeapon = id => {
        const d = ATTACK_WEAPONS[id];
        if (!d || sim.attackWeapons[id] || !sim.economy.spendGoldChips(d.cost)) return false;
        sim.attackWeapons[id] = 1; return changed();
    };
    sim.upgradeAttackWeapon = id => {
        const level = sim.attackWeapons[id];
        if (!level || level >= WEAPON_RULES.maxLevel || !sim.economy.spendGoldChips(weaponUpgradeCost(level))) return false;
        sim.attackWeapons[id]++; return changed();
    };
    sim.equipAttackWeapon = (heroId, id) => {
        const hero = sim.towers.find(h => h.id === heroId);
        if (!hero || !['ready', 'intermission'].includes(sim.phase) || id != null && !sim.attackWeapons[id]) return false;
        hero.patternWeapon = id; hero.patternRuntime = { hits: 0, cooldown: 0 }; syncPattern(hero);
        sim.attackFields = sim.attackFields.filter(f => f.owner !== heroId); return changed();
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
        sim.emit('weaponProc', { pattern: id, sourceHeroId: source.id, x: point.x, y: point.y, fromX: source.x, fromY: source.y });
        if (id === 'fragmentation') {
            const targets = sim.enemies.filter(e => e.alive && e !== target && Math.hypot(e.x - point.x, e.y - point.y) <= stats.radius)
                .sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y));
            for (const enemy of targets.slice(0, stats.fragments)) launchSecondary(sim, source, point, enemy, stats.ratio, 'fragment');
        } else if (sim.attackFields.length < WEAPON_RULES.maxFields) {
            // Replace the owner's old field: rapid attackers cannot carpet the map.
            sim.attackFields = sim.attackFields.filter(f => f.owner !== source.id);
            sim.attackFields.push({ ...point, ...stats, id, owner: source.id, age: 0, tick: stats.interval ?? 0,
                start: point.progress, progress: point.progress, hit: new Set(), amount: source.stats().damage * stats.ratio });
            if (id === 'surge') sim.attackFields.at(-1).amount *= source.stats().attacksPerSecond * stats.interval;
        }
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
                if (field.id === 'surge') {
                    const active = Math.max(0, Math.min(dt, field.duration - (field.age - dt)));
                    field.tick -= active;
                    let budget = WEAPON_RULES.maxTicksPerStep;
                    while (active > 0 && field.tick <= 0 && budget-- > 0) {
                        field.tick += field.interval;
                        for (const enemy of sim.enemies.filter(e => e.alive && Math.hypot(e.x - field.x, e.y - field.y) <= field.radius).slice(0, WEAPON_RULES.targetsPerTick))
                            secondaryHit(sim, hero, enemy, field.amount, 'surge');
                    }
                    if (field.age >= field.duration) field.expired = true;
                } else {
                    const before = field.progress;
                    field.progress = Math.min(sim.path.length, field.start + field.distance, before + field.speed * dt);
                    Object.assign(field, sim.path.at(field.progress));
                    for (const enemy of sim.enemies.filter(e => e.alive && !field.hit.has(e.id) && e.progress >= before - field.radius && e.progress <= field.progress + field.radius)) {
                        if (field.hit.size >= field.penetration) break;
                        field.hit.add(enemy.id); secondaryHit(sim, hero, enemy, field.amount, 'wave');
                    }
                    if (field.progress >= Math.min(sim.path.length, field.start + field.distance) || field.hit.size >= field.penetration) field.expired = true;
                }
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
