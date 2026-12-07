import test from 'node:test';
import assert from 'node:assert/strict';
import { HYPERION } from '../src/game/config.js';
import { Hero } from '../src/game/entities/Hero.js';
import { Simulation } from '../src/game/systems/Simulation.js';
import { attackPose, beginHeroAttack } from '../src/game/rendering/HeroAttackAnimation.js';

test('attack pose faces the target and ends before the next shot at maximum speed', () => {
    const hero = new Hero(1, 200, 250, HYPERION, 100);
    const normal = beginHeroAttack(hero, { targetX: 250, targetY: 250, burst: false });
    const burst = beginHeroAttack(hero, { targetX: 200, targetY: 150, burst: true });
    assert.equal(normal.angle, 0);
    assert.equal(burst.angle, -Math.PI / 2);
    assert.ok(normal.duration < 1 / hero.stats().attacksPerSecond);
    assert.ok(burst.duration < 1 / hero.stats().attacksPerSecond);
    normal.elapsed = normal.duration;
    assert.equal(attackPose(normal).kick, 0);
    assert.equal(attackPose(normal).flash, 0);
});

test('a simulation shot includes target position for its visual animation', () => {
    const sim = new Simulation();
    const hero = sim.place(340, 290);
    const enemy = {
        alive: true, x: hero.x + 40, y: hero.y - 20, progress: 10,
        hp: 1000, maxHP: 1000, update() {}
    };
    sim.enemies = [enemy];
    sim.step(0.01);
    const fire = sim.events.find(event => event.type === 'fire');
    assert.ok(fire);
    assert.deepEqual([fire.targetX, fire.targetY], [enemy.x, enemy.y]);
    assert.equal(fire.id, hero.id);
});
