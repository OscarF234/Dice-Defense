export class Enemy {
    constructor(id, slot, type, definition, scaling, path) {
        Object.assign(this, { id, slot, type, progress: 0, alive: true, hitFlash: 0 });
        this.maxHP = definition.hp * scaling.hp;
        this.hp = this.maxHP;
        this.speed = definition.speed * scaling.speed;
        this.reward = Math.round(definition.reward * scaling.reward);
        this.baseDamage = definition.baseDamage;
        this.radius = definition.radius;
        Object.assign(this, path.at(0));
    }
    update(dt, path) {
        this.progress = Math.min(path.length, this.progress + this.speed * dt);
        this.hitFlash = Math.max(0, this.hitFlash - dt);
        Object.assign(this, path.at(this.progress));
    }
}
