import test from 'node:test';
import assert from 'node:assert/strict';
import { beginHeroAttack, attackPose, attackFrame, installHeroAttackAnimations } from './src/heroAttackAnimation.js';
import { Simulation } from './src/game/systems/Simulation.js';
import { idlePose, headTracking, selectHeroTarget, renderHeroRig } from './src/heroArtRig.js';

const hero = { id: 1, x: 100, y: 100, definition: { id: 'hyperion' }, stats: () => ({ attacksPerSecond: 5, range: 180 }) };

test('casting points at the target and finishes before the next high-speed attack', () => {
    const state = beginHeroAttack(hero, { targetX: 100, targetY: 40, burst: true });
    assert.equal(state.angle, -Math.PI / 2);
    assert.ok(state.duration < 1 / hero.stats().attacksPerSecond);
    state.elapsed = state.duration;
    assert.deepEqual(attackPose(state), { kick: 0, flash: 0, progress: 1 });
});

test('existing fire events without target coordinates stay finite and use the leading enemy', () => {
    const enemies = [
        { alive: true, x: 100, y: 130, progress: 10 },
        { alive: true, x: 80, y: 100, progress: 30 },
        { alive: true, x: 800, y: 100, progress: 90 }
    ];
    assert.equal(beginHeroAttack(hero, {}, enemies).angle, Math.PI);
    assert.equal(beginHeroAttack(hero, {}, []).angle, 0);
});

test('scene extension preserves event handlers and expires each attack independently', () => {
    let consumed = 0, updates = 0;
    const scene = {
        sim: { towers: [hero], projectiles: [], enemies: [], events: [{ type: 'fire', id: hero.id, burst: true }] },
        preload() {}, create() {}, syncHeroSprites() {},
        handleEvents() { consumed += this.sim.events.splice(0).length; },
        update() { updates++; this.handleEvents(); }
    };
    installHeroAttackAnimations(scene);
    installHeroAttackAnimations(scene);
    scene.update(0, 16);
    assert.equal(consumed, 1);
    assert.equal(scene.attackAnimations.get(hero.id).burst, true);
    scene.update(100, 100);
    scene.update(200, 100);
    scene.update(300, 100);
    assert.equal(scene.attackAnimations.size, 0);
    assert.equal(updates, 4);
});

test('reduced motion preserves core casting poses while consuming fire events', () => {
    const scene = {
        reducedMotion: true,
        sim: { towers: [hero], projectiles: [], enemies: [], events: [{ type: 'fire', id: hero.id }] },
        preload() {}, create() {}, syncHeroSprites() {}, update() {},
        handleEvents() { this.sim.events.length = 0; }
    };
    installHeroAttackAnimations(scene);
    scene.handleEvents();
    assert.equal(scene.sim.events.length, 0);
    assert.equal(scene.attackAnimations.size, 1);
    assert.equal(attackFrame(scene.attackAnimations.get(hero.id)), 2);
});


test('attack artwork advances through release, follow-through, and ready frames', () => {
    const state = { elapsed: 0, duration: .5 };
    assert.equal(attackFrame(state), 2);
    state.elapsed = .25;
    assert.equal(attackFrame(state), 3);
    state.elapsed = .45;
    assert.equal(attackFrame(state), 0);
    assert.equal(attackFrame(null), 0);
});

for (const reducedMotion of [false, true]) {
    test(`displayed hero changes arm frames across a fire event (reduced motion: ${reducedMotion})`, () => {
        const sprite = {
            x: 100, y: 100, displayWidth: 90, displayHeight: 90, flipX: false,
            setTexture(key, frame) { this.textureKey = key; this.frame = frame; return this; },
            setOrigin() { return this; },
            setFlipX(value) { this.flipX = value; return this; },
            setDisplaySize(width, height) { this.displayWidth = width; this.displayHeight = height; return this; },
            setPosition(x, y) { this.x = x; this.y = y; return this; },
            setRotation(value) { this.rotation = value; return this; },
            setTint() { return this; }
        };
        const tower = { ...hero, cooldown: 0 };
        const scene = {
            reducedMotion,
            sim: { towers: [tower], enemies: [], projectiles: [], events: [] },
            heroSprites: new Map([[hero.id, sprite]]),
            preload() {}, create() {},
            syncHeroSprites() { sprite.setDisplaySize(90, 90).setPosition(100, 100); },
            handleEvents() { this.sim.events.length = 0; },
            update() { this.handleEvents(); this.syncHeroSprites(); }
        };
        installHeroAttackAnimations(scene);
        scene.syncHeroSprites();
        assert.equal(sprite.frame, '0');
        scene.sim.events.push({ type: 'fire', id: hero.id, targetX: 50, targetY: 100 });
        scene.update(0, 0);
        assert.equal(sprite.textureKey, 'hyperion-attack-poses');
        assert.equal(sprite.frame, '2', 'the rendered sprite must extend its arm when firing');
        scene.update(100, 100);
        assert.equal(sprite.frame, '3', 'the rendered sprite must show arm follow-through');
        scene.update(200, 100);
        assert.equal(sprite.frame, '0', 'the rendered sprite returns to its ready stance');
        scene.sim.enemies = [{ alive: true, x: 50, y: 100, progress: 10 }];
        tower.cooldown = .1;
        scene.syncHeroSprites();
        assert.equal(sprite.frame, '1', 'the rendered sprite draws its arm back before its next shot');
        if (reducedMotion) assert.equal(sprite.rotation, 0);
    });
}

test('live combat simulation drives all four displayed poses with reduced motion enabled', () => {
    const sim = new Simulation();
    const tower = sim.place(235, 95);
    assert.ok(tower);
    const seen = new Set();
    const sprite = {
        flipX: false,
        setTexture(key, frame) { seen.add(frame); return this; },
        setOrigin() { return this; }, setFlipX() { return this; },
        setDisplaySize() { return this; }, setPosition() { return this; },
        setRotation() { return this; }, setTint() { return this; }
    };
    const scene = {
        reducedMotion: true, sim,
        heroSprites: new Map([[tower.id, sprite]]),
        preload() {}, create() {}, syncHeroSprites() {},
        handleEvents() { this.sim.events.length = 0; },
        update(time, delta) {
            this.sim.update(delta / 1000);
            this.handleEvents();
            this.syncHeroSprites();
        }
    };
    installHeroAttackAnimations(scene);
    sim.startWave();
    for (let i = 0; i < 1200; i++) scene.update(i * 1000 / 60, 1000 / 60);
    assert.ok(tower.attacks > 0);
    assert.deepEqual([...seen].sort(), ['0', '1', '2', '3']);
});

test('resting breathing and cape sway advance smoothly even with reduced motion', () => {
    for (const reducedMotion of [false, true]) {
        const first = idlePose(0, 1, reducedMotion), later = idlePose(1, 1, reducedMotion);
        assert.notEqual(first.scaleY, later.scaleY);
        assert.notEqual(first.cape, later.cape);
        assert.ok(Math.abs(later.cape) < .05);
        assert.ok(Math.abs(later.scaleY - 1) < .02);
    }
    assert.notDeepEqual(idlePose(1, 1), idlePose(1, 2));
});

test('head targeting uses the leading live enemy in attack range', () => {
    const targets = [
        { alive: true, x: 100, y: 150, progress: 10 },
        { alive: true, x: 150, y: 100, progress: 20 },
        { alive: false, x: 110, y: 100, progress: 30 },
        { alive: true, x: 900, y: 100, progress: 50 }
    ];
    assert.equal(selectHeroTarget(hero, targets), targets[1]);
    assert.equal(selectHeroTarget(hero, []), null);
});

test('head tracking follows the same configured targeting priority as combat', () => {
    const targets = [
        { alive: true, x: 40, y: 100, progress: 10, hp: 100 },
        { alive: true, x: 160, y: 100, progress: 20, hp: 20 }
    ];
    assert.equal(selectHeroTarget({ ...hero, targetMode: 'last' }, targets), targets[0]);
    assert.equal(selectHeroTarget({ ...hero, targetMode: 'lowestHP' }, targets), targets[1]);
    targets[1].alive = false;
    assert.equal(selectHeroTarget({ ...hero, targetMode: 'lowestHP' }, targets), targets[0]);
});

test('head aim eases toward the target, mirrors leftward, and relaxes after combat', () => {
    const neutral = { facingRight: true, angle: 0 };
    const right = headTracking(hero, { x: 180, y: 180 }, neutral, 1 / 60);
    const left = headTracking(hero, { x: 20, y: 180 }, neutral, 1 / 60);
    assert.equal(right.facingRight, true);
    assert.equal(left.facingRight, false);
    assert.ok(right.angle > 0 && right.angle < .21);
    assert.ok(left.angle < 0 && left.angle > -.21);
    assert.ok(Math.abs(headTracking(hero, null, right, .1).angle) < Math.abs(right.angle));
    assert.deepEqual(headTracking(hero, { x: 180, y: 180 }, right, 0), right);
});

test('head and cape render as independent layers around their attachment points', () => {
    function image() {
        return {
            setTexture(value) { this.textureKey = value; return this; },
            setDepth(value) { this.depth = value; return this; },
            setOrigin(x, y) { this.originX = x; this.originY = y; return this; },
            setFlipX(value) { this.flipX = value; return this; },
            setDisplaySize(width, height) { this.displayWidth = width; this.displayHeight = height; return this; },
            setPosition(x, y) { this.x = x; this.y = y; return this; },
            setRotation(value) { this.rotation = value; return this; },
            setVisible(value) { this.visible = value; return this; }
        };
    }
    const scene = {
        heroArtRigs: new Map(), add: { image },
        heroRigTextures: { bodies: ['b0', 'b1', 'b2', 'b3'], heads: ['h0', 'h1', 'h2', 'h3'], cape: 'cape' }
    };
    const body = Object.assign(image(), { x: 100, y: 108, displayWidth: 93, displayHeight: 98, rotation: 0, flipX: true });
    const idle = idlePose(1, hero.id);
    renderHeroRig(scene, hero, body, 0, idle, { facingRight: true, angle: .15 });
    const rig = scene.heroArtRigs.get(hero.id);
    assert.equal(body.textureKey, 'b0');
    assert.equal(rig.head.textureKey, 'h0');
    assert.equal(rig.head.flipX, false, 'head must face its target independently of the casting arm');
    assert.equal(rig.head.rotation, .15 + idle.nod);
    assert.ok(rig.head.y < body.y - 40);
    assert.equal(rig.cape.visible, true);
    assert.notEqual(rig.cape.rotation, rig.head.rotation);
    renderHeroRig(scene, hero, body, 2, idle, { facingRight: false, angle: -.1 });
    assert.equal(rig.head.textureKey, 'h2');
    assert.equal(rig.head.flipX, true);
    assert.equal(rig.cape.visible, false);
    assert.equal(scene.heroArtRigs.size, 1);
});
