import { skillPips, PIP_POSITIONS, artPipPositions } from './coreRoster.js';
import { ARTIFACT_PRESENTATION, FACE_VEIL_TEXTURE } from './artifactPresentation.js';
import { enemyDisplayPosition } from './combatReadability.js';
import { CASINO_ART, CASINO_STYLE as C, DICE_LOOKS, diePose } from './config.js';
import { hasStatus, strongestStatus } from '../game/combat/statuses.js';
import { collectiblePose, DICE_ART_STYLE, DICE_RARITY_ART } from './diceArtStyle.js';
import { activeAttackPattern } from './attackWeapons.js';

export function registerCasinoFrames(scene) {
    for (const [kind, art] of Object.entries(CASINO_ART)) {
        const texture = scene.textures.get(art.key), source = texture.getSourceImage();
        for (let i = 0; i < art.columns * art.rows; i++) {
            const name = String(i), col = i % art.columns, row = Math.floor(i / art.columns);
            const x = Math.round(col * source.width / art.columns), y = Math.round(row * source.height / art.rows);
            const right = Math.round((col + 1) * source.width / art.columns), bottom = Math.round((row + 1) * source.height / art.rows);
            if (!texture.has(name)) texture.add(name, 0, x, y, right - x, bottom - y);
        }
    }
}
export const enemySize = enemy => (enemy.definition.boss ? C.bossSize : C.enemySize * (enemy.definition.art.atlas === 'extra' ? 1.1 : 1))
    * (enemy.generated ? .72 : 1);
export function paintDice(scene, time) {
    const g = scene.units, live = new Set();
    for (const hero of scene.sim.towers) {
        live.add(hero.id);
        let display = scene.casinoDice.get(hero.id);
        const look = DICE_LOOKS.find(die => die.heroId === hero.definition.id) ?? DICE_LOOKS[0];
        if (!display) {
            display = { sprite: (look.texture
                ? scene.add.image(hero.x, hero.y, look.texture)
                : scene.add.image(hero.x, hero.y, CASINO_ART[look.atlas ?? 'dice'].key, String(look.frame))).setDepth(11),
                rim: look.cleanArt && !look.illustratedArt ? scene.add.image(hero.x, hero.y, 'core-die-rim').setDepth(11.01) : null,
                face: look.illustratedArt ? scene.add.image(hero.x, hero.y, FACE_VEIL_TEXTURE).setDepth(11.02)
                    : look.faceArt ? scene.add.image(hero.x, hero.y, look.faceArt.texture).setDepth(11.02) : null,
                pips: scene.add.graphics().setDepth(15),
                level: scene.add.text(hero.x, hero.y, '', { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: '#ffffff', resolution: 2 }).setOrigin(.5).setDepth(16), born: time };
            scene.casinoDice.set(hero.id, display);
        }
        const pulse = scene.shotPulses.get(hero.id) ?? 0;
        const pose = look.artMotion ? collectiblePose(time, hero.id, pulse, scene.reducedMotion, look.artMotion)
            : diePose(time, hero.id, pulse, scene.reducedMotion);
        const intro = scene.reducedMotion ? 1 : Math.min(1, (time - display.born) / 340);
        const bounce = 1 + 2.70158 * (intro - 1) ** 3 + 1.70158 * (intro - 1) ** 2;
        const bodyColor = look.cleanArt ? Number.parseInt(look.color.slice(1), 16) : 0xffffff;
        const dragonBeat = look.dragon && !scene.reducedMotion ? Math.sin(time / 300 + hero.id) * .012 : 0;
        const xScale = pose.scaleX * bounce * (1 + dragonBeat), yScale = pose.scaleY * bounce * (1 - dragonBeat);
        const angle = pose.angle + dragonBeat + (1 - intro) * .45, centerY = hero.y - 7 - pose.lift + (pose.recoilY ?? 0);
        for (const layer of [display.sprite, display.rim, display.face].filter(Boolean)) layer
            .setPosition(hero.x, centerY).setDisplaySize(C.dieSize * xScale, C.dieSize * yScale).setRotation(angle);
        display.sprite.setTint(pulse > .7 ? 0xfff5e4 : 0xffffff);
        display.rim?.setTint(bodyColor);
        display.pips.clear();
        if (look.cleanArt) {
            const pips = skillPips(hero), gap = C.dieSize * .18;
            const radius = C.dieSize * (look.illustratedArt ? ARTIFACT_PRESENTATION.pipRadius : .065) * Math.min(xScale, yScale);
            const positions = look.illustratedArt ? artPipPositions(pips) : PIP_POSITIONS[pips];
            for (const [px, py] of positions) {
                const dx = px * (look.illustratedArt ? C.dieSize : gap) * xScale;
                const dy = py * (look.illustratedArt ? C.dieSize : gap) * yScale;
                const x = hero.x + dx * Math.cos(angle) - dy * Math.sin(angle);
                const y = centerY + dx * Math.sin(angle) + dy * Math.cos(angle);
                display.pips.fillStyle(0xfffaf3, 1).fillCircle(x, y, radius + 1.4);
                display.pips.fillStyle(0x211529, .8).fillCircle(x, y, radius + .6);
                display.pips.fillStyle(bodyColor, 1).fillCircle(x, y, radius);
            }
        }
        const rarity = DICE_RARITY_ART[look.rarity];
        if (rarity?.alpha) g.fillStyle(rarity.color, rarity.alpha).fillEllipse(hero.x, hero.y + 9, C.dieSize * .8, C.dieSize * .45);
        g.fillStyle(0x100d0f, DICE_ART_STYLE.shadowAlpha).fillEllipse(hero.x, hero.y + C.dieSize * .33, C.dieSize * .74, C.dieSize * .18);
        if (scene.ui.selectedId === hero.id) g.lineStyle(1.8, DICE_ART_STYLE.selectionColor, .85).strokeEllipse(hero.x, hero.y + C.dieSize * .33, C.dieSize * .88, C.dieSize * .25);
        const badgeX = hero.x + C.dieSize * (look.illustratedArt ? .40 : .34), badgeY = hero.y + C.dieSize * (look.illustratedArt ? .40 : .31);
        display.pips.fillStyle(C.ink).fillCircle(badgeX, badgeY, 10);
        display.pips.lineStyle(1.5, C.gold).strokeCircle(badgeX, badgeY, 10);
        display.level.setText(String(hero.level)).setPosition(badgeX, badgeY);
        if (hasStatus(hero, 'telegraph')) g.lineStyle(2, C.pink, .9).strokeCircle(hero.x, hero.y, C.dieSize * .59);
        if (hasStatus(hero, 'stunned')) {
            const half = C.dieSize * .48;
            g.lineStyle(3, 0x9bdcfa, .95).strokeRoundedRect(hero.x - half, hero.y - 7 - half, half*2, half*2, C.dieSize*.15);
            display.sprite.setTint(0x9bbbd4);
            display.rim?.setTint(0x9bbbd4);
        } else if (strongestStatus(hero, 'attackSpeedMultiplier') < 1) g.lineStyle(2, 0xb69aff, .8).strokeCircle(hero.x, hero.y, C.dieSize * .59);
    }
    for (const [id, display] of scene.casinoDice) if (!live.has(id)) { display.sprite.destroy(); display.rim?.destroy(); display.face?.destroy(); display.level.destroy(); display.pips.destroy(); scene.casinoDice.delete(id); }
}
export function paintEnemies(scene, time) {
    const g = scene.units, live = new Set();
    const xray = scene.enemyXrayGraphics ??= scene.add.graphics().setDepth(13.2);
    xray.clear();
    for (const enemy of scene.sim.enemies) {
        if (!enemy.alive) continue;
        live.add(enemy.id);
        const point = enemyDisplayPosition(enemy, scene.sim.path);
        let display = scene.casinoEnemies.get(enemy.id);
        if (!display) {
            const atlas = enemy.definition.art.atlas === 'extra' ? CASINO_ART.enemiesExtra : CASINO_ART.enemies;
            display = scene.add.image(point.x, point.y, enemy.definition.art.key ?? atlas.key,
                enemy.definition.art.key ? undefined : String(enemy.definition.art.frame)).setDepth(12);
            scene.casinoEnemies.set(enemy.id, display);
        }
        const size = enemySize(enemy), flying = enemy.traits.includes('flying');
        const bob = scene.reducedMotion ? 0 : Math.sin(time / (flying ? 155 : 120) + enemy.id) * (flying ? 2.5 : 1.1);
        const shocked = [...(enemy.statuses?.values() ?? [])].some(status => status.remaining > 0 && status.shocked);
        const jitX = shocked && !scene.reducedMotion ? Math.sin(time / 17 + enemy.id * 4) * 3.5 : 0;
        const jitY = shocked && !scene.reducedMotion ? Math.cos(time / 13 + enemy.id * 7) * 2.8 : 0;
        const phased = hasStatus(enemy, 'dodging') || strongestStatus(enemy, 'damageReduction', 0, 'max') > 0;
        g.fillStyle(0x06182d, .24).fillEllipse(point.x, point.y + 9, size * .65, 8);
        display.setPosition(point.x + jitX, point.y - 7 + bob - (flying ? 5 : 0) + jitY).setDisplaySize(size, size)
            .setDepth(12 + point.y / 10000).setAlpha(enemy.illusion ? .4 : phased ? .55 : 1).setRotation(scene.reducedMotion ? 0 : Math.sin(time / 170 + enemy.id) * .025)
            .setTint(shocked ? (scene.reducedMotion ? 0x8eeeff : Math.sin(time / 54 + enemy.id) > .05 ? 0x090d19 : 0x8eeeff)
                : enemy.hitFlash > 0 ? 0xffe2b9 : enemy.phase === 3 ? 0xffbdc6 : 0xffffff);
        if (shocked) {
            // Brief electrical x-rays: jittering black silhouette with bright
            // bones makes the shock reaction readable through the flash.
            const cx = point.x + jitX, cy = point.y - 7 + bob + jitY, bone = 0xcafaff;
            xray.lineStyle(Math.max(2, size * .035), bone, .95);
            xray.strokeCircle(cx, cy - size * .2, size * .09)
                .lineBetween(cx, cy - size * .1, cx, cy + size * .2)
                .lineBetween(cx - size * .15, cy, cx + size * .15, cy)
                .lineBetween(cx - size * .15, cy, cx - size * .23, cy + size * .1)
                .lineBetween(cx + size * .15, cy, cx + size * .23, cy + size * .1)
                .lineBetween(cx, cy + size * .2, cx - size * .13, cy + size * .36)
                .lineBetween(cx, cy + size * .2, cx + size * .13, cy + size * .36);
            xray.fillStyle(0xf1ffff, .95);
            for (const [bx, by] of [[cx, cy - size*.2], [cx, cy], [cx-size*.15,cy], [cx+size*.15,cy],
                [cx-size*.23,cy+size*.1], [cx+size*.23,cy+size*.1], [cx-size*.13,cy+size*.36], [cx+size*.13,cy+size*.36]])
                xray.fillCircle(bx, by, Math.max(1.8, size * .025));
        }
        const width = enemy.definition.boss ? 84 : 53, barY = point.y - size / 2 - 12 - (flying ? 5 : 0);
        g.fillStyle(C.ink, .95).fillRoundedRect(point.x - width / 2 - 1.5, barY - 1.5, width + 3, enemy.shieldMax ? 10 : 6, 3);
        g.fillStyle(enemy.definition.boss ? C.pink : C.mint).fillRoundedRect(point.x - width / 2, barY, Math.max(0, width * enemy.hp / enemy.maxHP), 3, 1.5);
        if (enemy.shieldMax) {
            g.fillStyle(0x7bbdff).fillRect(point.x - width / 2, barY + 5, width * Math.max(0, enemy.shield / enemy.shieldMax), 2.5);
            if (enemy.shield > 0) g.lineStyle(1.2, 0x9deeff, .55).strokeCircle(point.x, point.y - 6, size * .52);
        }
        if (scene.ui.selectedEnemyId === enemy.id) g.lineStyle(2, C.gold).strokeEllipse(point.x, point.y + 8, size, 16);
        if (enemy.abilityFlash > 0) g.lineStyle(1.8, 0xc9afff, Math.min(.7, enemy.abilityFlash)).strokeCircle(point.x, point.y - 4, size * .6);

    }
    for (const [id, sprite] of scene.casinoEnemies) if (!live.has(id)) { sprite.destroy(); scene.casinoEnemies.delete(id); }
}
export function paintProjectiles(scene) {
    // Main and secondary projectile artwork belongs in front of enemy sprites;
    // scene.units is intentionally behind actors for board/range drawing.
    const g = scene.specialProjectileGraphics ??= scene.add.graphics().setDepth(28.5);
    g.clear();
    for (const p of scene.sim.projectiles) {
        if (!p.target) continue;
        const source = scene.sim.towers.find(h => h.id === p.sourceHeroId);
        const color = DICE_LOOKS.find(d => d.heroId === source?.definition.id)?.color ?? '#ff9755';
        const tint = Number.parseInt(color.slice(1), 16);
        const sizeScale = p.secondaryAttack ? .65 : 1;
        const a = Math.atan2(p.target.y - p.y, p.target.x - p.x), cos = Math.cos(a), sin = Math.sin(a);
        const effect = DICE_LOOKS.find(d => d.heroId === source?.definition.id)?.artEffect;
        if (p.secondaryAttack === 'fragment') {
            const r = 9, points = [[-r,-r*.45],[-r*.2,-r*.18],[-r*.2,-r],[r,-r*.58],[r*.55,r*.85],[-r*.65,r]]
                .map(([px,py]) => ({ x: p.x + px*cos - py*sin, y: p.y + px*sin + py*cos }));
            g.lineStyle(9, tint, .2).lineBetween(p.x - cos*21, p.y - sin*21, p.x, p.y);
            g.fillStyle(tint, .98).fillPoints(points, true);
            g.lineStyle(1.5, 0xfff2ce, .95).strokePoints(points, true);
            g.lineStyle(1.5, 0x54213b, .9).lineBetween(p.x - cos*4 - sin*2, p.y - sin*4 + cos*2,
                p.x + cos*4 + sin*3, p.y + sin*4 - cos*3);
            continue;
        }
        if (p.secondaryAttack === 'barrage') {
            const r = 8, pts = [[-r,-r],[r,-r],[r,r],[-r,r]].map(([px,py]) => ({
                x: p.x + px*cos - py*sin, y: p.y + px*sin + py*cos
            }));
            g.lineStyle(10, tint, .2).lineBetween(p.x - cos*20, p.y - sin*20, p.x, p.y);
            g.fillStyle(tint, .98).fillPoints(pts, true);
            g.lineStyle(1.5, 0xfff5de, .98).strokePoints(pts, true);
            g.fillStyle(0xfff5de, .98).fillCircle(p.x - cos*3 - sin*3, p.y - sin*3 + cos*3, 1.5)
                .fillCircle(p.x + cos*3 + sin*3, p.y + sin*3 - cos*3, 1.5);
            continue;
        }
        g.fillStyle(tint, .11).fillCircle(p.x, p.y, 12 * sizeScale);
        g.lineStyle(1.1, 0xfff6df, .56).strokeCircle(p.x, p.y, 7.8 * sizeScale);
        if (effect === 'electric') {
            const seed = (p.id ?? 0) * 17 + Math.floor((scene.game.loop.time ?? 0) / 38);
            const points = [];
            for (let i = 0; i <= 5; i++) {
                const t = i / 5, side = i === 0 || i === 5 ? 0 : Math.sin(seed * 1.7 + i * 8.1) * 5;
                points.push({ x: p.x - cos * 29 * t - sin * side, y: p.y - sin * 29 * t + cos * side });
            }
            for (let i = 1; i < points.length; i++) g.lineStyle(13 * sizeScale, 0x66dfff, .16).lineBetween(points[i-1].x, points[i-1].y, points[i].x, points[i].y);
            for (let i = 1; i < points.length; i++) g.lineStyle(5.5 * sizeScale, tint, .95).lineBetween(points[i-1].x, points[i-1].y, points[i].x, points[i].y);
            for (let i = 1; i < points.length; i++) g.lineStyle(2 * sizeScale, 0xf4ffff, 1).lineBetween(points[i-1].x, points[i-1].y, points[i].x, points[i].y);
            const radius = (p.burst ? 9 : 7) * sizeScale;
            g.fillStyle(0x54cfff, .24).fillCircle(p.x, p.y, radius * 2.2);
            g.fillStyle(tint, 1).fillCircle(p.x, p.y, radius);
            g.fillStyle(0xf5ffff, 1).fillCircle(p.x, p.y, radius * .48);
            for (const side of [-1, 1]) {
                const bx = p.x - cos * 10 + sin * side * 8, by = p.y - sin * 10 - cos * side * 8;
                g.lineStyle(3, 0xb5f4ff, .9).lineBetween(bx, by, bx + cos * 7 - sin * side * 3, by + sin * 7 + cos * side * 3);
            }
            continue;
        }
        if (effect === 'ember') {
            g.lineStyle(14 * sizeScale, 0xff6b32, .17).lineBetween(p.x, p.y, p.x - cos * 29, p.y - sin * 29);
            g.lineStyle(5 * sizeScale, 0xffa43d, .85).lineBetween(p.x, p.y, p.x - cos * 19, p.y - sin * 19);
            g.fillStyle(0xff552e, .8).fillTriangle(p.x - sin * 5, p.y + cos * 5, p.x - cos * 17, p.y - sin * 17, p.x + sin * 5, p.y - cos * 5);
            g.fillStyle(0xfff2c4, .9).fillCircle(p.x + cos, p.y + sin - 1, 3.3 * sizeScale);
        } else if (effect === 'ice') {
            g.lineStyle(12 * sizeScale, 0x56e7ff, .16).lineBetween(p.x, p.y, p.x - cos * 25, p.y - sin * 25);
            const sideX = -sin * 5 * sizeScale, sideY = cos * 5 * sizeScale;
            g.fillStyle(0xc9fbff, .92).fillTriangle(p.x + cos * 9, p.y + sin * 9, p.x - cos * 7 + sideX, p.y - sin * 7 + sideY, p.x - cos * 7 - sideX, p.y - sin * 7 - sideY);
            g.lineStyle(1.5, 0xffffff, .95).lineBetween(p.x - cos * 8, p.y - sin * 8, p.x + cos * 8, p.y + sin * 8);
        } else if (effect === 'smoke') {
            g.lineStyle(13 * sizeScale, 0xf2bc73, .18).lineBetween(p.x, p.y, p.x - cos * 27, p.y - sin * 27);
            g.fillStyle(0xb7a8a8, .55).fillCircle(p.x - cos * 11, p.y - sin * 11, 4.4 * sizeScale);
            g.fillStyle(0xeacb91, .95).fillCircle(p.x, p.y, 6 * sizeScale);
            g.fillStyle(0xfff2c4, .9).fillCircle(p.x + cos, p.y + sin - 1, 2.5 * sizeScale);
        } else if (effect === 'wind') {
            for (const offset of [-7, 0, 7]) {
                const startX = p.x - cos * 21 + sin * offset, startY = p.y - sin * 21 - cos * offset;
                g.lineStyle(2.2, 0xc3fbff, .8).lineBetween(startX, startY, p.x + cos * 7 + sin * offset * .25, p.y + sin * 7 - cos * offset * .25);
            }
        } else if (effect === 'pierce') {
            const sideX = -sin * 4 * sizeScale, sideY = cos * 4 * sizeScale;
            g.fillStyle(0xfff6df, .96).fillTriangle(p.x + cos * 11 * sizeScale, p.y + sin * 11 * sizeScale,
                p.x - cos * 10 * sizeScale + sideX, p.y - sin * 10 * sizeScale + sideY,
                p.x - cos * 10 * sizeScale - sideX, p.y - sin * 10 * sizeScale - sideY);
            g.lineStyle(2, tint, .95).lineBetween(p.x - cos * 25, p.y - sin * 25, p.x + cos * 7, p.y + sin * 7);
        } else if (effect === 'ricochet') {
            const orbit = (scene.game.loop.time ?? 0) / 100;
            for (let side = 0; side < 2; side++) {
                const angle = orbit + side * Math.PI, ox = p.x - cos * 5 + Math.cos(angle) * 7, oy = p.y - sin * 5 + Math.sin(angle) * 7;
                g.fillStyle(side ? 0xfff3d3 : tint, .95).fillCircle(ox, oy, 2.7 * sizeScale);
            }
            g.lineStyle(2, tint, .8).strokeCircle(p.x - cos * 2, p.y - sin * 2, 8 * sizeScale);
        } else if (effect === 'arcane') {
            const rotation = (scene.game.loop.time ?? 0) / 125;
            const size = 5 * sizeScale;
            g.fillStyle(0xf1ddff, .95).fillPoints([
                {x:p.x+Math.cos(rotation)*size,y:p.y+Math.sin(rotation)*size},
                {x:p.x+Math.cos(rotation+Math.PI/2)*size*.72,y:p.y+Math.sin(rotation+Math.PI/2)*size*.72},
                {x:p.x+Math.cos(rotation+Math.PI)*size,y:p.y+Math.sin(rotation+Math.PI)*size},
                {x:p.x+Math.cos(rotation+Math.PI*1.5)*size*.72,y:p.y+Math.sin(rotation+Math.PI*1.5)*size*.72}
            ], true);
        } else if (effect === 'nature') {
            g.lineStyle(11 * sizeScale, 0x84ed70, .13).lineBetween(p.x, p.y, p.x - cos * 25, p.y - sin * 25);
            g.fillStyle(0x4ab64f, .92).fillEllipse(p.x, p.y, 10 * sizeScale, 15 * sizeScale);
            g.lineStyle(1.6, 0xe7ffd2, .95).lineBetween(p.x - cos * 5, p.y + 3, p.x + cos * 4, p.y - 3);
        }
        g.lineStyle(p.burst ? 8 : 5, tint, .17).lineBetween(p.x, p.y, p.x - cos * 25, p.y - sin * 25);
        g.lineStyle(p.burst ? 4 : 2.5, tint, .85).lineBetween(p.x, p.y, p.x - cos * 16, p.y - sin * 16);
        g.fillStyle(C.ink).fillCircle(p.x, p.y, (p.burst ? 8 : 5.5) * sizeScale);
        g.fillStyle(tint).fillCircle(p.x, p.y, (p.burst ? 6.5 : 4) * sizeScale);
        g.fillStyle(0xfff2c4).fillCircle(p.x + cos, p.y + sin - 1, (p.burst ? 3 : 1.9) * sizeScale);
        const pattern = p.secondaryAttack === 'fragment' ? 'fragmentation' : activeAttackPattern(source, scene.sim.attackWeapons)?.id;
        if (pattern === 'surge') g.lineStyle(1.8, tint, .9).strokeCircle(p.x, p.y, 8 * sizeScale);
        else if (pattern === 'wave') {
            const sideX = -sin * 8 * sizeScale, sideY = cos * 8 * sizeScale;
            g.lineStyle(2.5, tint, .95).lineBetween(p.x + sideX - cos * 3, p.y + sideY - sin * 3, p.x + cos * 6, p.y + sin * 6)
                .lineBetween(p.x + cos * 6, p.y + sin * 6, p.x - sideX - cos * 3, p.y - sideY - sin * 3);
        } else if (pattern === 'fragmentation') {
            for (const side of [-1,1]) g.fillStyle(tint, .85).fillCircle(p.x - cos * 9 - sin * side * 5, p.y - sin * 9 + cos * side * 5, 2.5 * sizeScale);
        }
    }
}
export function paintCasinoSkills(scene) {
    const g = scene.solarEffectGraphics, aura = scene.solarAuraGraphics;
    if (!g) return;
    g.clear(); aura.clear();
    for (const hero of scene.sim.towers) {
        if (hero.solarSkills?.purchased.includes('eternalDawn')) aura.lineStyle(1.5, C.mint, .2).strokeCircle(hero.x, hero.y, 155);
        for (const trail of hero.solarRuntime?.trails ?? []) { const p = scene.sim.path.at(trail.progress); g.fillStyle(0xffaf5a, Math.min(.2, trail.remaining * .12)).fillCircle(p.x, p.y, 13); }
        const runner = hero.solarRuntime?.chariot;
        if (!runner) continue;
        const p = scene.sim.path.at(runner.progress);
        g.fillStyle(C.ink).fillCircle(p.x, p.y, 15); g.fillStyle(C.gold).fillCircle(p.x, p.y, 12);
        g.lineStyle(2, 0xfff5cc).strokeCircle(p.x, p.y, 9);
        g.fillStyle(0xf07756).fillCircle(p.x, p.y, 5);
    }
}
