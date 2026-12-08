export class Hero {
    constructor(id, x, y, definition, level = 1) {
        Object.assign(this, { id, x, y, definition, level, cooldown: 0, attacks: 0 });
    }
    stats(level = this.level) {
        const d = this.definition, u = d.upgrade, n = level - 1;
        return {
            damage: d.damage * u.damageGrowth ** n,
            attacksPerSecond: Math.min(u.maxAttacksPerSecond, d.attacksPerSecond * u.speedGrowth ** n),
            range: Math.min(u.maxRange, d.range + u.rangePerLevel * n),
            burstMultiplier: Math.min(u.maxBurstMultiplier ?? Infinity, d.burstMultiplier + u.burstPerLevel * n),
            splashRadius: d.splashRadius + u.splashPerLevel * n,
            burstEvery: d.burstEvery, splashRatio: d.splashRatio
        };
    }
    get upgradeCost() { return Math.ceil(this.definition.upgrade.cost * this.definition.upgrade.costGrowth ** (this.level - 1)); }
    update(dt, enemies, fire) {
        this.cooldown = Math.max(0, this.cooldown - dt);
        if (this.cooldown > 0) return;
        const stats = this.stats();
        let target = null;
        for (const enemy of enemies) {
            if (enemy.alive && Math.hypot(enemy.x - this.x, enemy.y - this.y) <= stats.range && (!target || enemy.progress > target.progress)) target = enemy;
        }
        if (!target) return;
        this.attacks++;
        const burst = this.attacks % stats.burstEvery === 0;
        fire(this, target, stats, burst);
        this.cooldown = 1 / stats.attacksPerSecond;
    }
}
