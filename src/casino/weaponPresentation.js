import { DICE_LOOKS } from './config.js';
import { drawPlayingCard, drawPokerChip } from './cardArt.js';

export function paintAttackPatterns(scene, time) {
    // Attack fields (chips, cards, slot 7s and ground cracks) are foreground FX,
    // so enemies can pass through them without hiding the attack itself.
    const g = scene.patternGraphics ??= scene.add.graphics().setDepth(27.5); g.clear();
    for (const field of scene.sim.rosterZones ?? []) {
        const hero = scene.sim.towers.find(h => h.id === field.owner); if (!hero) continue;
        const color = Number.parseInt((DICE_LOOKS.find(d => d.heroId === hero.definition.id)?.color ?? '#bfbfff').slice(1), 16);
        const pulse = scene.reducedMotion ? 0 : Math.sin(time / 125 + field.owner) * 3;
        g.fillStyle(0xd83343, .06).fillCircle(field.x, field.y, field.radius);
        g.lineStyle(8, 0xec3d4b, .1).strokeCircle(field.x, field.y, field.radius + pulse);
        g.lineStyle(2.2, color, .6).strokeCircle(field.x, field.y, field.radius + pulse);
        drawPokerChip(g, field.x, field.y, 18 + pulse * .4, 0xe3414e, time / 1100);
    }
    for (const field of scene.sim.attackFields ?? []) {
        const hero = scene.sim.towers.find(h => h.id === field.owner);
        const color = Number.parseInt((DICE_LOOKS.find(d => d.heroId === hero?.definition.id)?.color ?? '#ffd580').slice(1), 16);
        if (field.id === 'surge') {
            // The red chip is the impact cue; let the damage field persist after
            // the token fades so it doesn't sit over enemies for its full lifetime.
            if (field.age >= 1) continue;
            const pulse = scene.reducedMotion ? 0 : Math.sin(time / 90) * 4;
            g.fillStyle(0xee293f, .13).fillCircle(field.x, field.y, field.radius + pulse);
            g.lineStyle(13, 0xf13449, .23).strokeCircle(field.x, field.y, field.radius + pulse);
            g.lineStyle(3, 0xffd9b0, .75).strokeCircle(field.x, field.y, field.radius + pulse);
            drawPokerChip(g, field.x, field.y, Math.max(28, field.radius * .68 + pulse), 0xe62943, time / 750);
        } else if (field.id === 'wave') {
            const pulse = scene.reducedMotion ? 1 : 1 + Math.sin(time / 48) * .12;
            drawPlayingCard(g, field.x, field.y, pulse * 1.35, field.rank ?? 'Q', field.suit ?? 'hearts', true);
            const pathA = scene.sim.path.at(Math.max(0, field.progress - 8)), pathB = scene.sim.path.at(Math.min(scene.sim.path.length, field.progress + 8));
            const angle = Math.atan2(pathB.y - pathA.y, pathB.x - pathA.x) + Math.PI;
            g.lineStyle(12, 0xff4351, .22).lineBetween(field.x + Math.cos(angle + Math.PI) * 44, field.y + Math.sin(angle + Math.PI) * 44,
                field.x + Math.cos(angle + Math.PI) * 78, field.y + Math.sin(angle + Math.PI) * 78);
            g.lineStyle(4, 0xfff2d2, .9).lineBetween(field.x + Math.cos(angle + Math.PI) * 48, field.y + Math.sin(angle + Math.PI) * 48,
                field.x + Math.cos(angle + Math.PI) * 78, field.y + Math.sin(angle + Math.PI) * 78);
            const tipX = field.x + Math.cos(angle) * 38, tipY = field.y + Math.sin(angle) * 38;
            g.fillStyle(0xfff0bc, .98).fillTriangle(tipX + Math.cos(angle) * 12, tipY + Math.sin(angle) * 12,
                tipX - Math.cos(angle) * 6 - Math.sin(angle) * 7, tipY - Math.sin(angle) * 6 + Math.cos(angle) * 7,
                tipX - Math.cos(angle) * 6 + Math.sin(angle) * 7, tipY - Math.sin(angle) * 6 - Math.cos(angle) * 7);
        } else if (field.id === 'piercing') {
            const pulse = scene.reducedMotion ? 0 : Math.sin(time / 50) * 3;
            const x = field.x, y = field.y;
            g.fillStyle(0x38131e, .97).fillRoundedRect(x - 28 - pulse, y - 24 - pulse, 56 + pulse * 2, 48 + pulse * 2, 9);
            g.lineStyle(3, 0xffd256, .98).strokeRoundedRect(x - 28 - pulse, y - 24 - pulse, 56 + pulse * 2, 48 + pulse * 2, 9);
            g.fillStyle(0x151622, .98).fillRoundedRect(x - 19, y - 17, 38, 34, 5);
            g.lineStyle(3, 0xf6a636, .9).strokeRoundedRect(x - 19, y - 17, 38, 34, 5);
            g.lineStyle(7, 0xffe355, .98).lineBetween(x - 11, y - 9, x + 10, y - 9)
                .lineBetween(x + 10, y - 9, x - 5, y + 12);
            g.lineStyle(2, 0xfff7cd, .95).lineBetween(x - 10, y - 13, x + 10, y - 13);
            const a = scene.sim.path.at(Math.max(0, field.progress - 8)), b = scene.sim.path.at(Math.min(scene.sim.path.length, field.progress + 8));
            const angle = Math.atan2(b.y - a.y, b.x - a.x), tx = x + Math.cos(angle) * 39, ty = y + Math.sin(angle) * 39;
            g.fillStyle(0xffd45d, .98).fillTriangle(tx + Math.cos(angle) * 10, ty + Math.sin(angle) * 10,
                tx - Math.cos(angle) * 6 - Math.sin(angle) * 7, ty - Math.sin(angle) * 6 + Math.cos(angle) * 7,
                tx - Math.cos(angle) * 6 + Math.sin(angle) * 7, ty - Math.sin(angle) * 6 - Math.cos(angle) * 7);
        } else if (field.id === 'echo') {
            const progress = Math.min(1, field.age / Math.max(.01, field.delay));
            const pulse = scene.reducedMotion ? 0 : Math.sin(time / 70) * 3;
            g.lineStyle(10, color, .10 + progress * .12).strokeCircle(field.x, field.y, 21 + progress * 16 + pulse);
            g.lineStyle(3, color, .72).strokeCircle(field.x, field.y, 13 + progress * 11);
            g.lineStyle(2, 0xffffff, .8).strokeCircle(field.x, field.y, 8 + progress * 7);
        } else if (field.id === 'aftershock') {
            const pulse = scene.reducedMotion ? 0 : Math.sin(time / 60) * 5;
            const radius = field.radius * Math.min(1, .35 + field.age / Math.max(.01, field.duration));
            g.fillStyle(color, .06).fillCircle(field.x, field.y, radius);
            g.lineStyle(8, color, .14).strokeCircle(field.x, field.y, radius + pulse);
            g.lineStyle(3, 0xfff3db, .82).strokeCircle(field.x, field.y, radius * .82);
            for (let crack = 0; crack < 8; crack++) {
                const a = crack * Math.PI / 4 + .08, nx = -Math.sin(a), ny = Math.cos(a);
                const inner = radius * .18, outer = radius * (.72 + (crack % 3) * .07);
                const mid = (inner + outer) * .53, kink = (crack % 2 ? 1 : -1) * 7;
                const p0 = { x: field.x + Math.cos(a) * inner, y: field.y + Math.sin(a) * inner };
                const p1 = { x: field.x + Math.cos(a) * mid + nx * kink, y: field.y + Math.sin(a) * mid + ny * kink };
                const p2 = { x: field.x + Math.cos(a) * outer, y: field.y + Math.sin(a) * outer };
                g.lineStyle(5, 0x4a2732, .78).lineBetween(p0.x, p0.y, p1.x, p1.y).lineBetween(p1.x, p1.y, p2.x, p2.y);
                g.lineStyle(1.6, 0xffdfae, .8).lineBetween(p0.x, p0.y, p1.x, p1.y).lineBetween(p1.x, p1.y, p2.x, p2.y);
            }
        } else {
            const a = scene.sim.path.at(Math.max(0, field.progress - 3)), b = scene.sim.path.at(Math.min(scene.sim.path.length, field.progress + 3));
            const angle = Math.atan2(b.y - a.y, b.x - a.x), dx = -Math.sin(angle) * field.radius, dy = Math.cos(angle) * field.radius;
            g.lineStyle(11, color, .22).lineBetween(field.x - dx, field.y - dy, field.x + dx, field.y + dy);
            g.lineStyle(4, color, .9).lineBetween(field.x - dx, field.y - dy, field.x + dx, field.y + dy);
            g.lineStyle(1.4, 0xffffff, .9).lineBetween(field.x - dx, field.y - dy, field.x + dx, field.y + dy);
            for (const behind of [8,16]) {
                const fade = behind===8 ? .55 : .25;
                g.lineStyle(3,color,fade).lineBetween(field.x-dx-Math.cos(angle)*behind,field.y-dy-Math.sin(angle)*behind,
                    field.x+dx-Math.cos(angle)*behind,field.y+dy-Math.sin(angle)*behind);
            }
            const tipX = field.x + Math.cos(angle) * (field.radius + 8), tipY = field.y + Math.sin(angle) * (field.radius + 8);
            g.fillStyle(color, .9).fillTriangle(tipX + Math.cos(angle)*9, tipY + Math.sin(angle)*9,
                tipX - Math.cos(angle)*5 - Math.sin(angle)*7, tipY - Math.sin(angle)*5 + Math.cos(angle)*7,
                tipX - Math.cos(angle)*5 + Math.sin(angle)*7, tipY - Math.sin(angle)*5 - Math.cos(angle)*7);
        }
    }
}
