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
import { installCasinoEquipment } from '../casino/equipment.js';
import { installEquipmentUI } from '../casino/equipmentUI.js';

export default function StartGame() {
    const scene = new MainGame();
    scene.prepare();
    installResponsiveBattlefield(scene);
    installChessGrid(scene, { renderTiles: false, continuousPush: true });
    installEnemySystem(scene);
    installSolarSkills(scene);
    installDiceAbilities(scene);
    installScrollProgression(scene);
    installSolarSkillUI(scene);
    installSummoningUI(scene);
    installEnemyPresentation(scene, { rendering: false });
    installBackgroundProgress(scene);
    installCasinoPresentation(scene);
    installCasinoEquipment(scene);
    installEquipmentUI(scene);
    const host = document.getElementById('game-container');
    return new Game({
        type: AUTO, parent: host,
        width: host.clientWidth, height: host.clientHeight,
        backgroundColor: '#10152e', antialias: true, pixelArt: false,
        scale: { mode: Scale.RESIZE, expandParent: false },
        scene: [scene]
    });
}
