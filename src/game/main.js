import { installAttackWeapons } from '../casino/attackWeapons.js';
import { installWeaponUI } from '../casino/weaponPresentation.js';
import { AUTO, Game, Scale } from 'phaser';
import { Game as MainGame } from './scenes/Game.js';
import { installChessGrid } from '../chessGridPlacement.js';
import { installSolarSkills } from '../solarSkills.js';
import { installSolarSkillUI } from '../solarSkillUI.js';
import { installScrollProgression } from '../scrollProgression.js';
import { installSummoningUI } from '../summoningUI.js';
import { installEnemySystem } from '../enemySystem.js';
import { installEnemyPresentation } from '../enemyPresentation.js';
import { installBackgroundProgress } from '../backgroundProgress.js';
import { installResponsiveBattlefield } from '../responsiveBattlefield.js';
import { installCasinoPresentation } from '../casino/index.js';
import { installDiceAbilities } from '../casino/diceAbilities.js';
import { installRosterAbilities } from '../casino/rosterAbilities.js';
import { installSupportTargets } from '../casino/supportTargets.js';
import { installCasinoEquipment } from '../casino/equipment.js';
import { installCasinoCriticals } from '../casino/criticals.js';
import { installEquipmentUI } from '../casino/equipmentUI.js';
import { installGearProgression } from '../casino/gear.js';
import { installGearUI } from '../casino/gearUI.js';
import { installSaveUI } from '../casino/saveUI.js';
import { applyCasinoBalance, applyCasinoTileBalance } from '../casino/balance.js';
import { installBlackChips } from '../casino/blackChips.js';
import { installCodexUI } from '../casino/codexUI.js';
import '../casino/arcadeVisuals.css';

export default function StartGame() {
    applyCasinoBalance();
    const scene = new MainGame();
    scene.prepare();
    installResponsiveBattlefield(scene);
    installChessGrid(scene, { renderTiles: false, continuousPush: true });
    applyCasinoTileBalance(scene.sim);
    installEnemySystem(scene);
    installBlackChips(scene);
    installSupportTargets(scene);
    installSolarSkills(scene);
    installDiceAbilities(scene);
    installRosterAbilities(scene);
    installScrollProgression(scene);
    installSolarSkillUI(scene);
    installSummoningUI(scene);
    installEnemyPresentation(scene, { rendering: false });
    installBackgroundProgress(scene);
    installCasinoPresentation(scene);
    installCasinoEquipment(scene);
    installCasinoCriticals(scene);
    installAttackWeapons(scene);
    installGearProgression(scene);
    installEquipmentUI(scene);
    installWeaponUI(scene);
    installGearUI(scene);
    installSaveUI(scene);
    scene.codexUI = installCodexUI(scene);
    const host = document.getElementById('game-container');
    const game = new Game({
        type: AUTO, parent: host,
        width: host.clientWidth, height: host.clientHeight,
        backgroundColor: '#100d0f', antialias: true, pixelArt: false,
        scale: { mode: Scale.RESIZE, expandParent: false },
        scene: [scene]
    });
    if (import.meta.env.DEV) window.PHASER_GAME = game;
    return game;
}
