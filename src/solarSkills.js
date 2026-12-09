import { HYPERION } from './game/config.js';
import { Projectile } from './game/entities/Projectile.js';
import { loadSave } from './game/systems/Save.js';
import { selectTarget } from './game/combat/targeting.js';
import { BLACK_CHIP_RULES } from './casino/blackChips.js';
import { abilitiesSuppressed, auraSuppressed, buffMultiplier } from './game/combat/diceDebuffs.js';
import { buffsDie } from './casino/supportTargets.js';

// Combat values and legacy chip refund amounts for Fire Die's tree live here.
// New casino purchases use the black-chip gates in casino/blackChips.js.
export const SOLAR_SKILLS = Object.freeze({
    sunscorch: { name: 'Sunscorch', branch: null, requires: [], cost: 45, icon: 'flame', description: 'Every fifth Solar Shot burns its target. Reapplying refreshes the burn.' },
    awakening: { name: 'Solar Awakening', branch: null, requires: ['sunscorch'], cost: 80, icon: 'sunrise', description: 'Sunscorch burns longer and brighter. Choose one evolution.' },
    blazingShots: { name: 'Blazing Shots', branch: 'sunfire', requires: ['awakening'], cost: 110, icon: 'bolt', description: 'Every Solar Shot applies Sunscorch.' },
    solarFlare: { name: 'Solar Flare', branch: 'sunfire', requires: ['blazingShots'], cost: 165, icon: 'flare', description: 'Attacking a burning enemy bursts nearby foes, with an internal cooldown.' },
    supernova: { name: 'Supernova', branch: 'sunfire', requires: ['solarFlare'], cost: 265, icon: 'nova', description: 'Periodically consumes burns in range for a powerful golden detonation.' },
    firstLight: { name: 'First Light', branch: 'dawn', requires: ['awakening'], cost: 110, icon: 'ray', description: 'Sunscorched enemies become Illuminated and take more damage from allies.' },
    radiantBlessing: { name: 'Radiant Blessing', branch: 'dawn', requires: ['firstLight'], cost: 165, icon: 'blessing', description: 'Your chosen die attacks faster against Illuminated enemies, anywhere on the board.' },
    eternalDawn: { name: 'Eternal Dawn', branch: 'dawn', requires: ['radiantBlessing'], cost: 265, icon: 'halo', description: 'Extends your chosen die\'s range at any distance and Illuminates enemies near Fire.' },
    solarChariot: { name: 'Solar Chariot', branch: 'chariot', requires: ['awakening'], cost: 110, icon: 'chariot', description: 'A small solar chariot periodically runs along the path, striking enemies.' },
    burningTrail: { name: 'Burning Trail', branch: 'chariot', requires: ['solarChariot'], cost: 165, icon: 'trail', description: 'The chariot leaves a short-lived damaging trail.' },
    celestialCircuit: { name: 'Celestial Circuit', branch: 'chariot', requires: ['burningTrail'], cost: 265, icon: 'circuit', description: 'The chariot travels farther; Hyperion fires extra shots at enemies near it.' }
});

export const SOLAR_BRANCHES = Object.freeze({
    sunfire: { name: 'Sunfire', nodes: ['blazingShots', 'solarFlare', 'supernova'] },
    dawn: { name: 'Dawn', nodes: ['firstLight', 'radiantBlessing', 'eternalDawn'] },
    chariot: { name: 'Solar Chariot', nodes: ['solarChariot', 'burningTrail', 'celestialCircuit'] }
});
export function solarSkillGate(id) {
    const tier = id === 'sunscorch' ? 0 : id === 'awakening' ? 1
        : Object.values(SOLAR_BRANCHES).flatMap(branch => branch.nodes).indexOf(id) % 3 + 2;
    return { blackCost: BLACK_CHIP_RULES.fireCosts[tier], level: BLACK_CHIP_RULES.fireLevels[tier] };
}

export const SOLAR_EFFECTS = Object.freeze({
    burn: { duration: 3.5, dps: 5, tick: 0.5, awakenedDuration: 5, awakenedDps: 8 },
    flare: { cooldown: 2.2, radius: 54, damageMultiplier: 0.8 },
    supernova: { interval: 12, damageMultiplier: 2.7, remainingBurnMultiplier: 0.65 },
    dawn: { alliedDamageBonus: 0.18, blessingRadius: 160, attackSpeedMultiplier: 1.22, auraRadius: 155, rangeMultiplier: 1.18, illuminationGrace: 0.18 },
    chariot: { interval: 11, speed: 220, coverage: 290, circuitCoverage: 470, hitRadius: 21, hitDamageMultiplier: 1.2,
        trailSpacing: 23, trailDuration: 2.8, trailRadius: 22, trailDps: 9, trailTick: 0.5,
        circuitRadius: 88, circuitShotInterval: 0.85 }
});

const isHyperion = hero => hero?.definition?.id === HYPERION.id;
const owns = (hero, id) => hero?.solarSkills?.purchased.includes(id) ?? false;

function normalizedSkills(raw) {
    const requested = Array.isArray(raw?.purchased) ? raw.purchased : [];
    const purchased = [];
    let branch = null;
    for (const id of requested) {
        if (typeof id !== 'string' || !Object.hasOwn(SOLAR_SKILLS, id)) continue;
        const node = SOLAR_SKILLS[id];
        if (!node || purchased.includes(id) || !node.requires.every(prerequisite => purchased.includes(prerequisite))) continue;
        if (node.branch && branch && branch !== node.branch) continue;
        if (node.branch) branch = node.branch;
        purchased.push(id);
    }
    return { purchased, branch };
}

function newRuntime() {
    return { flareCooldown: 0, supernovaCooldown: SOLAR_EFFECTS.supernova.interval,
        chariotCooldown: SOLAR_EFFECTS.chariot.interval, chariot: null, trails: [], trailTicks: new Map(), circuitCooldown: 0 };
}

function nearestPathProgress(path, x, y) {
    let nearest = 0, best = Infinity;
    for (const segment of path.segments) {
        const { a, b, length, start } = segment;
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / length ** 2));
        const distance = Math.hypot(x - a.x - (b.x - a.x) * t, y - a.y - (b.y - a.y) * t);
        if (distance < best) { best = distance; nearest = start + length * t; }
    }
    return nearest;
}

export function installSolarSkills(scene) {
    const sim = scene.sim;
    let saved = scene.restoredProgress ?? null;
    if (!saved) try { saved = loadSave(localStorage); } catch { /* Local saves are optional. */ }
    const savedById = new Map((saved?.towers ?? []).map(tower => [tower.id, tower.skills]));
    const known = new Set();
    let damageSource = null;

    function prepareHero(hero, raw = null) {
        if (known.has(hero.id)) return;
        raw ??= hero.storedProgress?.skills;
        if (isHyperion(hero)) {
            hero.solarSkills = normalizedSkills(raw);
            hero.solarBlackPaid = Array.isArray(raw?.blackPaid)
                ? [...new Set(raw.blackPaid)].filter(id => hero.solarSkills.purchased.includes(id)) : [];
            // A missing record identifies saves from before black-only pricing.
            hero.solarGoldPaid = Array.isArray(raw?.goldPaid)
                ? [...new Set(raw.goldPaid)].filter(id => hero.solarSkills.purchased.includes(id))
                : [...hero.solarSkills.purchased];
            hero.solarRuntime = newRuntime();
        }
        known.add(hero.id);
        const originalUpdate = hero.update.bind(hero);
        hero.update = (dt, enemies, fire) => {
            const previousStats = hero.stats;
            const hadOwnStats = Object.hasOwn(hero, 'stats');
            hero.stats = (level) => effectiveStats(hero, previousStats.call(hero, level));
            try {
                originalUpdate(dt, enemies, (source, target, stats, burst) => {
                    fire(source, target, stats, burst);
                    const projectile = sim.projectiles.at(-1);
                    if (projectile) projectile.sourceHeroId = source.id;
                });
            } finally {
                if (hadOwnStats) hero.stats = previousStats;
                else delete hero.stats;
            }
        };
    }

    function sourceHero(id) { return sim.towers.find(hero => hero.id === id); }
    function illuminated(enemy) { return enemy.solarIllumination && [...enemy.solarIllumination.values()].some(remaining => remaining > 0); }
    function effectiveStats(hero, stats) {
        let rangeMultiplier = 1, attackSpeedMultiplier = 1;
        for (const ally of sim.towers) {
            if (ally.id === hero.id || !isHyperion(ally) || auraSuppressed(ally)) continue;
            if (!buffsDie(ally, hero)) continue;
            if (owns(ally, 'eternalDawn')) rangeMultiplier = Math.max(rangeMultiplier, SOLAR_EFFECTS.dawn.rangeMultiplier);
            if (owns(ally, 'radiantBlessing')) {
                const target = selectTarget(hero, sim.enemies, stats.range * rangeMultiplier);
                if (target && illuminated(target)) attackSpeedMultiplier = Math.max(attackSpeedMultiplier, SOLAR_EFFECTS.dawn.attackSpeedMultiplier);
            }
        }
        return { ...stats, range: stats.range * buffMultiplier(hero, rangeMultiplier), attacksPerSecond: stats.attacksPerSecond * buffMultiplier(hero, attackSpeedMultiplier) };
    }

    function withDamageSource(source, kind, work) {
        const previous = damageSource;
        const previousContext = sim.damageContext;
        damageSource = { id: source, kind };
        sim.damageContext = { sourceHeroId: source, kind, groundEffect: kind === 'trail', damageType: kind === 'burn' || kind === 'trail' ? 'fire' : 'magical' };
        try { return work(); } finally { damageSource = previous; sim.damageContext = previousContext; }
    }

    const originalDamage = sim.damage.bind(sim);
    sim.damage = (enemy, amount, context) => {
        const activeSource = damageSource ?? { id: context?.sourceHeroId, kind: context?.kind };
        if (enemy.alive && activeSource?.id != null && activeSource.kind !== 'burn' && activeSource.kind !== 'trail' && enemy.solarIllumination) {
            for (const [sourceId, remaining] of enemy.solarIllumination) {
                if (remaining > 0 && sourceId !== activeSource.id && owns(sourceHero(sourceId), 'firstLight') && !auraSuppressed(sourceHero(sourceId))) {
                    amount *= buffMultiplier(sourceHero(activeSource.id), 1 + SOLAR_EFFECTS.dawn.alliedDamageBonus);
                    break;
                }
            }
        }
        return originalDamage(enemy, amount, context);
    };

    function applyBurn(enemy, hero) {
        if (!enemy.alive) return;
        const config = SOLAR_EFFECTS.burn;
        const duration = owns(hero, 'awakening') ? config.awakenedDuration : config.duration;
        enemy.solarBurns ??= new Map();
        const burn = enemy.solarBurns.get(hero.id) ?? { remaining: 0, tickElapsed: 0 };
        burn.remaining = duration;
        enemy.solarBurns.set(hero.id, burn);
        if (owns(hero, 'firstLight')) {
            enemy.solarIllumination ??= new Map();
            enemy.solarIllumination.set(hero.id, duration);
        }
    }
    // Secondary delivery patterns refresh the same Sunscorch instance without
    // re-entering projectile impacts, flares or other ability triggers.
    sim.applySolarBurn = (hero, enemy) => {
        if (isHyperion(hero) && owns(hero, 'sunscorch') && !abilitiesSuppressed(hero)) applyBurn(enemy, hero);
    };

    const originalImpact = sim.impact.bind(sim);
    sim.impact = projectile => {
        const hero = sourceHero(projectile.sourceHeroId);
        const target = projectile.target;
        const wasBurning = hero && target.solarBurns?.has(hero.id);
        const impact = withDamageSource(hero?.id, projectile.circuit ? 'circuit' : 'projectile', () => originalImpact(projectile));
        if (impact?.evaded) return impact;
        if (!hero || !isHyperion(hero) || abilitiesSuppressed(hero)) return impact;
        if (target.alive && owns(hero, 'sunscorch') && (projectile.burst || owns(hero, 'blazingShots'))) applyBurn(target, hero);
        if (wasBurning && owns(hero, 'solarFlare') && hero.solarRuntime.flareCooldown <= 0) {
            hero.solarRuntime.flareCooldown = SOLAR_EFFECTS.flare.cooldown;
            const radius = SOLAR_EFFECTS.flare.radius;
            withDamageSource(hero.id, 'flare', () => {
                for (const enemy of sim.enemies) if (enemy.alive && enemy !== target && Math.hypot(enemy.x - target.x, enemy.y - target.y) <= radius) {
                    sim.damage(enemy, hero.stats().damage * SOLAR_EFFECTS.flare.damageMultiplier);
                }
            });
            sim.emit('solarFlare', { x: target.x, y: target.y, radius });
        }
        return impact;
    };

    function tickStatuses(dt) {
        for (const enemy of sim.enemies) {
            if (!enemy.alive) continue;
            if (enemy.solarIllumination) {
                for (const [id, remaining] of enemy.solarIllumination) {
                    if (!sourceHero(id) || remaining <= dt) enemy.solarIllumination.delete(id);
                    else enemy.solarIllumination.set(id, remaining - dt);
                }
            }
            if (!enemy.solarBurns) continue;
            for (const [id, burn] of enemy.solarBurns) {
                const hero = sourceHero(id);
                if (!hero || !owns(hero, 'sunscorch')) { enemy.solarBurns.delete(id); continue; }
                const active = Math.min(dt, burn.remaining);
                burn.remaining -= dt;
                burn.tickElapsed += active;
                const dps = owns(hero, 'awakening') ? SOLAR_EFFECTS.burn.awakenedDps : SOLAR_EFFECTS.burn.dps;
                if (burn.tickElapsed >= SOLAR_EFFECTS.burn.tick || burn.remaining <= 0) {
                    withDamageSource(id, 'burn', () => sim.damage(enemy, dps * burn.tickElapsed));
                    burn.tickElapsed = 0;
                }
                if (burn.remaining <= 0 || !enemy.alive) enemy.solarBurns.delete(id);
            }
        }
    }

    function illuminateAura(hero) {
        if (!owns(hero, 'eternalDawn')) return;
        for (const enemy of sim.enemies) if (enemy.alive && Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= SOLAR_EFFECTS.dawn.auraRadius) {
            enemy.solarIllumination ??= new Map();
            enemy.solarIllumination.set(hero.id, SOLAR_EFFECTS.dawn.illuminationGrace);
        }
    }

    function tickSupernova(hero, dt) {
        if (!owns(hero, 'supernova')) return;
        const runtime = hero.solarRuntime;
        runtime.supernovaCooldown -= dt;
        if (runtime.supernovaCooldown > 0) return;
        runtime.supernovaCooldown = SOLAR_EFFECTS.supernova.interval;
        const targets = sim.enemies.filter(enemy => enemy.alive && enemy.solarBurns?.has(hero.id)
            && Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= hero.stats().range);
        if (!targets.length) return;
        withDamageSource(hero.id, 'supernova', () => {
            for (const enemy of targets) {
                const burn = enemy.solarBurns.get(hero.id);
                enemy.solarBurns.delete(hero.id);
                enemy.solarIllumination?.delete(hero.id);
                const dps = SOLAR_EFFECTS.burn.awakenedDps;
                sim.damage(enemy, hero.stats().damage * SOLAR_EFFECTS.supernova.damageMultiplier
                    + burn.remaining * dps * SOLAR_EFFECTS.supernova.remainingBurnMultiplier);
            }
        });
        sim.emit('supernova', { x: hero.x, y: hero.y, radius: hero.stats().range, targets: targets.map(enemy => ({ x: enemy.x, y: enemy.y })) });
    }

    function tickChariot(hero, dt) {
        if (!owns(hero, 'solarChariot')) return;
        const runtime = hero.solarRuntime, config = SOLAR_EFFECTS.chariot;
        runtime.chariotCooldown -= dt;
        if (!runtime.chariot && runtime.chariotCooldown <= 0) {
            const center = nearestPathProgress(sim.path, hero.x, hero.y);
            const coverage = owns(hero, 'celestialCircuit') ? config.circuitCoverage : config.coverage;
            const start = Math.max(0, Math.min(Math.max(0, sim.path.length - coverage), center - coverage / 3));
            runtime.chariot = { progress: start, end: Math.min(sim.path.length, start + coverage), hit: new Set(), nextTrail: start };
            runtime.chariotCooldown = config.interval;
            sim.emit('chariotStart', { x: sim.path.at(start).x, y: sim.path.at(start).y });
        }
        const chariot = runtime.chariot;
        if (chariot) {
            const previous = chariot.progress;
            chariot.progress = Math.min(chariot.end, previous + config.speed * dt);
            withDamageSource(hero.id, 'chariot', () => {
                for (const enemy of sim.enemies) {
                    if (!enemy.alive || chariot.hit.has(enemy.id)) continue;
                    if (enemy.progress >= previous - config.hitRadius && enemy.progress <= chariot.progress + config.hitRadius) {
                        chariot.hit.add(enemy.id);
                        sim.damage(enemy, hero.stats().damage * config.hitDamageMultiplier);
                    }
                }
            });
            if (owns(hero, 'burningTrail')) {
                while (chariot.nextTrail <= chariot.progress) {
                    runtime.trails.push({ progress: chariot.nextTrail, remaining: config.trailDuration });
                    chariot.nextTrail += config.trailSpacing;
                }
            }
            if (owns(hero, 'celestialCircuit')) {
                runtime.circuitCooldown -= dt;
                if (runtime.circuitCooldown <= 0) {
                    const point = sim.path.at(chariot.progress);
                    const target = sim.enemies.filter(enemy => enemy.alive && Math.hypot(enemy.x - point.x, enemy.y - point.y) <= config.circuitRadius)
                        .sort((a, b) => b.progress - a.progress)[0];
                    if (target) {
                        const projectile = new Projectile(sim.nextId++, hero, target, hero.stats(), false);
                        projectile.sourceHeroId = hero.id;
                        projectile.circuit = true;
                        sim.projectiles.push(projectile);
                        sim.emit('fire', { id: hero.id, burst: false });
                        runtime.circuitCooldown = config.circuitShotInterval;
                    }
                }
            }
            if (chariot.progress >= chariot.end) runtime.chariot = null;
        }
        if (!owns(hero, 'burningTrail')) return;
        runtime.trails = runtime.trails.filter(trail => (trail.remaining -= dt) > 0);
        const touching = new Set();
        withDamageSource(hero.id, 'trail', () => {
            for (const enemy of sim.enemies) {
                if (!enemy.alive || !runtime.trails.some(trail => Math.abs(trail.progress - enemy.progress) <= config.trailRadius)) continue;
                touching.add(enemy.id);
                const elapsed = (runtime.trailTicks.get(enemy.id) ?? 0) + dt;
                if (elapsed >= config.trailTick) {
                    sim.damage(enemy, config.trailDps * elapsed);
                    runtime.trailTicks.set(enemy.id, 0);
                } else runtime.trailTicks.set(enemy.id, elapsed);
            }
        });
        for (const id of runtime.trailTicks.keys()) if (!touching.has(id)) runtime.trailTicks.delete(id);
    }

    function clearTemporaryEffects(id) {
        sim.clearRosterEffects?.(id);
        for (const enemy of sim.enemies) {
            enemy.solarBurns?.delete(id);
            enemy.solarIllumination?.delete(id);
        }
        sim.projectiles = sim.projectiles.filter(projectile => !(projectile.circuit && projectile.sourceHeroId === id));
        const hero = sourceHero(id);
        if (isHyperion(hero)) hero.solarRuntime = newRuntime();
    }

    const originalPlace = sim.place.bind(sim);
    sim.place = (x, y) => {
        const hero = originalPlace(x, y);
        if (hero) prepareHero(hero);
        return hero;
    };
    if (sim.removeHero) {
        const remove = sim.removeHero.bind(sim);
        sim.removeHero = id => {
            const hero = remove(id);
            if (hero) { clearTemporaryEffects(id); known.delete(id); }
            return hero;
        };
    }
    const originalReset = sim.resetBattle.bind(sim);
    sim.resetBattle = () => {
        for (const hero of sim.towers) if (isHyperion(hero)) clearTemporaryEffects(hero.id);
        return originalReset();
    };
    const originalFinishWave = sim.finishWave.bind(sim);
    sim.finishWave = () => {
        const result = originalFinishWave();
        for (const hero of sim.towers) if (isHyperion(hero)) clearTemporaryEffects(hero.id);
        return result;
    };
    const originalStep = sim.step.bind(sim);
    sim.step = dt => {
        const live = new Set(sim.towers.map(hero => hero.id));
        for (const id of known) if (!live.has(id)) { clearTemporaryEffects(id); known.delete(id); }
        for (const hero of sim.towers) prepareHero(hero);
        if (sim.phase === 'combat') {
            tickStatuses(dt);
            for (const hero of sim.towers) if (isHyperion(hero) && !abilitiesSuppressed(hero)) {
                hero.solarRuntime.flareCooldown = Math.max(0, hero.solarRuntime.flareCooldown - dt);
                if (!auraSuppressed(hero)) illuminateAura(hero);
                tickSupernova(hero, dt);
                tickChariot(hero, dt);
            }
        }
        return originalStep(dt);
    };
    const originalSnapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => {
        const snapshot = originalSnapshot();
        for (const tower of snapshot.towers) {
            const hero = sourceHero(tower.id);
            if (isHyperion(hero)) tower.skills = { purchased: [...hero.solarSkills.purchased], branch: hero.solarSkills.branch,
                blackPaid: [...hero.solarBlackPaid], goldPaid: [...hero.solarGoldPaid] };
        }
        return snapshot;
    };
    for (const hero of sim.towers) prepareHero(hero, savedById.get(hero.id));

    const api = {
        owns,
        status(hero, id) {
            const node = SOLAR_SKILLS[id];
            if (!isHyperion(hero) || !sim.towers.includes(hero) || !node) return 'locked';
            if (owns(hero, id)) return 'unlocked';
            if (node.branch && hero.solarSkills.branch && hero.solarSkills.branch !== node.branch) return 'incompatible';
            if (!node.requires.every(prerequisite => owns(hero, prerequisite))) return 'locked';
            if (sim.economy.blackChips != null) {
                const gate = solarSkillGate(id);
                if (hero.level < gate.level) return 'need-level';
                if (sim.economy.blackChips < gate.blackCost) return 'need-black';
                return 'available';
            }
            return sim.economy.gold >= node.cost ? 'available' : 'unaffordable';
        },
        buy(hero, id) {
            const node = SOLAR_SKILLS[id];
            if (!node || api.status(hero, id) !== 'available') return false;
            if (sim.economy.blackChips != null) {
                if (!sim.economy.spendBlackChips(solarSkillGate(id).blackCost)) return false;
                hero.solarBlackPaid.push(id);
            } else { if (!sim.economy.spend(node.cost)) return false; hero.solarGoldPaid.push(id); }
            hero.solarSkills.purchased.push(id);
            if (node.branch) hero.solarSkills.branch = node.branch;
            sim.notify(`${hero.definition.name} learned ${node.name}.`);
            scene.persist?.();
            return true;
        },
        respec(hero) {
            if (!isHyperion(hero) || !sim.towers.includes(hero) || !hero.solarSkills.branch || sim.phase === 'combat') return false;
            const branch = hero.solarSkills.branch;
            const refund = hero.solarGoldPaid.filter(id => SOLAR_SKILLS[id].branch === branch)
                .reduce((total, id) => total + SOLAR_SKILLS[id].cost, 0);
            const blackRefund = hero.solarBlackPaid.filter(id => SOLAR_SKILLS[id].branch === branch)
                .reduce((total, id) => total + solarSkillGate(id).blackCost, 0);
            hero.solarSkills.purchased = hero.solarSkills.purchased.filter(id => !SOLAR_SKILLS[id].branch);
            hero.solarBlackPaid = hero.solarBlackPaid.filter(id => !SOLAR_SKILLS[id].branch);
            hero.solarGoldPaid = hero.solarGoldPaid.filter(id => !SOLAR_SKILLS[id].branch);
            hero.solarSkills.branch = null;
            sim.economy.gold += refund;
            if (sim.economy.blackChips != null) sim.economy.blackChips += blackRefund;
            clearTemporaryEffects(hero.id);
            sim.notify(`${hero.definition.name} reset ${SOLAR_BRANCHES[branch].name}. ${blackRefund} black chips${refund ? ` and ${refund} gold` : ''} refunded.`);
            scene.persist?.();
            return true;
        }
    };
    scene.solarSkills = api;
    return api;
}
