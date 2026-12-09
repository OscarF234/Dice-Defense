import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { GAME, MAP } from '../game/config.js';
import { Simulation } from '../game/systems/Simulation.js';
import { Path } from '../game/core/Path.js';
import { mapForBattlefieldLayout } from '../battlefieldLayout.js';
import { createChessGrid, selectPlaySpots } from '../chessGrid.js';
import { installEnemySystem } from '../enemySystem.js';
import { installSolarSkills } from '../solarSkills.js';
import { installScrollProgression } from '../scrollProgression.js';
import { installBlackChips } from './blackChips.js';
import { installDiceAbilities } from './diceAbilities.js';
import { installRosterAbilities } from './rosterAbilities.js';
import { installCasinoEquipment } from './equipment.js';
import { installAttackWeapons } from './attackWeapons.js';
import { installGearProgression } from './gear.js';
import { levelInvestment } from './rosterMigration.js';
import { validateImportedSave, exportSaveText } from './saveTools.js';

registerHooks({ load(url, context, next) { return url.endsWith('.css') ? { format:'module', source:'', shortCircuit:true } : next(url, context); } });
const { installChessGrid } = await import('../chessGridPlacement.js');
const original = structuredClone(MAP);
function restore() { for (const key of Object.keys(MAP)) delete MAP[key]; Object.assign(MAP, structuredClone(original)); }
function boot(values) {
    restore(); const layout = { version: 4, pixelWidth: 1920, pixelHeight: 820 };
    globalThis.localStorage = { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v) };
    Object.assign(MAP, mapForBattlefieldLayout(layout));
    const sim = new Simulation(), scene = { sim, battlefieldLayout: layout, ui: { text() {}, render() {} } };
    installChessGrid(scene, { presentation:false }); installEnemySystem(scene); installBlackChips(scene);
    installSolarSkills(scene); installDiceAbilities(scene); installRosterAbilities(scene); installScrollProgression(scene);
    installCasinoEquipment(scene); installAttackWeapons(scene); installGearProgression(scene);
    return { sim, scene };
}
test('a real old-route save migrates slots, retired deployed and benched investments, currency, gear and wave credits', () => {
    try {
        const oldLayout = { version:2, pixelWidth:1920, pixelHeight:820 };
        const oldTiles = selectPlaySpots(createChessGrid(new Path(mapForBattlefieldLayout(oldLayout)),64));
        const tower = (id,heroId,level,index) => ({ id,heroId,level,slotId:oldTiles[index].id,x:oldTiles[index].x,y:oldTiles[index].y });
        const old = { version:GAME.saveVersion,mapId:MAP.id,gridVersion:1,battlefieldLayout:oldLayout,
            gold:1000,goldChips:23,blackChips:9,credits:{80:[0,1,2]},
            progression:{highestCleared:80,highestReached:81,mode:'farm',farmWave:70},unlockedTiles:oldTiles.slice(0,8).map(t=>t.id),
            towers:[tower(1,'hyperion',20,0),{...tower(2,'roster-flame-dragon',45,1),diceSkills:{tier:1},diceBlackPaid:[0],equipment:{weapon:3,ownedWeapons:[0,3],weaponTier:3}}],
            storedDice:{'roster-thunder-dragon':{heroId:'roster-thunder-dragon',level:38,diceSkills:{tier:2},diceBlackPaid:[0,1]}},
            summonedHeroIds:['roster-flame-dragon','roster-thunder-dragon'],summonScrolls:4 };
        const values = new Map([[`${GAME.saveKey}.buildable-altars`,JSON.stringify(old)]]);
        const {sim,scene} = boot(values);
        assert.equal(sim.altars.length,8); assert.equal(sim.towers.length,1);
        assert.equal(sim.towers[0].definition.id,'hyperion'); assert.equal(sim.towers[0].level,45);
        assert.equal(sim.economy.gold,1000+levelInvestment(20)); assert.equal(sim.economy.goldChips,23);
        assert.equal(sim.economy.blackChips,27); // 9 + 4 (Flame Dragon) + 4 + 10 (Thunder Dragon).
        assert.equal(sim.progression.highestCleared,80); assert.equal(sim.progression.farmWave,70);
        assert.deepEqual(sim.economy.credits[80],[0,1,2]);
        assert.equal(sim.storedDice.get('roster-lightning').level,38);
        assert.equal(sim.gearInventory.weapons['three-kind'][2],1);
        assert.equal(validateImportedSave(exportSaveText(old),sim.gridTiles).ok,true,'old-route imports pass validation');
        scene.persist(); const first = sim.snapshot();
        assert.equal(Object.keys(first.rosterArchive).length,2);
        assert.equal(validateImportedSave(exportSaveText(first),sim.gridTiles).ok,true);
        const second = boot(values).sim;
        assert.equal(second.economy.gold,first.gold); assert.equal(second.economy.blackChips,first.blackChips);
        assert.equal(second.towers[0].level,45);
    } finally { restore(); }
});

test('the previous 64px grid migrates all 16 purchased tiles and keeps deployed and benched dice investments', () => {
    try {
        restore();
        const oldLayout={version:3,pixelWidth:1920,pixelHeight:820};
        const path=new Path(mapForBattlefieldLayout(oldLayout));
        const oldTiles=selectPlaySpots(createChessGrid(path,64),16,path);
        const names=['hyperion','roster-frost','roster-lightning'];
        const old={version:GAME.saveVersion,mapId:MAP.id,gridVersion:1,rosterVersion:1,battlefieldLayout:oldLayout,
            gold:12345,goldChips:17,blackChips:23,credits:{70:[0,1,2]},
            progression:{highestCleared:70,highestReached:71,mode:'farm',farmWave:70},
            unlockedTiles:oldTiles.map(t=>t.id),summonScrolls:7,summonedHeroIds:[...names.slice(1),'roster-sniper'],
            storedDice:{'roster-sniper':{heroId:'roster-sniper',level:19,diceSkills:{tier:1}}},
            towers:names.map((heroId,i)=>({id:i+1,heroId,level:57-i,slotId:oldTiles[i+2].id,x:oldTiles[i+2].x,y:oldTiles[i+2].y,
                equipment:{weapon:i+1,ownedWeapons:[0,i+1]},diceSkills:{tier:2}}))};
        const values=new Map([[`${GAME.saveKey}.buildable-altars`,JSON.stringify(old)]]);
        const {sim,scene}=boot(values);
        assert.equal(sim.altars.length,16);assert.equal(sim.tileUnlockCost,490);
        assert.equal(sim.towers.length,3);assert.equal(sim.economy.gold,12345);
        assert.deepEqual(sim.towers.map(h=>h.level),[57,56,55]);
        for(const hero of sim.towers) {
            const tile=sim.gridTiles.find(t=>t.id===hero.slotId);assert.ok(tile.unlocked);
            assert.deepEqual([hero.x,hero.y],[tile.x,tile.y]);
        }
        assert.equal(sim.storedDice.get('roster-sniper').level,19);
        assert.equal(sim.economy.goldChips,17);assert.equal(sim.economy.blackChips,23);
        assert.deepEqual(sim.economy.credits[70],[0,1,2]);assert.equal(sim.progression.farmWave,70);
        assert.equal(validateImportedSave(exportSaveText(old),sim.gridTiles).ok,true);
        scene.persist();const saved=sim.snapshot();assert.equal(saved.gridTileSize,96);
        assert.equal(saved.battlefieldLayout.version,4);
        const again=boot(values).sim;
        assert.deepEqual(again.snapshot().unlockedTiles,saved.unlockedTiles);
        assert.deepEqual(again.towers.map(h=>[h.slotId,h.level]),sim.towers.map(h=>[h.slotId,h.level]));
        assert.equal(again.economy.gold,12345);
    } finally { restore(); }
});
