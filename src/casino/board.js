import { Textures } from 'phaser';
import { MAP } from '../game/config.js';
import { GRID_RULES, gridTileAt } from '../chessGrid.js';
import { smoothRoadPolygon as roadPolygon } from './route.js';
import { CASINO_STYLE as C } from './config.js';
import { supportTargets, usesSupportTarget } from './supportTargets.js';
import { auraSuppressed } from '../game/combat/diceDebuffs.js';

function canvas(scene, key, width, height, paint) {
  if (scene.textures.exists(key)) return scene.textures.get(key);
  const texture = scene.textures.createCanvas(key, width, height);
  paint(texture.getContext());
  texture.refresh();
  return texture;
}

export function createBoardMaterials(scene) {
  canvas(scene, 'casino-backdrop', 256, 256, (ctx) => {
    ctx.fillStyle = '#121923';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#151e2a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);
  });

  // Render at the tile's world size so seams stay crisp at normal camera zoom.
  const size = GRID_RULES.tileSize;
  const checker = canvas(scene, 'casino-board-checker', size * 2, size, (ctx) => {
    for (let i = 0; i < 2; i += 1) {
      const x = i * size;
      ctx.fillStyle = '#202e3d'; ctx.fillRect(x, 0, size, size);
      ctx.strokeStyle = '#263747'; ctx.lineWidth = 1;
      ctx.strokeRect(x + .5, .5, size - 1, size - 1);
    }
  });
  if (!checker.has('light')) {
    checker.add('light', 0, 0, 0, size, size);
    checker.add('dark', 0, size, 0, size, size);
  }
  checker.setFilter(Textures.FilterMode.NEAREST);
  for (const unlocked of [true, false]) {
    const key = unlocked ? 'casino-tile-open' : 'casino-tile-locked';
    const texture = canvas(scene, key, size * 2, size, (ctx) => {
      for (let i = 0; i < 2; i += 1) {
        const x = i * size;
        ctx.fillStyle = '#202e3d'; ctx.fillRect(x, 0, size, size);
        ctx.fillStyle = '#101b29';
        ctx.beginPath(); ctx.roundRect(x + 4, 7, size - 8, size - 10, 15); ctx.fill();
        const face = ctx.createLinearGradient(0, 8, 0, size - 8);
        face.addColorStop(0, unlocked ? '#456177' : '#2d3f50');
        face.addColorStop(.48, unlocked ? '#334a60' : '#263747');
        face.addColorStop(1, unlocked ? '#293c50' : '#21313f');
        ctx.fillStyle = face;
        ctx.beginPath(); ctx.roundRect(x + 6, 5, size - 12, size - 14, 13); ctx.fill();
        ctx.strokeStyle = unlocked ? '#7899ac' : '#40566a'; ctx.lineWidth = 1;
        ctx.stroke();
        // A restrained specular band makes the seats polished, not noisy.
        ctx.fillStyle = unlocked ? '#b9e8f212' : '#b9e8f208';
        ctx.beginPath(); ctx.roundRect(x + 11, 10, size - 22, 19, 9); ctx.fill();
        ctx.strokeStyle = unlocked ? '#ddb96e' : '#536678';
        ctx.lineWidth = unlocked ? 2.5 : 1.5;
        for (const dx of [13, size - 13]) {
          const direction = dx < size / 2 ? 1 : -1;
          ctx.beginPath(); ctx.moveTo(x + dx, size - 24); ctx.lineTo(x + dx, size - 17);
          ctx.lineTo(x + dx + direction * 9, size - 17); ctx.stroke();
        }
      }
    });
    if (!texture.has('light')) {
      texture.add('light', 0, 0, 0, size, size);
      texture.add('dark', 0, size, 0, size, size);
    }
    // Phaser defaults to bilinear sampling. At fractional camera zoom it
    // blends each tile seam with its neighbor and softens the checkerboard.
    texture.setFilter(Textures.FilterMode.NEAREST);
  }
}

export function createCasinoFloor(scene, { tileDepth = -40, selectionDepth = -31 } = {}) {
  createBoardMaterials(scene);
  scene.casinoSelection = scene.add.graphics().setDepth(selectionDepth);
  scene.casinoTiles = new Map();
  for (const tile of scene.sim.boardTiles ?? scene.sim.gridTiles) {
    const frame = (tile.row + tile.column) % 2 ? 'dark' : 'light';
    const texture = tile.playable ? (tile.unlocked ? 'casino-tile-open' : 'casino-tile-locked') : 'casino-board-checker';
    const image = scene.add.image(
      tile.x,
      tile.y,
      texture,
      frame,
    ).setDisplaySize(GRID_RULES.tileSize, GRID_RULES.tileSize).setDepth(tileDepth);
    scene.casinoTiles.set(tile.id, image);
  }
}

export function drawCasinoMap(scene) {
  createBoardMaterials(scene);
  scene.cameras.main.setBackgroundColor('#121923');
  scene.add.tileSprite(-1600, -1000, 4480, 2640, 'casino-backdrop')
    .setOrigin(0, 0).setDepth(-60);
  scene.casinoBoard = scene.add.graphics().setDepth(-48);
  scene.casinoRoute = scene.add.graphics().setDepth(-30);
  createCasinoFloor(scene);
  scene.casinoEntry = scene.add.text(MAP.portal.x, MAP.portal.y, 'IN', {
    fontFamily: 'Arial, sans-serif', fontSize: '14px', fontStyle: 'bold',
    color: '#fff5e6', stroke: '#27101a', strokeThickness: 3,
  }).setOrigin(.5).setDepth(-27);
  redrawCasinoRoute(scene);
  scene.casinoGridRevision = -1;
}

export function redrawCasinoRoute(scene) {
  if (!scene.casinoRoute) return;
  const board = scene.casinoBoard;
  board.clear();
  board.fillStyle(0x080e18, .85).fillRoundedRect(-22, 99, 1324, 510, 32);
  board.fillStyle(0x0c1420).fillRoundedRect(-22, 83, 1324, 510, 32);
  board.fillStyle(0x756b55).fillRoundedRect(-18, 87, 1316, 502, 28);
  board.fillStyle(0x304457).fillRoundedRect(-15, 90, 1310, 496, 25);
  board.fillStyle(0x202e3d).fillRoundedRect(-10, 95, 1300, 486, 21);

  const g = scene.casinoRoute;
  g.clear();
  for (const [width, color] of [[scene.sim.path.config.pathWidth + 16, 0x101a28], [scene.sim.path.config.pathWidth + 7, 0x71808d], [scene.sim.path.config.pathWidth + 3, 0x344658], [scene.sim.path.config.pathWidth, 0x637386]]) {
    g.fillStyle(color).fillPoints(roadPolygon(scene.sim.path, width / 2), true);
  }
  for (let d = 95; d < scene.sim.path.length - 40; d += 148) {
    const p = scene.sim.path.at(d);
    const q = scene.sim.path.at(d + 3);
    const a = Math.atan2(q.y - p.y, q.x - p.x);
    const point = (x, y) => ({
      x: p.x + Math.cos(a) * x - Math.sin(a) * y,
      y: p.y + Math.sin(a) * x + Math.cos(a) * y,
    });
    g.fillStyle(0xb5c9d5, .38).fillPoints([point(7, 0), point(-4, -5), point(-4, 5)], true);
  }

  const p = MAP.portal;
  g.fillStyle(C.ink).fillCircle(p.x, p.y, 28);
  g.fillStyle(0x285c64).fillCircle(p.x, p.y, 23);
  g.lineStyle(3, 0x7dd5c2).strokeCircle(p.x, p.y, 18);
  for (let i = 0; i < 8; i += 1) {
    const a = i * Math.PI / 4;
    g.lineStyle(4, 0xf2edef).lineBetween(
      p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20,
      p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24,
    );
  }
  scene.casinoEntry.setPosition(p.x, p.y);
}

export function paintCasinoFloor(scene, time) {
  if (!scene.casinoSelection) return;
  if (scene.casinoGridRevision !== scene.sim.gridRevision) {
    scene.casinoGridRevision = scene.sim.gridRevision;
    for (const tile of scene.sim.gridTiles) {
      scene.casinoTiles.get(tile.id)?.setTexture(
        tile.unlocked ? 'casino-tile-open' : 'casino-tile-locked',
        (tile.row + tile.column) % 2 ? 'dark' : 'light',
      );
    }
  }

  const g = scene.casinoSelection;
  g.clear();
  for (const tower of scene.sim.towers) {
    const tile = scene.sim.gridTiles.find(t => t.id === tower.slotId);
    if (tile) g.lineStyle(2, 0x82baac, .5).strokeRoundedRect(tile.x - 39, tile.y - 39, 78, 75, 12);
  }
  const hero = scene.sim.towers.find((h) => h.id === scene.ui.selectedId);
  if (usesSupportTarget(hero)) {
    const target = supportTargets(scene.sim, hero)[0];
    if (target) {
      const color = auraSuppressed(hero) ? 0x827b80 : 0x8ee4bd;
      g.lineStyle(7, color, .12).lineBetween(hero.x, hero.y, target.x, target.y);
      g.lineStyle(2, color, .65).lineBetween(hero.x, hero.y, target.x, target.y);
      const phase = scene.reducedMotion ? .5 : (time % 1500) / 1500;
      g.fillStyle(color, .9).fillCircle(hero.x + (target.x - hero.x) * phase, hero.y + (target.y - hero.y) * phase, 4);
      g.lineStyle(2, color, .8).strokeCircle(target.x, target.y, 30);
    }
  }
  const selected = scene.sim.gridTiles.find((t) => t.id === (hero?.slotId ?? scene.ui.selectedSpotId));
  const hovered = scene.previewPoint && gridTileAt(scene.sim.gridTiles, scene.previewPoint.x, scene.previewPoint.y);
  for (const tile of new Set([selected, hovered].filter(Boolean))) {
    const pulse = scene.reducedMotion ? .7 : .65 + Math.sin(time / 480) * .18;
    const color = tile.unlocked ? 0xffd27a : 0x91a8bc;
    const side = GRID_RULES.tileSize - 10, half = side / 2;
    g.lineStyle(7, color, .12).strokeRoundedRect(tile.x - half, tile.y - half, side, side - 3, 14);
    g.lineStyle(2.5, color, pulse).strokeRoundedRect(tile.x - half, tile.y - half, side, side - 3, 14);
  }
}
