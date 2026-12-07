import { ENEMY_ARCHETYPES } from './archetypes.js';
import { hasStatus, strongestStatus } from '../combat/statuses.js';

export const ENEMY_ART = { key: 'mythbound-enemies-v1', url: new URL('../../enemyArt/enemies-v1.png', import.meta.url).href, columns: 5, rows: 4 };
export function addEnemyFrames(scene) {
    const texture = scene.textures.get(ENEMY_ART.key), source = texture.getSourceImage();
    for (const definition of Object.values(ENEMY_ARCHETYPES)) {
        const column = definition.art.frame % ENEMY_ART.columns, row = Math.floor(definition.art.frame / ENEMY_ART.columns);
        const x = Math.round(source.width * column / ENEMY_ART.columns), y = Math.round(source.height * row / ENEMY_ART.rows);
        const right = Math.round(source.width * (column + 1) / ENEMY_ART.columns), bottom = Math.round(source.height * (row + 1) / ENEMY_ART.rows);
        texture.add(definition.id, 0, x, y, right - x, bottom - y);
    }
}

export function drawEnemies(scene, time) {
    const g = scene.enemyGraphics;
    if (!g) return;
    g.clear();
    const live = new Set();
    for (const enemy of scene.sim.enemies) {
        if (!enemy.alive) continue;
        live.add(enemy.id);
        const { x, y, definition: d } = enemy;
        let display = scene.enemySprites.get(enemy.id);
        if (!display) {
            display = { sprite: scene.add.image(x, y, ENEMY_ART.key, d.id).setOrigin(.5, 1),
                label: scene.add.text(x, y, '', { fontFamily: 'Segoe UI, sans-serif', fontSize: '9px', color: '#fff1cf', stroke: '#1b2d2a', strokeThickness: 3 }).setOrigin(.5).setDepth(15) };
            scene.enemySprites.set(enemy.id, display);
        }
        const size = d.art.height * (enemy.sizeMultiplier ?? (enemy.generated ? .72 : 1));
        const flying = enemy.traits.includes('flying');
        const bob = scene.reducedMotion ? 0 : Math.sin(time / (flying ? 130 : 115) + enemy.id) * (flying ? 3 : 1.4);
        const phased = strongestStatus(enemy, 'damageReduction', 0, 'max') > 0;
        const dodging = hasStatus(enemy, 'dodging');
        const charging = enemy.abilityState.charge?.active > 0 || enemy.abilityState.sprint?.active > 0;
        const next = scene.sim.path.at(enemy.progress + 4);
        display.sprite.setPosition(x + (dodging && !scene.reducedMotion ? 9 : 0), y + 9 + bob - (flying ? 9 : 0))
            .setDisplaySize(size, size).setDepth(10.1 + y / 10000).setFlipX(next.x < x)
            .setAlpha(phased || dodging ? .5 : 1).setRotation(!scene.reducedMotion && charging ? .09 * Math.sin(time / 55) : 0)
            .setTint(enemy.hitFlash > 0 ? 0xfff2c2 : enemy.phase === 2 ? 0xd9bdff : enemy.phase === 3 ? 0xffb79b : 0xffffff)
            .setVisible(!enemy.serpent);
        g.fillStyle(0x152c28, .4).fillEllipse(x + 2, y + 8, Math.max(20, size * .65), 9);
        if (enemy.serpent) {
            g.lineStyle(6, 0x618d45, 1).lineBetween(x - 11, y + bob + 4, x, y - 1).lineBetween(x, y - 1, x + 8, y + bob - 5);
            g.fillStyle(0xdccf72).fillCircle(x + 8, y + bob - 6, 4);
        }
        if (charging) {
            g.lineStyle(1.5, 0xffe2b1, .65);
            for (let i = 0; i < 3; i++) g.lineBetween(x - 20 - i * 4, y - 8 + i * 7, x - 11 - i * 4, y - 10 + i * 7);
        }
        const selected = scene.ui.selectedEnemyId === enemy.id;
        if (selected) g.lineStyle(2, 0xffdf9d, .9).strokeEllipse(x, y + 7, enemy.radius * 2 + 16, 19);
        if (enemy.abilityFlash > 0) {
            const radius = 20 + (1 - enemy.abilityFlash / .6) * 25;
            g.lineStyle(1.5, 0xa6decd, enemy.abilityFlash).strokeCircle(x, y - 4, radius);
        }
        if (phased) g.lineStyle(1.5, 0xb9bbff, .7).strokeEllipse(x, y - size * .4, size * .7, size * .9);
        const width = d.boss ? 57 : 32, barY = y - size + 3 - (flying ? 8 : 0);
        g.fillStyle(0x172a28, .95).fillRoundedRect(x - width / 2 - 1, barY - 1, width + 2, enemy.shieldMax ? 10 : 6, 2);
        g.fillStyle(d.boss ? 0xe2ac76 : 0x9fd59f).fillRect(x - width / 2, barY, width * Math.max(0, enemy.hp / enemy.maxHP), 4);
        if (enemy.shieldMax) g.fillStyle(0x89d7ed).fillRect(x - width / 2, barY + 5, width * Math.max(0, enemy.shield / enemy.shieldMax), 3);
        const adaptive = enemy.abilityState.adaptive;
        const caption = adaptive?.resistance ? `${adaptive.type} ${Math.round(adaptive.resistance * 100)}%`
            : d.boss ? `${d.name} · ${enemy.phase === 1 ? 'I' : enemy.phase === 2 ? 'II' : 'III'}` : selected && enemy.abilityFlash > 0 ? enemy.lastAbility : '';
        display.label.setText(caption).setPosition(x, barY - 8).setVisible(!!caption);
    }
    for (const [id, display] of scene.enemySprites) if (!live.has(id)) {
        display.sprite.destroy(); display.label.destroy(); scene.enemySprites.delete(id);
    }
    for (const hero of scene.sim.towers) {
        if (hasStatus(hero, 'telegraph')) {
            g.lineStyle(2, 0xf0b36c, .9).strokeCircle(hero.x, hero.y, 29);
            g.lineBetween(hero.x - 8, hero.y - 40, hero.x + 8, hero.y - 24).lineBetween(hero.x + 8, hero.y - 40, hero.x - 8, hero.y - 24);
        }
        if (hasStatus(hero, 'stunned')) {
            g.fillStyle(0xc1cbd1, .28).fillEllipse(hero.x, hero.y - 30, 42, 70);
            g.lineStyle(2, 0xe6edf3, .9).strokeCircle(hero.x, hero.y - 72, 8);
        } else if (strongestStatus(hero, 'attackSpeedMultiplier') < 1 || strongestStatus(hero, 'damageMultiplier') < 1) {
            g.lineStyle(2, 0xc49cdd, .8).strokeEllipse(hero.x, hero.y + 8, 39, 18);
        }
    }
}
