import { ENEMY_RULES } from './archetypes.js';
import { addStatus, hasStatus, isBurning, removeSourceEffects } from '../combat/statuses.js';
import { CASINO_ABILITIES, restoreShuffles } from './casinoAbilities.js';

const inRange = (a, b, radius) => Math.hypot(a.x - b.x, a.y - b.y) <= radius;
const effect = (enemy, target, id, values, duration = ENEMY_RULES.auraGrace) => addStatus(target, `enemy:${enemy.id}:${id}`, { sourceId: enemy.id, name: id, remaining: duration, ...values });
const pulse = (sim, enemy, name, radius = 35) => { enemy.lastAbility = name; enemy.abilityFlash = .6; sim.emit('enemyAbility', { id: enemy.id, x: enemy.x, y: enemy.y, name, radius }); };
const nearbyEnemies = (sim, enemy, radius, self = false) => sim.enemies.filter(e => e.alive && (self || e !== enemy) && inRange(enemy, e, radius));
const nearbyGods = (sim, enemy, radius) => sim.towers.filter(hero => inRange(enemy, hero, radius));

function periodic(state, dt, cooldown, activate) {
    state.clock -= dt;
    if (state.clock > 0) return;
    state.clock = cooldown;
    activate();
}
function regenerate(enemy, ability, dt) {
    const multiplier = isBurning(enemy) ? ability.burningMultiplier : 1;
    enemy.hp = Math.min(enemy.maxHP, enemy.hp + enemy.maxHP * ability.percentPerSecond * multiplier * dt);
}
function furyPhase(sim, enemy, ability) {
    const fraction = enemy.hp / enemy.maxHP;
    const phase = fraction <= ability.thresholds[1] ? 3 : fraction <= ability.thresholds[0] ? 2 : 1;
    if (phase !== enemy.phase) {
        enemy.phase = phase; enemy.statuses.delete(`enemy:${enemy.id}:${ability.id}`);
        if (phase === 2) effect(enemy, enemy, ability.id, { damageReduction: ability.secondReduction });
        pulse(sim, enemy, `Fury phase ${phase}`, 55);
    }
}

// Behavior is registered by ability ID, never by enemy or god identity.
export const ENEMY_ABILITIES = {
    sprint: { tick(sim, enemy, a, s, dt) {
        periodic(s, dt, a.cooldown, () => { s.active = a.duration; pulse(sim, enemy, 'Sprint'); });
        if (s.active > 0) effect(enemy, enemy, a.id, { speedMultiplier: a.speed });
    } },
    armor: {}, horde: {},
    regeneration: { tick(sim, enemy, a, s, dt) { if (sim.enemyTime - enemy.lastDamageTime >= (a.regenDelay ?? 0)) regenerate(enemy, a, dt); } },
    dodge: { tick(sim, enemy, a, s, dt) { s.clock = Math.max(0, s.clock - dt); } },
    barrier: { tick(sim, enemy, a, s, dt) {
        if (sim.enemyTime - enemy.lastDamageTime >= a.regenDelay) enemy.shield = Math.min(enemy.shieldMax, enemy.shield + enemy.shieldMax * a.regenPercentPerSecond * dt);
    } },
    restoration: { tick(sim, enemy, a, s, dt) {
        periodic(s, dt, a.cooldown, () => {
            for (const ally of nearbyEnemies(sim, enemy, a.radius, a.selfHeal)) ally.hp = Math.min(ally.maxHP, ally.hp + ally.maxHP * a.healFraction);
            pulse(sim, enemy, 'Dark Restoration', a.radius);
        });
    } },
    phase: { tick(sim, enemy, a, s, dt) {
        periodic(s, dt, a.cooldown, () => { s.active = a.duration; pulse(sim, enemy, 'Phase Shift'); });
        if (s.active > 0) effect(enemy, enemy, a.id, a.projectileOnly ? { projectileReduction: a.reduction } : { damageReduction: a.reduction });
    } },
    weakeningAura: { tick(sim, enemy, a) {
        for (const hero of nearbyGods(sim, enemy, a.radius)) effect(enemy, hero, a.id, { attackSpeedMultiplier: a.attackSpeedMultiplier });
    } },
    charge: {
        tick(sim, enemy, a, s, dt) {
            s.clock = Math.max(0, s.clock - dt);
            if (s.active > 0) effect(enemy, enemy, a.id, { speedMultiplier: a.speed });
        },
        damage(sim, enemy, a, s, hit) {
            if (s.clock > 0) return;
            s.damageTaken += hit.applied / enemy.maxHP;
            if (s.damageTaken >= a.damageThreshold) {
                s.damageTaken = 0; s.clock = a.cooldown; s.active = a.duration;
                effect(enemy, enemy, a.id, { speedMultiplier: a.speed }); pulse(sim, enemy, 'Charge');
            }
        }
    },
    split: { death(sim, enemy, a) {
        if (enemy.generated) return;
        for (let i = 0; i < a.count; i++) sim.spawnGenerated(enemy, enemy.type, a.hpFraction, {
            offset: (i - (a.count - 1) / 2) * 16, sizeMultiplier: a.sizeMultiplier, label: 'Lesser Mimic'
        });
        pulse(sim, enemy, 'Split');
    } },
    formation: { tick(sim, enemy, a) {
        for (const ally of nearbyEnemies(sim, enemy, a.radius, a.affectSelf)) effect(enemy, ally, a.id, { formationReduction: a.reduction });
    } },
    adaptive: { tick(sim, enemy, a, s, dt) {
        if (!a.duration) return;
        s.resistRemaining = Math.max(0, (s.resistRemaining ?? 0) - dt);
        if (!s.resistRemaining) { s.resistance = 0; s.hits = {}; s.type = null; }
    }, damage(sim, enemy, a, s, hit) {
        if (hit.damageType === 'true') return;
        s.hits[hit.damageType] = (s.hits[hit.damageType] ?? 0) + 1;
        const dominant = Object.keys(s.hits).sort((x, y) => s.hits[y] - s.hits[x])[0];
        s.type = dominant;
        s.resistance = Math.min(a.cap, (s.hits[dominant] ?? 0) * a.gainPerHit);
        s.resistRemaining = a.duration;
        pulse(sim, enemy, `${dominant} resistance`);
    } },
    timeDistortion: { tick(sim, enemy, a, s, dt) {
        periodic(s, dt, a.cooldown, () => { s.active = a.duration; pulse(sim, enemy, 'Time Distortion', a.radius); });
        if (s.active <= 0) return;
        for (const ally of nearbyEnemies(sim, enemy, a.radius, true)) effect(enemy, ally, a.id, { speedMultiplier: a.enemySpeed });
        for (const hero of nearbyGods(sim, enemy, a.radius)) effect(enemy, hero, a.id, { attackSpeedMultiplier: a.attackSpeedMultiplier });
    } },
    summon: { tick(sim, enemy, a, s, dt) {
        periodic(s, dt, a.cooldown, () => {
            const active = sim.enemies.filter(e => e.alive && e.summonerId === enemy.id).length;
            for (let i = 0; i < Math.min(a.count, Math.max(0, a.maxActive - active)); i++) sim.spawnGenerated(enemy, a.minionType, a.hpFraction, { offset: -i * 12, label: 'Raised Shade' });
            pulse(sim, enemy, 'Raise Minions');
        });
    } },
    thresholdSpawn: {
        tick(sim, enemy, a, s) { this.check(sim, enemy, a, s); },
        damage(sim, enemy, a, s) { this.check(sim, enemy, a, s); },
        check(sim, enemy, a, s) {
            for (const threshold of a.thresholds) {
                if (enemy.hp / enemy.maxHP > threshold || s.triggered.includes(threshold)) continue;
                s.triggered.push(threshold);
                for (let i = 0; i < a.count; i++) sim.spawnGenerated(enemy, a.minionType, a.hpFraction, { offset: -12 * i, label: a.label, serpent: true });
                pulse(sim, enemy, 'Serpent Spawn');
            }
        }
    },
    boulder: { tick(sim, enemy, a, s, dt) { tickTargetedControl(sim, enemy, a, s, dt, false); } },
    petrify: { tick(sim, enemy, a, s, dt) { tickTargetedControl(sim, enemy, a, s, dt, true); } },
    serpentCurse: { tick(sim, enemy, a, s, dt) {
        periodic(s, dt, a.cooldown, () => {
            for (const hero of nearbyGods(sim, enemy, a.radius)) effect(enemy, hero, a.id, { damageMultiplier: a.damageMultiplier }, a.duration);
            pulse(sim, enemy, 'Serpent Curse', a.radius);
        });
    } },
    fury: {
        tick(sim, enemy, a, s, dt) {
            furyPhase(sim, enemy, a);
            if (enemy.phase === 1) effect(enemy, enemy, a.id, { speedMultiplier: a.firstSpeed });
            if (enemy.phase === 2) effect(enemy, enemy, a.id, { damageReduction: a.secondReduction });
            if (enemy.phase === 3) regenerate(enemy, { percentPerSecond: a.thirdRegen, burningMultiplier: a.burningMultiplier }, dt);
        },
        damage(sim, enemy, a) { furyPhase(sim, enemy, a); }
    }
};
Object.assign(ENEMY_ABILITIES, CASINO_ABILITIES);

function tickTargetedControl(sim, enemy, a, s, dt, stun) {
    if (s.pending) {
        s.pending.remaining -= dt;
        const hero = sim.towers.find(h => h.id === s.pending.heroId);
        if (s.pending.remaining <= 0) {
            if (hero && inRange(enemy, hero, a.radius) && (!stun || !(hero.controlImmunity > 0))) {
                effect(enemy, hero, a.id, stun ? { stunned: true } : { attackSpeedMultiplier: a.attackSpeedMultiplier }, a.duration);
                if (stun) hero.controlImmunity = a.duration + ENEMY_RULES.controlImmunity;
                pulse(sim, enemy, stun ? 'Petrified' : 'Boulder impact');
            }
            s.pending = null;
        }
    }
    periodic(s, dt, a.cooldown, () => {
        const hero = nearbyGods(sim, enemy, a.radius).filter(h => !stun || !(h.controlImmunity > 0))
            .sort((x, y) => Math.hypot(x.x - enemy.x, x.y - enemy.y) - Math.hypot(y.x - enemy.x, y.y - enemy.y))[0];
        if (!hero) return;
        s.pending = { heroId: hero.id, remaining: a.telegraph };
        effect(enemy, hero, `${a.id} warning`, { telegraph: true }, a.telegraph);
        pulse(sim, enemy, stun ? 'Petrifying Gaze' : 'Boulder Throw');
    });
}

export function tickEnemyAbilities(sim, enemy, dt) {
    if (!enemy.alive || enemy.abilitiesDisabled || hasStatus(enemy, 'silenced')) return;
    enemy.abilityFlash = Math.max(0, (enemy.abilityFlash ?? 0) - dt);
    for (const ability of enemy.definition.abilities) {
        const state = enemy.abilityState[ability.id];
        state.active = Math.max(0, state.active - dt);
        ENEMY_ABILITIES[ability.id]?.tick?.(sim, enemy, ability, state, dt);
    }
}
export function enemyDamaged(sim, enemy, hit) {
    enemy.lastDamageTime = sim.enemyTime;
    if (!enemy.alive || enemy.hp <= 0 || enemy.abilitiesDisabled || hasStatus(enemy, 'silenced')) return;
    for (const a of enemy.definition.abilities) ENEMY_ABILITIES[a.id]?.damage?.(sim, enemy, a, enemy.abilityState[a.id], hit);
}
export function enemyDefeated(sim, enemy) {
    const silenced = hasStatus(enemy, 'silenced');
    removeSourceEffects(sim, enemy.id);
    restoreShuffles(sim, enemy.id);
    enemy.statuses?.clear(); enemy.solarBurns?.clear(); enemy.solarIllumination?.clear();
    if (enemy.abilitiesDisabled || silenced) return;
    for (const a of enemy.definition.abilities) ENEMY_ABILITIES[a.id]?.death?.(sim, enemy, a, enemy.abilityState[a.id]);
}
export function dodgeProjectile(sim, enemy) {
    const ability = enemy.definition?.abilities.find(a => a.id === 'dodge');
    const state = enemy.abilityState?.dodge;
    if (!ability || enemy.abilitiesDisabled || hasStatus(enemy, 'silenced') || state.clock > 0) return false;
    state.clock = ability.cooldown;
    effect(enemy, enemy, 'dodge animation', { dodging: true }, ability.animationDuration);
    pulse(sim, enemy, 'Evaded'); return true;
}
