import { enemyDisplayPosition } from './combatReadability.js';
import { DICE_DEBUFFS } from '../game/combat/diceDebuffs.js';
import { CASINO_STYLE } from './config.js';

export function visibleStatuses(entity) {
    const entries = new Map();
    const add = (id, name, glyph, color, remaining) => { if (!entries.has(id)) entries.set(id, { id, name, glyph, color, remaining }); };
    for (const status of entity.statuses?.values() ?? []) {
        if (status.remaining <= 0) continue;
        const d = DICE_DEBUFFS[status.debuff];
        if (d) add(status.debuff, d.name, status.misroll ? `-${status.rollsRemaining}` : d.glyph, d.color, status.remaining);
        if (status.telegraph) add('warning', 'Incoming cast', '!', 0xffc96a, status.remaining);
        if (status.shuffled) add('shuffle', 'Shuffled', '↔', 0xe9a5ff, status.remaining);
        if (status.stunned) add('stun', 'Stun', '!', 0xffd56b, status.remaining);
        if (status.attackSpeedMultiplier < 1) add('slow', 'Attack slow', 'S', 0x8dccff, status.remaining);
        if (status.damageMultiplier < 1) add('weaken', 'Weaken', 'W', 0xe4a1f7, status.remaining);
        if (status.rangeMultiplier < 1) add('obscure', 'Obscure', '~', 0x9ed4d6, status.remaining);
        if (status.silenced && !d) add('silence', 'Silence', 'X', 0xc5c5e9, status.remaining);
        if (status.moveSpeedMultiplier < 1) {
            const rooted = status.name === 'Rooted';
            add(rooted ? 'root' : status.moveSpeedMultiplier === 0 ? 'freeze' : 'slow', status.name ?? 'Slowed', rooted ? '#' : status.moveSpeedMultiplier === 0 ? '*' : 'S', rooted ? 0x9cdd85 : 0x83d5ff, status.remaining);
        }
        if (status.burning || status.dotKind === 'burn') add('burn', 'Burning', '^', 0xff8a55, status.remaining);
        if (status.rosterDot && status.dotKind === 'poison') add(status.name === 'Bleeding' ? 'bleed' : 'poison', status.name, '•', status.name === 'Bleeding' ? 0xff6d83 : 0xa4e879, status.remaining);
        if (status.rosterBounty || status.rosterMint || status.rosterGolden || status.rosterTreasure) add('bounty', 'Reward mark', '$', 0xffd370, status.remaining);
        if (status.rosterVulnerability || status.shatterVulnerability) add('marked', 'Vulnerable', '+', 0xffa0be, status.remaining);
        if (status.damageReduction || status.formationReduction || status.projectileReduction) add('guard', 'Protected', '◇', 0xa7c9ff, status.remaining);
        if (status.shield > 0) add('shield', 'Shielded', 'O', 0x81e4ff, status.remaining);
        if (status.speedMultiplier > 1 || status.diceHaste > 1) add('haste', 'Haste', '»', 0xffd370, status.remaining);
        if (status.dicePower > 1 || status.diceRange > 0 || status.debuffProtected) add('buff', 'Buffed', '+', 0x98e5c2, status.remaining);
        if (status.regenerating || status.regenerationRate) add('healing', 'Regenerating', '+', 0x9cdd85, status.remaining);
    }
    if (entity.solarBurns?.size) add('burn', 'Burning', '^', 0xff8a55);
    if (entity.dicePoisons?.size) add('poison', 'Poison', '•', 0xa4e879);
    if (entity.shield > 0) add('shield', 'Shielded', 'O', 0x81e4ff);
    return [...entries.values()];
}
export function createStatusVisuals(scene) {
    const g = scene.add.graphics().setDepth(24), labels = new Map();
    function label(key, text, x, y, color, live) {
        live.add(key);
        let display = labels.get(key);
        if (!display) { display = scene.add.text(x, y, '', { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', stroke: '#191321', strokeThickness: 3, resolution: 2 }).setOrigin(.5).setDepth(25); labels.set(key, display); }
        display.setText(text).setPosition(x, y).setColor(`#${color.toString(16).padStart(6, '0')}`);
    }
    function animateStatus(status, entity, radius, phase) {
        const x = entity.x, y = entity.y - 7;
        g.lineStyle(2, status.color, .7);
        if (status.id === 'stun' || status.id === 'freeze') {
            for (let n = 0; n < 3; n++) {
                const a = phase + n * Math.PI * 2 / 3, sx = x + Math.cos(a) * radius, sy = y + Math.sin(a) * radius * .5;
                g.lineBetween(sx - 4, sy, sx + 4, sy).lineBetween(sx, sy - 4, sx, sy + 4);
            }
        } else if (status.id === 'slow' || status.id === 'jam') {
            const cx = x + radius - 4, cy = y + 14;
            g.strokeCircle(cx, cy, 7).lineBetween(cx, cy, cx + Math.cos(phase * .6) * 5, cy + Math.sin(phase * .6) * 5).lineBetween(cx, cy, cx, cy - 5);
        } else if (status.id === 'silence' || status.id === 'nullify') {
            g.strokeCircle(x, y, radius - 7).lineBetween(x - 15, y + 15, x + 15, y - 15);
        } else if (status.id === 'obscure') {
            g.fillStyle(status.color, .17);
            for (let n = 0; n < 3; n++) g.fillEllipse(x + Math.sin(phase + n) * 12, y - 10 + n * 10, radius * 2, 10);
        } else if (status.id === 'weaken' || status.id === 'corrupt' || status.id === 'bleed') {
            for (let n = 0; n < 3; n++) {
                const sy = y - 18 + ((phase * 7 + n * 12) % 36), sx = x - 20 + n * 20;
                g.lineBetween(sx, sy - 4, sx, sy + 4).lineBetween(sx - 3, sy + 1, sx, sy + 4).lineBetween(sx + 3, sy + 1, sx, sy + 4);
            }
        } else if (status.id === 'misroll' || status.id === 'scramble' || status.id === 'shuffle') {
            for (let n = 0; n < 2; n++) {
                const sx = x + Math.cos(phase + n * Math.PI) * radius, sy = y + Math.sin(phase + n * Math.PI) * 12;
                g.strokeRect(sx - 4, sy - 4, 8, 8);
                g.fillStyle(status.color, .8).fillCircle(sx, sy, 1.5);
            }
        } else if (status.id === 'root') {
            for (let n = 0; n < 3; n++) {
                const sx = x - 15 + n * 15;
                g.lineBetween(sx, y + 22, sx - 5, y + 8 + Math.sin(phase + n) * 3).lineBetween(sx - 5, y + 14, sx + 2, y + 10);
            }
        }
    }
    function update(time) {
        g.clear(); const live = new Set();
        const phase = scene.reducedMotion ? 0 : time / 350;
        for (const entity of [...scene.sim.towers, ...scene.sim.enemies.filter(e => e.alive)]) {
            const statuses = visibleStatuses(entity), isEnemy = !!entity.definition.traits;
            const visualHeight = isEnemy ? scene.enemyVisualHeight?.(entity) ?? (entity.definition.boss ? CASINO_STYLE.bossSize : CASINO_STYLE.enemySize) : CASINO_STYLE.dieSize;
            const size = isEnemy ? visualHeight / 2 - 8 : visualHeight / 2;
            const point = isEnemy ? enemyDisplayPosition(entity, scene.sim.path) : entity;
            const page = Math.floor(time / 1800) % Math.max(1, Math.ceil(statuses.length / 3));
            for (const [i, status] of statuses.slice(page * 3, page * 3 + 3).entries()) {
                const x = point.x + (i - (Math.min(3, statuses.length) - 1) / 2) * 18;
                const y = point.y - size - (isEnemy ? 34 : 18) - (scene.reducedMotion ? 0 : Math.sin(phase + i) * 2);
                g.fillStyle(0x181120, .95).fillCircle(x, y, 8);
                g.lineStyle(1.5, status.color, .9).strokeCircle(x, y, 8);
                label(`${entity.id}:${status.id}`, status.glyph, x, y - .5, status.color, live);
                if (isEnemy) continue;
                const angle = phase + i * 2.1, radius = size + 5;
                const alpha = scene.reducedMotion ? .55 : .45 + Math.sin(phase * 1.6 + i) * .2;
                g.lineStyle(status.id === 'freeze' ? 2.5 : 1.4, status.color, alpha).strokeCircle(entity.x, entity.y - 7, radius);
                if (!scene.reducedMotion) {
                    animateStatus(status, entity, radius, phase);
                    g.fillStyle(status.color, .85).fillCircle(entity.x + Math.cos(angle) * radius, entity.y - 7 + Math.sin(angle) * radius, status.id === 'poison' ? 3 : 2);
                    if (status.id === 'burn') for (let n = 0; n < 3; n++) {
                        const rise = (time / 28 + n * 11) % 25;
                        g.fillStyle(status.color, 1 - rise / 30).fillTriangle(entity.x - 15 + n * 15, entity.y - rise,
                            entity.x - 20 + n * 15, entity.y + 8 - rise, entity.x - 10 + n * 15, entity.y + 8 - rise);
                    }
                }
            }
            if (entity.definition.boss && entity.lastAbility) label(`${entity.id}:phase`, entity.lastAbility + (entity.lastRoll ? ` · ⚄ ${entity.lastRoll}` : ''), entity.x, entity.y - visualHeight / 2 - 55, 0xffd391, live);
        }
        for (const [key, display] of labels) if (!live.has(key)) { display.destroy(); labels.delete(key); }
    }
    return { update, destroy() { g.destroy(); for (const l of labels.values()) l.destroy(); labels.clear(); } };
}
