import { AUTO, Game, Scale } from 'phaser';
import { Game as MainGame } from './scenes/Game.js';
import { installAltarPicker } from '../altarPicker.js';

export default function StartGame() {
    const scene = new MainGame();
    scene.prepare();
    installAltarPicker(scene);
    const host = document.getElementById('game-container');
    return new Game({
        type: AUTO, parent: host,
        width: host.clientWidth, height: host.clientHeight,
        backgroundColor: '#42663d', antialias: true, pixelArt: false,
        scale: { mode: Scale.RESIZE, expandParent: false },
        scene: [scene]
    });
}
