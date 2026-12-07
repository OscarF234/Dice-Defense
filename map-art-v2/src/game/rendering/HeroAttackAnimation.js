// Presentation-only animation state. Combat still spawns projectiles and applies
// damage on the simulation's original schedule.
export function beginHeroAttack(hero, event) {
    const rate = hero.stats().attacksPerSecond;
    return {
        elapsed: 0,
        duration: Math.min(event.burst ? 0.36 : 0.29, 0.72 / rate),
        angle: Math.atan2(event.targetY - hero.y, event.targetX - hero.x),
        burst: Boolean(event.burst)
    };
}

export function attackPose(state) {
    if (!state) return { kick: 0, flash: 0, progress: 1 };
    const progress = Math.max(0, Math.min(1, state.elapsed / state.duration));
    const kick = (1 - progress) ** 2;
    const flash = Math.max(0, 1 - progress * 1.35) ** 2;
    return { kick, flash, progress };
}

export function drawHeroAttackEffects(graphics, towers, states) {
    graphics.clear();
    for (const hero of towers) {
        const state = states.get(hero.id);
        if (!state) continue;
        const { kick, flash, progress } = attackPose(state);
        const dx = Math.cos(state.angle), dy = Math.sin(state.angle);
        // Hyperion's illustrated sun orb sits in his raised left hand.
        const handX = hero.x - 25, handY = hero.y - 31;
        const castX = handX + dx * (8 + progress * 4);
        const castY = handY + dy * (8 + progress * 4);
        const strength = state.burst ? 1.45 : 1;

        // A small flare follows the hand/chest and points toward the actual target.
        graphics.fillStyle(0xffa531, .16 * flash).fillCircle(castX, castY, 21 * strength);
        graphics.fillStyle(0xffd770, .25 * flash).fillCircle(castX, castY, 11 * strength);
        graphics.lineStyle(state.burst ? 3 : 2, 0xfff0ad, .8 * flash);
        graphics.lineBetween(handX, handY, castX + dx * 6, castY + dy * 6);
        graphics.fillStyle(0xfff7d0, .94 * flash).fillCircle(castX, castY, state.burst ? 5 : 3);

        const rays = state.burst ? 8 : 4;
        const rayLength = (state.burst ? 17 : 10) * kick;
        for (let i = 0; i < rays; i++) {
            const angle = i * Math.PI * 2 / rays + progress * (state.burst ? .5 : .15);
            const x = Math.cos(angle), y = Math.sin(angle);
            graphics.lineStyle(state.burst ? 1.8 : 1.2, i % 2 ? 0xffc557 : 0xfff2b1, .75 * flash);
            graphics.lineBetween(castX + x * 6, castY + y * 6, castX + x * (6 + rayLength), castY + y * (6 + rayLength));
        }

        if (state.burst) {
            // Fifth attacks briefly form a larger sun sigil around Hyperion.
            graphics.lineStyle(1.8, 0xffdb74, .65 * (1 - progress));
            graphics.strokeCircle(handX, handY, 16 + progress * 19);
            graphics.lineStyle(1, 0xfff0ba, .4 * (1 - progress));
            graphics.strokeCircle(handX, handY, 8 + progress * 10);
        }
    }
}
