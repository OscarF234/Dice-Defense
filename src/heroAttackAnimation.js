import { createHeroRigTextures, idlePose, headTracking, selectHeroTarget, renderHeroRig } from './heroArtRig.js';

// Presentation only: projectiles and damage keep their simulation timing.
export function beginHeroAttack(hero, event, enemies = []) {
    let target = Number.isFinite(event.targetX) && Number.isFinite(event.targetY)
        ? { x: event.targetX, y: event.targetY } : null;
    if (!target) {
        for (const enemy of enemies) {
            if (enemy.alive && Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= hero.stats().range
                && (!target || enemy.progress > target.progress)) target = enemy;
        }
    }
    return {
        elapsed: 0,
        duration: Math.min(event.burst ? 0.58 : 0.46, 0.85 / hero.stats().attacksPerSecond),
        angle: target ? Math.atan2(target.y - hero.y, target.x - hero.x) : 0,
        burst: Boolean(event.burst)
    };
}

export function attackPose(state) {
    if (!state) return { kick: 0, flash: 0, progress: 1 };
    const progress = Math.max(0, Math.min(1, state.elapsed / state.duration));
    return { kick: (1 - progress) ** 2, flash: Math.max(0, 1 - progress * 1.35) ** 2, progress };
}

export function attackFrame(state) {
    if (!state) return 0;
    const progress = Math.max(0, Math.min(1, state.elapsed / state.duration));
    // Release happens on the firing event; the arm and cape visibly follow through.
    if (progress < .42) return 2;
    if (progress < .78) return 3;
    return 0;
}

export function drawHeroAttackEffects(graphics, towers, states) {
    graphics.clear();
    for (const hero of towers) {
        const state = states.get(hero.id);
        if (!state) continue;
        const { kick, flash, progress } = attackPose(state);
        const dx = Math.cos(state.angle), dy = Math.sin(state.angle);
        const handX = hero.x + (dx > 0 ? 31 : -31), handY = hero.y - 37;
        const castX = handX + dx * (8 + progress * 4), castY = handY + dy * (8 + progress * 4);
        const strength = state.burst ? 1.45 : 1;
        graphics.fillStyle(0xffa531, .16 * flash).fillCircle(castX, castY, 21 * strength);
        graphics.fillStyle(0xffd770, .25 * flash).fillCircle(castX, castY, 11 * strength);
        graphics.lineStyle(state.burst ? 3 : 2, 0xfff0ad, .8 * flash);
        graphics.lineBetween(handX, handY, castX + dx * 6, castY + dy * 6);
        graphics.fillStyle(0xfff7d0, .94 * flash).fillCircle(castX, castY, state.burst ? 5 : 3);
        const rays = state.burst ? 8 : 4;
        for (let i = 0; i < rays; i++) {
            const angle = i * Math.PI * 2 / rays + progress * (state.burst ? .5 : .15);
            const x = Math.cos(angle), y = Math.sin(angle), length = (state.burst ? 17 : 10) * kick;
            graphics.lineStyle(state.burst ? 1.8 : 1.2, i % 2 ? 0xffc557 : 0xfff2b1, .75 * flash);
            graphics.lineBetween(castX + x * 6, castY + y * 6, castX + x * (6 + length), castY + y * (6 + length));
        }
        if (state.burst) {
            graphics.lineStyle(1.8, 0xffdb74, .65 * (1 - progress)).strokeCircle(handX, handY, 16 + progress * 19);
            graphics.lineStyle(1, 0xfff0ba, .4 * (1 - progress)).strokeCircle(handX, handY, 8 + progress * 10);
        }
    }
}

// Compose with the existing altar picker and solar skill scene extensions.
export function installHeroAttackAnimations(scene) {
    if (scene.attackAnimations) return;
    const states = scene.attackAnimations = new Map();
    const tracking = new Map();
    scene.heroArtRigs = new Map();
    scene.heroAnimationTime = 0;
    let animationDelta = 1 / 60;
    const sheetKey = 'hyperion-attack-poses';
    const preload = scene.preload.bind(scene);
    scene.preload = function preloadAttackPoses() {
        preload();
        this.load.image(sheetKey, new URL('./heroArt/hyperion-attack-sheet.png', import.meta.url).href);
    };
    const create = scene.create.bind(scene);
    scene.create = function createWithAttackAnimations() {
        create();
        const texture = this.textures.get(sheetKey);
        for (let frame = 0; frame < 4; frame++) {
            if (!texture.has(String(frame))) texture.add(String(frame), 0, frame % 2 * 612, Math.floor(frame / 2) * 642, 612, 642);
        }
        this.heroRigTextures = createHeroRigTextures(this, sheetKey);
        this.attackGraphics = this.add.graphics().setDepth(12);
        this.heroPreview?.setDepth(13);
        this.events.once('shutdown', () => { states.clear(); tracking.clear(); this.heroArtRigs.clear(); });
    };
    const handleEvents = scene.handleEvents.bind(scene);
    scene.handleEvents = function handleAttackAnimations() {
        // Casting poses communicate an attack, including under reduced motion.
        // Only decorative movement and light effects honor that preference.
        for (const event of this.sim.events) {
            if (event.type !== 'fire') continue;
            const hero = this.sim.towers.find(tower => tower.id === event.id);
            if (!hero || hero.definition.id !== 'hyperion') continue;
            const target = this.sim.projectiles.findLast(p => p.sourceHeroId === hero.id)?.target;
            states.set(hero.id, beginHeroAttack(hero, {
                ...event, targetX: event.targetX ?? target?.x, targetY: event.targetY ?? target?.y
            }, this.sim.enemies));
        }
        handleEvents();
    };
    const syncSprites = scene.syncHeroSprites.bind(scene);
    scene.syncHeroSprites = function syncAttackingSprites() {
        syncSprites();
        for (const hero of this.sim.towers) {
            const sprite = this.heroSprites.get(hero.id);
            if (!sprite) continue;
            const state = states.get(hero.id);
            const { kick, flash } = attackPose(this.reducedMotion ? null : state);
            if (hero.definition.id !== 'hyperion') continue;
            const strength = state?.burst ? 1.25 : 1;
            const dx = state ? Math.cos(state.angle) : 0, dy = state ? Math.sin(state.angle) : 0;
            const target = selectHeroTarget(hero, this.sim.enemies);
            const idle = idlePose(this.heroAnimationTime, hero.id, this.reducedMotion);
            const head = headTracking(hero, target, tracking.get(hero.id) ?? { facingRight: true, angle: 0 }, animationDelta);
            tracking.set(hero.id, head);
            const chargingTarget = !state && hero.cooldown > 0 && hero.cooldown <= .16
                ? target : null;
            const frame = chargingTarget ? 1 : attackFrame(state);
            const flip = state ? dx > 0 : chargingTarget ? chargingTarget.x > hero.x : sprite.flipX;
            sprite.setTexture(sheetKey, String(frame)).setOrigin(.5, 570 / 642).setFlipX(flip)
                .setDisplaySize(98 * 612 / 642 * (1 + kick * .035 * strength) * idle.scaleX, 98 * (1 - kick * .02 * strength) * idle.scaleY)
                .setPosition(hero.x + dx * kick * 4, hero.y + 8 + dy * kick * 2 - kick * 3 - idle.lift)
                .setRotation(dx * kick * .04)
                .setTint(flash > 0 ? (state.burst ? 0xffe6aa : 0xfff2d0) : 0xffffff);
            if (this.heroRigTextures) renderHeroRig(this, hero, sprite, frame, idle, head);
        }
    };
    const update = scene.update.bind(scene);
    scene.update = function updateAttackAnimations(time, delta) {
        const dt = this.sim.paused ? 0 : Math.min(.1, Math.max(0, delta / 1000));
        animationDelta = dt;
        this.heroAnimationTime += dt;
        const live = new Set(this.sim.towers.map(hero => hero.id));
        for (const [id, rig] of this.heroArtRigs) {
            if (live.has(id)) continue;
            rig.head.destroy(); rig.cape.destroy();
            this.heroArtRigs.delete(id); tracking.delete(id);
        }
        for (const [id, state] of states) {
            state.elapsed += dt;
            if (!live.has(id) || state.elapsed >= state.duration) states.delete(id);
        }
        update(time, delta);
        if (!this.attackGraphics) return;
        if (this.reducedMotion) this.attackGraphics.clear();
        else drawHeroAttackEffects(this.attackGraphics, this.sim.towers, states);
    };
}
