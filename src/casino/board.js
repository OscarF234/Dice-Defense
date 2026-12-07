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
        ctx.fillStyle = '#111830'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#1b2443'; ctx.lineWidth = 1;
        for (let y = -256; y < 512; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + 256); ctx.stroke(); }
        ctx.fillStyle = '#242c49'; ctx.font = '22px Georgia'; ctx.textAlign = 'center';
        ['♠', '♥', '♣', '♦'].forEach((s, i) => ctx.fillText(s, 32 + i % 2 * 128, 55 + Math.floor(i / 2) * 128));
    });
    for (const unlocked of [false, true]) {
        const texture = canvas(scene, unlocked ? 'casino-tile-open' : 'casino-tile-locked', 256, 128, ctx => {
            for (let i = 0; i < 2; i++) {
                const x = i * 128;
                const grad = ctx.createLinearGradient(x, 0, x + 38, 128);
                grad.addColorStop(0, unlocked ? (i ? '#e4f6f5' : '#fbfff1') : (i ? '#2c606c' : '#326873'));
                grad.addColorStop(1, unlocked ? (i ? '#bddadf' : '#d0e7dc') : (i ? '#204754' : '#28535f'));
                ctx.fillStyle = '#0b2b40'; ctx.beginPath(); ctx.roundRect(x + 2, 2, 124, 124, 13); ctx.fill();
                ctx.fillStyle = grad; ctx.beginPath(); ctx.roundRect(x + 4, 3, 120, 118, 11); ctx.fill();
                ctx.strokeStyle = unlocked ? '#fffdf5a0' : '#8ce4df25'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(x + 16, 6); ctx.lineTo(x + 112, 6); ctx.stroke();
                ctx.fillStyle = unlocked ? '#3f8e9420' : '#8dc6cb20'; ctx.font = '46px Georgia'; ctx.textAlign = 'center';
                ctx.fillText(i ? '♠' : '♦', x + 64, 83);
                if (unlocked) { ctx.strokeStyle = '#f3cf6c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 5, 4, 118, 116, 10); ctx.stroke(); }
            }
        });
        if (!texture.has('light')) { texture.add('light', 0, 0, 0, 128, 128); texture.add('dark', 0, 128, 0, 128, 128); }
    }
}
export function drawCasinoMap(scene) {
    createBoardMaterials(scene);
    scene.cameras.main.setBackgroundColor('#10152e');
    scene.add.tileSprite(-1600, -1000, 4480, 2640, 'casino-backdrop').setOrigin(0).setDepth(-60);
    scene.casinoBoard = scene.add.graphics().setDepth(-48);
    scene.casinoRoute = scene.add.graphics().setDepth(-30);
    scene.casinoSelection = scene.add.graphics().setDepth(-31);
    scene.casinoFloor = scene.sim.gridTiles.map(tile => scene.add.image(tile.x, tile.y,
        tile.unlocked ? 'casino-tile-open' : 'casino-tile-locked', (tile.row + tile.column) % 2 ? 'dark' : 'light')
        .setDisplaySize(GRID_RULES.tileSize - 1, GRID_RULES.tileSize - 1).setDepth(-40));
    scene.casinoEntry = scene.add.text(0, 0, 'IN', { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: '#ffffff', stroke: '#6f235d', strokeThickness: 2 }).setOrigin(.5).setDepth(-27);
    redrawCasinoRoute(scene);
    scene.casinoRevision = -1;
}
export function redrawCasinoRoute(scene) {
    if (!scene.casinoRoute) return;
    const board = scene.casinoBoard, g = scene.casinoRoute;
    board.clear();
    board.fillStyle(0x060d24, .7).fillRoundedRect(-22, 66, 1324, 606, 32);
    board.fillStyle(C.ink).fillRoundedRect(-22, 47, 1324, 610, 32);
    board.lineStyle(5, C.gold, 1).strokeRoundedRect(-18, 50, 1316, 602, 28);
    board.fillStyle(C.felt).fillRoundedRect(-13, 55, 1306, 590, 24);
    board.lineStyle(2, 0x47999c, .4).strokeRoundedRect(-10, 58, 1300, 584, 22);
    g.clear();
    for (const [width, color] of [[58, C.ink], [51, 0xf2cb79], [46, 0xc5c9c8], [41, C.route]]) g.fillStyle(color).fillPoints(roadPolygon(scene.sim.path, width / 2), true);
    for (let d = 95; d < scene.sim.path.length - 40; d += 148) {
        const p = scene.sim.path.at(d), q = scene.sim.path.at(d + 3), a = Math.atan2(q.y - p.y, q.x - p.x);
        const point = (x, y) => ({ x: p.x + Math.cos(a) * x - Math.sin(a) * y, y: p.y + Math.sin(a) * x + Math.cos(a) * y });
        const points = [point(5, 0), point(-3, -4), point(-3, 4)];
        g.fillStyle(0xc7bda8, .55).fillPoints(points, true);
    }
    const p = MAP.portal;
    g.fillStyle(C.ink).fillCircle(p.x, p.y, 28);
    g.fillStyle(0xd64c9f).fillCircle(p.x, p.y, 23);
    g.lineStyle(3, 0xffbbdf).strokeCircle(p.x, p.y, 18);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.lineStyle(4, 0xffe7f4).lineBetween(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20, p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24); }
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
