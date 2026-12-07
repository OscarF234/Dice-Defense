import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { MAP } from '../game/config.js';
import { Simulation } from '../game/systems/Simulation.js';
import { installEnemySystem } from '../enemySystem.js';
import { installSolarSkills } from '../solarSkills.js';
import { installScrollProgression } from '../scrollProgression.js';
import { DICE_CATALOG } from './diceDefinitions.js';
import { installDiceAbilities } from './diceAbilities.js';
import { smoothRoadPolygon } from './route.js';

registerHooks({ load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    return next(url, context);
} });
const { installChessGrid } = await import('../chessGridPlacement.js');
const { installResponsiveBattlefield } = await import('../responsiveBattlefield.js');

const originalMap = structuredClone(MAP);
function setup(values = new Map()) {
    Object.assign(MAP, structuredClone(originalMap));
    globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const sim = new Simulation(), camera = { setZoom() { return this; }, centerOn() { return this; } };
    const scene = { sim, ui: { text() {}, render() {}, root: { querySelector: () => ({ clientWidth: 1920, clientHeight: 790 }) } },
        scale: { width: 1920, height: 790 }, cameras: { main: camera } };
    installResponsiveBattlefield(scene); installChessGrid(scene, { presentation: false });
    installEnemySystem(scene); installSolarSkills(scene); installDiceAbilities(scene); installScrollProgression(scene);
    return { scene, sim, values };
}
function deploy(sim, id) {
    const tile = sim.gridTiles.find(t => !sim.towers.some(h => h.slotId === t.id));
    if (!tile.unlocked) assert.equal(sim.unlockTile(tile.id), true);
    const hero = sim.deployHero(tile.x, tile.y, id);
    assert.ok(hero, `${id} deploys`);
    return hero;
}
function foe(sim, x = 350, y = 350) {
    const enemy = sim.spawnEnemy('slime', sim.enemies.length);
    Object.assign(enemy, { x, y, maxHP: 10000, hp: 10000, shield: 0 });
    return enemy;
}
function strike(sim, hero, enemy, burst = false) {
    return sim.impact({ sourceHeroId: hero.id, damageType: hero.definition.damageType, target: enemy, stats: hero.stats(), burst });
}

test('earned-ticket draw has transparent equal odds, no duplicates and no extra charge after completion', () => {
    const { sim } = setup(); sim.summonScrolls = 8;
    const seen = [];
    for (let i = 0; i < DICE_CATALOG.length; i++) seen.push(sim.summonRandomHero(() => i % 2 ? .999 : 0).id);
    assert.equal(new Set(seen).size, 7);
    assert.deepEqual(new Set(seen), new Set(DICE_CATALOG.map(d => d.id)));
    assert.equal(sim.summonScrolls, 1);
    assert.equal(sim.summonRandomHero(() => 0), null);
    assert.equal(sim.summonScrolls, 1);
});

test('seven dice deploy once each and their abilities, chips and roster survive reload', () => {
    const values = new Map(), { sim, scene } = setup(values);
    sim.economy.gold = 100000; sim.summonScrolls = 7;
    for (const die of DICE_CATALOG) assert.ok(sim.summonRandomHero(() => 0));
    const heroes = DICE_CATALOG.map(die => deploy(sim, die.id));
    assert.equal(new Set(heroes.map(h => h.definition.id)).size, 7);
    assert.equal(sim.deployHero(heroes[0].x, heroes[0].y, heroes[0].definition.id), null);
    const ice = heroes.find(h => h.definition.id === 'ice');
    assert.equal(scene.diceAbilities.buy(ice), true); assert.equal(scene.diceAbilities.buy(ice), true);
    scene.persist();
    const restored = setup(values);
    assert.equal(restored.sim.towers.length, 7);
    assert.equal(restored.sim.towers.find(h => h.definition.id === 'ice').diceSkills.tier, 2);
    assert.equal(restored.sim.summonedHeroIds.length, 7);
    assert.equal(restored.sim.summonScrolls, 0);
});

test('ice, storm and venom effects use the combat pipeline and expire or chain correctly', () => {
    const { sim } = setup(); sim.economy.gold = 100000; sim.summonedHeroIds = ['ice', 'storm', 'venom'];
    const ice = deploy(sim, 'ice'), storm = deploy(sim, 'storm'), venom = deploy(sim, 'venom');
    const a = foe(sim, 350, 350), b = foe(sim, 380, 350), c = foe(sim, 410, 350);
    assert.equal(strike(sim, ice, a).hit, true);
    assert.ok(a.statuses.size);
    assert.ok(a.hp < a.maxHP);
    const previous = [b.hp, c.hp]; strike(sim, storm, a);
    assert.ok(b.hp < previous[0] && c.hp < previous[1]);
    strike(sim, venom, a); strike(sim, venom, a);
    assert.equal(a.dicePoisons.get(venom.id).stacks, 2);
    sim.phase = 'combat'; sim.step(.05);
    assert.ok(a.dicePoisons.get(venom.id).remaining < 3);
});

test('heart aura refreshes without stacking and can be refunded between pushes', () => {
    const { sim, scene } = setup(); sim.economy.gold = 100000; sim.summonedHeroIds = ['support', 'ice'];
    const heart = deploy(sim, 'support'), ice = deploy(sim, 'ice');
    Object.assign(heart, { x: 300, y: 300 }); Object.assign(ice, { x: 330, y: 300 });
    const base = ice.stats().attacksPerSecond;
    sim.phase = 'combat'; sim.step(.05); const buffed = ice.stats().attacksPerSecond;
    assert.ok(buffed > base);
    for (let i = 0; i < 20; i++) sim.step(.05);
    assert.equal(ice.stats().attacksPerSecond, buffed);
    sim.phase = 'ready';
    assert.equal(scene.diceAbilities.buy(heart), true);
    const before = sim.economy.gold;
    assert.equal(scene.diceAbilities.respec(heart), true);
    assert.equal(sim.economy.gold, before + 75);
    Object.assign(heart, { x: 1000, y: 300 }); sim.phase = 'combat'; sim.step(.05);
    assert.equal(ice.stats().attacksPerSecond, base);
});

test('route edging stays a constant distance from the existing centerline', () => {
    const { sim } = setup(), path = sim.path, polygon = smoothRoadPolygon(path, 24, 4);
    const half = polygon.length / 2;
    for (let i = 0; i < half; i += 8) {
        const center = path.at(i * path.length / (half - 1));
        assert.ok(Math.abs(Math.hypot(polygon[i].x - center.x, polygon[i].y - center.y) - 24) < .1);
    }
});
