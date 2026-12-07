import { scaledEnemyStats } from './scaling.js';
import { strongestStatus } from '../combat/statuses.js';
import { ENEMY_RULES } from './archetypes.js';

export class Enemy {
    constructor(id, slot, type, definition, scaling, path) {
        Object.assign(this, { id, slot, type, definition, progress: 0, alive: true, hitFlash: 0 });
        const stats = scaledEnemyStats(definition, scaling);
        this.traits = [...definition.traits];
        Object.assign(this, stats, { hp: stats.maxHP, baseSpeed: stats.speed });
        this.baseDamage = definition.baseDamage;
        this.radius = definition.radius;
        this.statuses = new Map();
        this.abilityState = Object.fromEntries(definition.abilities.map(a => [a.id, {
            clock: a.initialDelay ?? a.cooldown ?? 0, active: 0, damageTaken: 0, triggered: [], hits: {}, pending: null
        }]));
        this.shieldMax = this.maxHP * (definition.abilities.find(a => a.id === 'barrier')?.hpFraction ?? 0);
        this.shield = this.shieldMax;
        this.lastDamageTime = -Infinity;
        this.damageReduction = 0;
        this.phase = 1;
        Object.assign(this, path.at(0));
    }
    update(dt, path) {
        this.speed = this.baseSpeed * Math.min(ENEMY_RULES.maxSpeedMultiplier, strongestStatus(this, 'speedMultiplier', 1, 'max'))
            * strongestStatus(this, 'moveSpeedMultiplier');
        this.progress = Math.min(path.length, this.progress + this.speed * dt);
        this.hitFlash = Math.max(0, this.hitFlash - dt);
        Object.assign(this, path.at(this.progress));
    }
}
