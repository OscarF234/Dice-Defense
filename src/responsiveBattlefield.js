import { MAP } from './game/config.js';
import { Path } from './game/core/Path.js';
import { ALTAR_RULES } from './buildableAltars.js';
import { BATTLEFIELD_LAYOUT, layoutMetrics, mapForBattlefieldLayout, transformBattlefieldPoint, relocateAltars } from './battlefieldLayout.js';
import { drawMeadowRoute, updateMeadowScenery, fitMeadowGround } from './meadowV2/Battlefield.js';

export function installResponsiveBattlefield(scene) {
    const sim = scene.sim;
    let layout = sim.restoredBattlefieldLayout ?? null;
    function fit(width, height) {
        if (!(width > 0 && height > 0)) return;
        const next = { version: BATTLEFIELD_LAYOUT.version, pixelWidth: width, pixelHeight: height };
        if (layout?.version !== next.version || layout?.pixelWidth !== width || layout?.pixelHeight !== height || !MAP.hideSanctuary) {
            const previousLength = sim.path.length;
            const config = mapForBattlefieldLayout(next), geometry = new Path(config);
            const altars = sim.gridTiles ? sim.altars : relocateAltars(sim.altars ?? [], geometry, layout, next, ALTAR_RULES.radius);
            for (const hero of sim.towers) {
                const altar = altars.find(a => a.id === hero.slotId);
                Object.assign(hero, altar ? { x: altar.x, y: altar.y } : transformBattlefieldPoint(hero, layout, next));
                const runtime = hero.solarRuntime;
                const ratio = geometry.length / previousLength;
                if (runtime?.chariot) {
                    for (const key of ['progress', 'end', 'nextTrail']) runtime.chariot[key] *= ratio;
                }
                for (const trail of runtime?.trails ?? []) trail.progress *= ratio;
            }
            for (const enemy of sim.enemies) {
                enemy.progress = enemy.progress / previousLength * geometry.length;
                Object.assign(enemy, geometry.at(enemy.progress));
            }
            for (const projectile of sim.projectiles) Object.assign(projectile, transformBattlefieldPoint(projectile, layout, next));
            sim.altars = altars;
            // Keep the Path instance: the altar placement extension binds its
            // hit/clearance methods to this object.
            Object.assign(MAP, { width: config.width, height: config.height, points: config.points, curve: config.curve,
                pathWidth: config.pathWidth, portal: config.portal, sanctuary: config.sanctuary, blocked: config.blocked, hideSanctuary: true });
            Object.assign(sim.path, { config: MAP, points: geometry.points, segments: geometry.segments, length: geometry.length });
            layout = next;
            scene.battlefieldLayout = next;
            for (const altar of altars) scene.altarSprites?.get(altar.id)?.setPosition(altar.x, altar.y + 4);
            drawMeadowRoute(scene);
            updateMeadowScenery(scene);
        }
        const m = layoutMetrics(next);
        scene.cameras?.main?.setZoom(m.zoom).centerOn(m.centerX, m.centerY);
        fitMeadowGround(scene);
        scene.previewPoint = null;
    }
    const host = scene.ui.root.querySelector('#game-container');
    fit(host.clientWidth, host.clientHeight);
    scene.fitBattlefield = function fitScreenFillingBattlefield() { fit(this.scale.width, this.scale.height); };
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => ({ ...snapshot(), battlefieldLayout: layout ? { ...layout } : null });
}
