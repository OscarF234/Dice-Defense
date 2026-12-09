import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { MAP, GAME } from '../game/config.js';
import { Simulation } from '../game/systems/Simulation.js';
import { installEnemySystem } from '../enemySystem.js';
import { installSolarSkills } from '../solarSkills.js';
import { installScrollProgression } from '../scrollProgression.js';
import { installDiceAbilities } from './diceAbilities.js';
import { installRosterAbilities } from './rosterAbilities.js';
import { installCasinoEquipment } from './equipment.js';
import { installGearProgression } from './gear.js';
import { installBlackChips, diceSkillCost } from './blackChips.js';
import { applyCasinoBalance } from './balance.js';
import { captureDiceProgress } from './diceProgress.js';
import { exportSaveText, validateImportedSave } from './saveTools.js';
import { addStatus } from '../game/combat/statuses.js';
import { installSupportTargets } from './supportTargets.js';

registerHooks({ load(url, context, next) {
    return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context);
} });
const { installChessGrid } = await import('../chessGridPlacement.js');
const original = structuredClone(MAP);
function restoreMap() { for (const key of Object.keys(MAP)) delete MAP[key]; Object.assign(MAP, structuredClone(original)); }
function setup(values = new Map()) {
    restoreMap(); applyCasinoBalance();
    globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const sim = new Simulation(), scene = { sim, ui: { text() {}, render() {} } };
    installChessGrid(scene, { presentation: false, continuousPush: true });
    installEnemySystem(scene); installBlackChips(scene); installSupportTargets(scene); installSolarSkills(scene);
    installDiceAbilities(scene); installRosterAbilities(scene); installScrollProgression(scene);
    installCasinoEquipment(scene); installGearProgression(scene);
    return { scene, sim, values };
}
function fund(sim) {
    sim.economy.gold = 1e12; sim.economy.goldChips = 100; sim.economy.blackChips = 10000;
    for (const tile of sim.gridTiles.slice(0, 4)) if (!tile.unlocked) sim.unlockTile(tile.id);
}
function deploy(sim, heroId = 'hyperion', index = 0) {
    if (heroId !== 'hyperion' && !sim.summonedHeroIds.includes(heroId)) sim.summonedHeroIds.push(heroId);
    const tile = sim.gridTiles[index]; return sim.deployHero(tile.x, tile.y, heroId);
}
function equip(sim, hero) {
    sim.gearInventory.weapons['royal-flush'][0] = 2;
    assert.equal(sim.mergeGear('weapons', 'royal-flush', 1), true);
    assert.equal(sim.equipGear(hero.id, 'weapons', 'royal-flush'), true);
    assert.equal(sim.buySymbolRune(hero.id, 'seven'), true);
    assert.equal(sim.buySymbolRune(hero.id, 'star'), true);
}

test('removing and replacing Fire preserves levels, evolution, loadout and refund records', () => {
    try {
        const { sim, scene } = setup(); fund(sim);
        const fire = deploy(sim); fire.level = 55;
        for (const id of ['sunscorch', 'awakening', 'firstLight']) assert.equal(scene.solarSkills.buy(fire, id), true);
        equip(sim, fire);
        const progress = captureDiceProgress(fire), gold = sim.economy.gold, black = sim.economy.blackChips;
        assert.equal(sim.removeHero(fire.id), fire);
        assert.deepEqual(sim.storedDice.get('hyperion'), progress);
        assert.equal(scene.solarSkills.buy(fire, 'radiantBlessing'), false, 'removed objects cannot buy skills');
        assert.equal(scene.solarSkills.respec(fire), false, 'removed objects cannot refund skills');
        const placed = deploy(sim, 'hyperion', 1);
        assert.notEqual(placed.id, fire.id);
        assert.deepEqual(captureDiceProgress(placed), progress);
        assert.equal(sim.storedDice.has('hyperion'), false);
        assert.equal(sim.economy.gold, gold); assert.equal(sim.economy.blackChips, black);
        assert.equal(scene.solarSkills.respec(placed), true);
        const refunded = sim.economy.blackChips;
        sim.removeHero(placed.id);
        const again = deploy(sim);
        assert.equal(again.level, 55);
        assert.equal(again.solarSkills.branch, null);
        assert.equal(scene.solarSkills.respec(again), false);
        assert.equal(sim.economy.blackChips, refunded, 'respec cannot be refunded twice after removal');
    } finally { restoreMap(); }
});

test('tile occupancy checks catch stale slot IDs and swaps keep snapped tiles unique', () => {
    try {
        const { sim } = setup(); fund(sim);
        const fire = deploy(sim, 'hyperion', 0), ice = deploy(sim, 'ice', 1);
        const [first, second, third] = sim.gridTiles;

        // A stale slot ID must not make a visually occupied square look empty.
        ice.x = first.x; ice.y = first.y;
        sim.summonedHeroIds.push('storm');
        assert.equal(sim.deployHero(first.x, first.y, 'storm'), null);

        // Moving onto a die snapped to its coordinates should swap both slots.
        ice.x = second.x; ice.y = second.y; ice.slotId = -1;
        assert.equal(sim.move(fire.id, second.x, second.y), true);
        assert.equal(fire.slotId, second.id);
        assert.equal(ice.slotId, first.id);
        assert.equal(sim.towers.filter(hero => hero.slotId === first.id).length, 1);
        assert.equal(sim.towers.filter(hero => hero.slotId === second.id).length, 1);
        assert.equal(third.unlocked, true);
    } finally { restoreMap(); }
});

test('off-board numbered dice keep skills, equipment and levels across save, import and reload', () => {
    try {
        const { sim, scene, values } = setup(); fund(sim);
        const hero = deploy(sim, 'roster-thunder-dragon'); hero.level = 50;
        for (let tier = 0; tier < 3; tier++) assert.equal(scene.diceAbilities.buy(hero), true);
        equip(sim, hero);
        const progress = captureDiceProgress(hero);
        sim.removeHero(hero.id); scene.persist();
        const save = sim.snapshot();
        assert.deepEqual(save.storedDice['roster-thunder-dragon'], progress);
        assert.equal(validateImportedSave(exportSaveText(save), sim.gridTiles).ok, true);
        const broken = structuredClone(save); broken.storedDice['roster-thunder-dragon'].level = -1;
        assert.equal(validateImportedSave(exportSaveText(broken), sim.gridTiles).ok, false);
        const restored = setup(values);
        assert.equal(restored.sim.towers.length, 0);
        const placed = deploy(restored.sim, 'roster-thunder-dragon', 1);
        assert.deepEqual(captureDiceProgress(placed), progress);
        assert.equal(placed.equipment.weaponTier, 2);
        assert.ok(placed.stats().critChance > .05);
        const black = restored.sim.economy.blackChips;
        const refund = [0, 1, 2].reduce((sum, i) => sum + diceSkillCost(placed, i), 0);
        assert.equal(restored.scene.diceAbilities.respec(placed), true);
        assert.equal(restored.sim.economy.blackChips, black + refund);
        restored.sim.removeHero(placed.id);
        const again = deploy(restored.sim, 'roster-thunder-dragon');
        assert.equal(again.diceSkills.tier, 0);
        assert.equal(restored.scene.diceAbilities.respec(again), false);
    } finally { restoreMap(); }
});

test('removal immediately clears sourced effects and projectiles without harming other dice', () => {
    try {
        const { sim } = setup(); fund(sim);
        const source = deploy(sim, 'roster-mushroom'), ally = deploy(sim, 'hyperion', 1);
        const enemy = sim.spawnEnemy('chipling', 0);
        Object.assign(enemy, { hp: 1e8, maxHP: 1e8, x: source.x + 20, y: source.y, abilitiesDisabled: true });
        sim.impact({ sourceHeroId: source.id, target: enemy, stats: source.stats(), burst: false, rosterRoll: 3 });
        enemy.solarBurns = new Map([[source.id, {}]]); enemy.solarIllumination = new Map([[source.id, 3]]);
        enemy.dicePoisons = new Map([[source.id, {}]]); enemy.diceMagnetCooldowns = new Map([[source.id, 5]]);
        addStatus(ally, 'removed-aura', { diceSource: source.id, diceHaste: 1.5, remaining: 5 });
        addStatus(ally, 'other-aura', { diceSource: ally.id, dicePower: 1.2, remaining: 5 });
        sim.projectiles = [{ sourceHeroId: source.id }, { sourceHeroId: ally.id }];
        sim.removeHero(source.id);
        assert.deepEqual(sim.projectiles, [{ sourceHeroId: ally.id }]);
        assert.equal(ally.statuses.has('removed-aura'), false); assert.equal(ally.statuses.has('other-aura'), true);
        for (const key of ['solarBurns', 'solarIllumination', 'dicePoisons', 'diceMagnetCooldowns']) assert.equal(enemy[key].size, 0);
        sim.projectiles = []; ally.cooldown = 1e6;
        sim.phase = 'combat'; sim.waves.update = () => {}; sim.waves.complete = () => false;
        enemy.update = () => {}; const hp = enemy.hp;
        sim.step(.05); assert.equal(enemy.hp, hp, 'removed poison zones cannot keep dealing damage');
    } finally { restoreMap(); }
});

test('removing the last die stops the wave without clearing progression or renewing kill credits', () => {
    try {
        const { sim } = setup(); fund(sim);
        const hero = deploy(sim); hero.level = 18;
        sim.progression.highestCleared = 20; sim.progression.highestReached = 21;
        sim.switchMode('farm', 15); sim.startWave();
        sim.economy.credits[15] = [0, 1];
        sim.removeHero(hero.id);
        assert.equal(sim.phase, 'ready'); assert.equal(sim.enemies.length, 0);
        sim.update(10);
        assert.equal(sim.progression.highestCleared, 20); assert.equal(sim.progression.farmWave, 15);
        assert.deepEqual(sim.economy.credits[15], [0, 1]);
        assert.equal(sim.removeHero(hero.id), null);
        assert.equal(deploy(sim).level, 18);
    } finally { restoreMap(); }
});

test('a damaged companion save does not discard a valid fallback with stored dice', () => {
    try {
        const { sim, scene, values } = setup(); fund(sim);
        const hero = deploy(sim); hero.level = 27;
        sim.removeHero(hero.id); scene.persist();
        values.set(`${GAME.saveKey}.buildable-altars`, '{damaged');
        const restored = setup(values);
        assert.equal(deploy(restored.sim).level, 27);
    } finally { restoreMap(); }
});
