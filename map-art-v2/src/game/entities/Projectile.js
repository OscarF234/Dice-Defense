export class Projectile {
    constructor(id, hero, target, stats, burst) {
        Object.assign(this, { id, x: hero.x, y: hero.y - 10, target, stats, burst, alive: true });
        this.speed = hero.definition.projectileSpeed;
    }
    update(dt, impact) {
        if (!this.target.alive) { this.alive = false; return; }
        const dx = this.target.x - this.x, dy = this.target.y - this.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= this.speed * dt + this.target.radius) {
            this.alive = false;
            impact(this);
        } else {
            this.x += dx / distance * this.speed * dt;
            this.y += dy / distance * this.speed * dt;
        }
    }
}
