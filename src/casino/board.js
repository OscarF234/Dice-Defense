import { MAP } from '../game/config.js';
import { GRID_RULES, gridTileAt } from '../chessGrid.js';
import { smoothRoadPolygon as roadPolygon } from './route.js';
import { CASINO_STYLE as C } from './config.js';

function canvas(scene, key, width, height, paint) {
    if (scene.textures.exists(key)) return scene.textures.get(key);
    const texture = scene.textures.createCanvas(key, width, height);
    paint(texture.getContext()); texture.refresh(); return texture;
}
export function createBoardMaterials(scene) {
    canvas(scene, 'casino-backdrop', 256, 256, ctx => {
        ctx.fillStyle = '#100d0f'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#262023'; ctx.lineWidth = 1;
        for (let y = -256; y < 512; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + 256); ctx.stroke(); }
        ctx.fillStyle = '#332c30'; ctx.font = '22px Georgia'; ctx.textAlign = 'center';
        ['♠', '♥', '♣', '♦'].forEach((s, i) => ctx.fillText(s, 32 + i % 2 * 128, 55 + Math.floor(i / 2) * 128));
    });
    for (const unlocked of [false, true]) {
        const texture = canvas(scene, unlocked ? 'casino-tile-open' : 'casino-tile-locked', 256, 128, ctx => {
            for (let i = 0; i < 2; i++) {
                const x = i * 128;
                const grad = ctx.createLinearGradient(x, 0, x + 38, 128);
                grad.addColorStop(0, unlocked ? (i ? '#eeeeef' : '#d6d5d7') : (i ? '#282427' : '#332d30'));
                grad.addColorStop(1, unlocked ? (i ? '#c8c7ca' : '#aaa9ad') : (i ? '#191618' : '#211c1f'));
                ctx.fillStyle = '#110e10'; ctx.beginPath(); ctx.roundRect(x + 2, 2, 124, 124, 13); ctx.fill();
                ctx.fillStyle = grad; ctx.beginPath(); ctx.roundRect(x + 4, 3, 120, 118, 11); ctx.fill();
                ctx.strokeStyle = unlocked ? '#ffffff75' : '#e8e6e720'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(x + 16, 6); ctx.lineTo(x + 112, 6); ctx.stroke();
                ctx.fillStyle = unlocked ? '#85262d18' : '#e8e6e710'; ctx.font = '46px Georgia'; ctx.textAlign = 'center';
                ctx.fillText(i ? '♠' : '♦', x + 64, 83);
                if (unlocked) { ctx.strokeStyle = '#a52c35'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 5, 4, 118, 116, 10); ctx.stroke(); }
            }
        });
        if (!texture.has('light')) { texture.add('light', 0, 0, 0, 128, 128); texture.add('dark', 0, 128, 0, 128, 128); }
    }
}
export function createCasinoFloor(scene, { tileDepth = -40, selectionDepth = -31 } = {}) {
    createBoardMaterials(scene);
    scene.casinoSelection = scene.add.graphics().setDepth(selectionDepth);
    scene.casinoFloor = scene.sim.gridTiles.map(tile => scene.add.image(tile.x, tile.y,
        tile.unlocked ? 'casino-tile-open' : 'casino-tile-locked', (tile.row + tile.column) % 2 ? 'dark' : 'light')
        .setDisplaySize(GRID_RULES.tileSize - 1, GRID_RULES.tileSize - 1).setDepth(tileDepth));
}
export function drawCasinoMap(scene) {
    createBoardMaterials(scene);
    scene.cameras.main.setBackgroundColor('#100d0f');
    scene.add.tileSprite(-1600, -1000, 4480, 2640, 'casino-backdrop').setOrigin(0).setDepth(-60);
    scene.casinoBoard = scene.add.graphics().setDepth(-48);
    scene.casinoRoute = scene.add.graphics().setDepth(-30);
    createCasinoFloor(scene);
    scene.casinoEntry = scene.add.text(0, 0, 'IN', { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: '#ffffff', stroke: '#6f235d', strokeThickness: 2 }).setOrigin(.5).setDepth(-27);
    redrawCasinoRoute(scene);
    scene.casinoRevision = -1;
}
export function redrawCasinoRoute(scene) {
    if (!scene.casinoRoute) return;
    const board = scene.casinoBoard, g = scene.casinoRoute;
    board.clear();
    board.fillStyle(0x080708, .82).fillRoundedRect(-22, 66, 1324, 606, 32);
    board.fillStyle(C.ink).fillRoundedRect(-22, 47, 1324, 610, 32);
    board.lineStyle(5, C.gold, 1).strokeRoundedRect(-18, 50, 1316, 602, 28);
    board.fillStyle(C.felt).fillRoundedRect(-13, 55, 1306, 590, 24);
    board.lineStyle(2, 0xb4aeb0, .2).strokeRoundedRect(-10, 58, 1300, 584, 22);
    g.clear();
    for (const [width, color] of [[58, C.ink], [51, 0x76242b], [46, 0xb7b4b5], [41, C.route]]) g.fillStyle(color).fillPoints(roadPolygon(scene.sim.path, width / 2), true);
    for (let d = 95; d < scene.sim.path.length - 40; d += 148) {
        const p = scene.sim.path.at(d), q = scene.sim.path.at(d + 3), a = Math.atan2(q.y - p.y, q.x - p.x);
        const point = (x, y) => ({ x: p.x + Math.cos(a) * x - Math.sin(a) * y, y: p.y + Math.sin(a) * x + Math.cos(a) * y });
        const points = [point(5, 0), point(-3, -4), point(-3, 4)];
        g.fillStyle(0x6f2027, .75).fillPoints(points, true);
    }
    const p = MAP.portal;
    g.fillStyle(C.ink).fillCircle(p.x, p.y, 28);
    g.fillStyle(0x8e1e29).fillCircle(p.x, p.y, 23);
    g.lineStyle(3, 0xe54853).strokeCircle(p.x, p.y, 18);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.lineStyle(4, 0xf2edef).lineBetween(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20, p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24); }
    scene.casinoEntry.setPosition(p.x, p.y);
}
export function paintCasinoFloor(scene, time) {
    if (!scene.casinoSelection) return;
    if (scene.casinoRevision !== scene.sim.gridRevision) {
        scene.casinoRevision = scene.sim.gridRevision;
        scene.sim.gridTiles.forEach((tile, i) => scene.casinoFloor[i].setTexture(tile.unlocked ? 'casino-tile-open' : 'casino-tile-locked', (tile.row + tile.column) % 2 ? 'dark' : 'light'));
    }
    const g = scene.casinoSelection; g.clear();
    const hero = scene.sim.towers.find(h => h.id === scene.ui.selectedId);
    const selected = scene.sim.gridTiles.find(t => t.id === (hero?.slotId ?? scene.ui.selectedSpotId));
    const hovered = scene.previewPoint && gridTileAt(scene.sim.gridTiles, scene.previewPoint.x, scene.previewPoint.y);
    for (const tile of new Set([selected, hovered].filter(Boolean))) {
        const pulse = scene.reducedMotion ? .7 : .65 + Math.sin(time / 480) * .18;
        g.lineStyle(6, tile.unlocked ? C.gold : C.mint, .12).strokeRoundedRect(tile.x - 29, tile.y - 29, 58, 58, 7);
        g.lineStyle(2, tile.unlocked ? C.gold : C.mint, pulse).strokeRoundedRect(tile.x - 29, tile.y - 29, 58, 58, 7);
    }
}
