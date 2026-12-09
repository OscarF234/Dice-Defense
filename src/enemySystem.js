import { GAME } from './game/config.js';
import { Projectile } from './game/entities/Projectile.js';
import { Enemy } from './game/enemies/Enemy.js';
import { enemyArchetype, ENEMY_RULES } from './game/enemies/archetypes.js';
import { EnemyWaveManager } from './game/enemies/compositions.js';
import { waveScaling } from './game/enemies/scaling.js';
import { tickEnemyAbilities, enemyDamaged, enemyDefeated, dodgeProjectile } from './game/enemies/abilities.js';
import { resolveDamage } from './game/combat/damage.js';
import { addStatus, hasStatus, tickStatuses, strongestStatus, removeSourceEffects } from './game/combat/statuses.js';
import { selectTarget } from './game/combat/targeting.js';
import { matchingModifiers, traitMultiplier } from './game/enemies/traits.js';
import { restoreShuffles, tickShuffles } from './game/enemies/casinoAbilities.js';
import { abilitiesSuppressed } from './game/combat/diceDebuffs.js';

// Installs before solar skills so every projectile, burn, burst and chariot hit
// shares the same pipeline. Progression, wave completion and saves stay native.
export function installEnemySystem(scene) {
    const sim = scene.sim;
    if (sim.enemySystemInstalled) return sim;
    sim.enemySystemInstalled = true;
    sim.enemyTime = 0;
    sim.waves = new EnemyWaveManager(); sim.waves.start(sim.wave);
    const prepared = new WeakSet();
    function prepareHero(hero) {
        if (!hero || prepared.has(hero)) return hero;
        prepared.add(hero);
        const stats = hero.stats.bind(hero), update = hero.update.bind(hero);
        hero.stats = level => {
            const result = stats(level);
            return { ...result, damageType: result.damageType ?? hero.definition.damageType ?? 'magical',
                damage: result.damage * strongestStatus(hero, 'damageMultiplier'),
                range: result.range * strongestStatus(hero, 'rangeMultiplier'),
                attacksPerSecond: result.attacksPerSecond * Math.max(ENEMY_RULES.minAttackSpeedMultiplier, strongestStatus(hero, 'attackSpeedMultiplier')) };
        };
        hero.update = (dt, enemies, fire) => {
            if (hasStatus(hero, 'stunned')) { hero.cooldown = Math.max(0, hero.cooldown - dt); return; }
            const modes = ['first', 'last', 'highestHP', 'lowestHP', 'fastest', 'armored', 'flying'];
            const mode = hasStatus(hero, 'scrambled') ? modes[Math.min(modes.length - 1, Math.floor((sim.random ?? Math.random)() * modes.length))] : hero.targetMode;
            const target = selectTarget(hero, enemies, hero.stats().range, mode);
            const attacksBefore = hero.attacks;
            update(dt, target ? [target] : [], (source, victim, attack, burst) => {
                fire(source, victim, abilitiesSuppressed(hero) ? { ...attack, burstMultiplier: 1, splashRadius: 0 } : attack,
                    !abilitiesSuppressed(hero) && burst);
                const projectile = sim.projectiles.at(-1);
                if (projectile) { projectile.sourceHeroId = source.id; projectile.damageType = attack.damageType; }
                // Base Hero assigns cooldown after firing; its stats supply the
                // target-specific cadence without a second damage modifier pass.
            });
            if (target && hero.attacks > attacksBefore) {
                hero.cooldown /= traitMultiplier(target, [...(hero.definition.combatModifiers ?? []), ...(hero.combatModifiers ?? [])], 'attackSpeedBonus');
            }
        };
        return hero;
    }
    for (const hero of sim.towers) prepareHero(hero);
    for (const method of ['place', 'deployHero']) if (sim[method]) {
        const original = sim[method].bind(sim);
        sim[method] = (...args) => prepareHero(original(...args));
    }

    sim.spawnEnemy = (type, slot, scaling = waveScaling(sim.wave), options = {}) => {
        const definition = enemyArchetype(type);
        if (!definition) throw new Error(`Unknown enemy archetype: ${type}`);
        const enemy = new Enemy(sim.nextId++, slot, definition.id, definition, scaling, sim.path);
        Object.assign(enemy, options);
        if (options.maxHP != null) { enemy.hp = enemy.maxHP; enemy.shieldMax = enemy.maxHP * (definition.abilities.find(a => a.id === 'barrier')?.hpFraction ?? 0); enemy.shield = enemy.shieldMax; }
        Object.assign(enemy, sim.path.at(enemy.progress));
        sim.enemies.push(enemy); return enemy;
    };
    sim.spawnGenerated = (parent, type, hpFraction, options = {}) => {
        if (sim.enemies.filter(e => e.alive && e.generated).length >= ENEMY_RULES.maxActiveSummons) return null;
        return sim.spawnEnemy(type, parent.slot, waveScaling(sim.wave), {
            ...options, progress: Math.min(sim.path.length - .01, Math.max(0, parent.progress + (options.offset ?? 0))),
            maxHP: parent.maxHP * hpFraction, generated: true,
            abilitiesDisabled: options.abilitiesDisabled !== false || !['cardSwarm', 'ironChip', 'rushToken', 'barrierDie'].includes(type),
            reward: 0, summonerId: parent.id, radius: parent.radius * (options.sizeMultiplier ?? .65)
        });
    };

    sim.damage = (enemy, amount, explicitContext = {}) => {
        const context = { ...sim.damageContext, ...explicitContext };
        if (enemy.illusion && enemy.alive && enemy.decoyHits > 0) {
            enemy.decoyHits--; enemy.hitFlash = .15; enemy.hp = enemy.maxHP * enemy.decoyHits / 3;
            sim.emit('hit', { enemyId: enemy.id, kind: context.kind, x: enemy.x, y: enemy.y, amount: 0, absorbed: amount });
            if (!enemy.decoyHits) { enemy.alive = false; enemyDefeated(sim, enemy); sim.emit('illusionGone', { x: enemy.x, y: enemy.y }); }
            return { hit: true, absorbed: amount, applied: 0 };
        }
        const source = sim.towers.find(hero => hero.id === context.sourceHeroId);
        if (enemy.traits?.includes('flying') && context.groundEffect) return { hit: false, applied: 0, absorbed: 0, evaded: true };
        const result = resolveDamage(enemy, amount, context, source);
        if (!result.hit) return result;
        sim.emit('hit', { enemyId: enemy.id, kind: context.kind, x: enemy.x, y: enemy.y, amount: result.applied + result.absorbed,
            absorbed: result.absorbed, critical: !!context.critical });
        enemyDamaged(sim, enemy, result);
        if (enemy.hp > 0) {
            const modifiers = [...(source?.definition.combatModifiers ?? []), ...(source?.combatModifiers ?? []), ...(context.modifiers ?? [])];
            for (const modifier of matchingModifiers(enemy, modifiers)) if (modifier.onHitStatus && context.kind !== 'burn' && context.kind !== 'trail') {
                addStatus(enemy, `trait:${source?.id ?? 'ability'}:${modifier.id}`, { ...modifier.onHitStatus, sourceId: source?.id });
            }
        }
        if (enemy.hp <= 0 && enemy.alive) {
            enemy.alive = false; sim.kills++;
            const rewarded = !enemy.generated && sim.economy.reward(sim.wave, enemy.slot, enemy.reward);
            sim.emit('kill', { x: enemy.x, y: enemy.y, reward: rewarded ? enemy.reward : 0,
                boss: !!enemy.definition?.boss });
            enemyDefeated(sim, enemy);
        }
        return result;
    };
    sim.impact = projectile => {
        const { target, stats, burst } = projectile;
        if (!target.alive) return { hit: false };
        if (!projectile.tracksTarget && dodgeProjectile(sim, target)) { projectile.evaded = true; return { hit: false, evaded: true }; }
        const { x, y } = target;
        const source = sim.towers.find(hero => hero.id === projectile.sourceHeroId);
        const context = { ...sim.damageContext, sourceHeroId: projectile.sourceHeroId,
            damageType: projectile.damageType ?? stats.damageType ?? 'magical', kind: 'projectile',
            critical: projectile.critical === true || projectile.rouletteFace === 0 || source?.definition.id === 'luck' && burst };
        const result = sim.damage(target, stats.damage * (burst ? stats.burstMultiplier : 1), context);
        if (!result?.hit) return result ?? { hit: false };
        if (burst) {
            for (const enemy of [...sim.enemies]) if (enemy !== target && enemy.alive && Math.hypot(enemy.x - x, enemy.y - y) <= stats.splashRadius) {
                sim.damage(enemy, stats.damage * stats.burstMultiplier * stats.splashRatio, { ...context, kind: 'area' });
            }
            sim.emit('burst', { x, y, radius: stats.splashRadius });
        }
        return { hit: true };
    };

    const clearBattleEffects = () => {
        restoreShuffles(sim);
        sim.enemyTime = 0;
        for (const hero of sim.towers) { hero.statuses?.clear(); hero.controlImmunity = 0; }
    };
    for (const method of ['startWave', 'resetBattle', 'finishWave']) {
        const original = sim[method].bind(sim);
        sim[method] = (...args) => {
            const result = original(...args); clearBattleEffects();
            // The buildable-altar UI waits for Start Wave between pushes. Farm
            // retains the native automatic intermission, including after fallback.
            if (sim.phase === 'ready' && sim.progression.mode === 'farm' && sim.towers.length) {
                sim.phase = 'intermission'; sim.countdown = GAME.intermission;
            }
            return result;
        };
    }
    sim.step = dt => {
        for (const hero of sim.towers) prepareHero(hero);
        if (sim.phase === 'intermission') {
            sim.countdown -= dt;
            if (sim.countdown <= 0) sim.startWave();
            return;
        }
        if (sim.phase !== 'combat') return;
        sim.enemyTime += dt;
        tickShuffles(sim, dt);
        sim.waves.update(dt, (slot, type, scaling) => sim.spawnEnemy(type, slot, scaling));
        for (const entity of [...sim.enemies, ...sim.towers]) tickStatuses(entity, dt);
        for (const enemy of [...sim.enemies]) if (enemy.alive) tickEnemyAbilities(sim, enemy, dt);
        for (const enemy of sim.enemies) {
            if (!enemy.alive) continue;
            if (enemy.lifetime != null && (enemy.lifetime -= dt) <= 0) { enemy.alive = false; enemyDefeated(sim, enemy); continue; }
            enemy.update(dt, sim.path);
            if (enemy.progress >= sim.path.length) {
                enemy.alive = false; sim.waves.escaped++; removeSourceEffects(sim, enemy.id);
                enemy.statuses?.clear(); enemy.solarBurns?.clear(); enemy.solarIllumination?.clear();
                sim.baseHP = Math.max(0, sim.baseHP - enemy.baseDamage);
                sim.emit('escape', { damage: enemy.baseDamage });
                sim.fail(); return;
            }
        }
        for (const hero of sim.towers) hero.update(dt, sim.enemies, (source, target, stats, burst) => {
            const projectile = new Projectile(sim.nextId++, source, target, stats, burst);
            projectile.sourceHeroId = source.id; projectile.damageType = stats.damageType;
            sim.projectiles.push(projectile); sim.emit('fire', { id: source.id, burst });
        });
        for (const projectile of sim.projectiles) if (projectile.alive) projectile.update(dt, p => sim.impact(p));
        sim.projectiles = sim.projectiles.filter(p => p.alive);
        sim.enemies = sim.enemies.filter(e => e.alive);
        if (sim.waves.complete(sim.enemies.length)) sim.finishWave();
    };
    const move = sim.move.bind(sim);
    sim.move = (id, ...args) => {
        if ([...(sim.enemyShuffles?.values() ?? [])].some(s => s.originals.some(h => h.id === id))) {
            sim.notify('This die returns to its original slot when Shuffle ends.'); return false;
        }
        return move(id, ...args);
    };
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => {
        const saved = snapshot();
        const originals = new Map([...(sim.enemyShuffles?.values() ?? [])].flatMap(s => s.originals).map(h => [h.id, h]));
        return { ...saved, towers: saved.towers.map(h => originals.has(h.id) ? { ...h, ...originals.get(h.id) } : h) };
    };
    return sim;
}
