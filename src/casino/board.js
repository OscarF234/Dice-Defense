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
    ctx.fillStyle = '#100d0f';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#151114';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);
  });

  // Render at the tile's world size so seams stay crisp at normal camera zoom.
  const size = GRID_RULES.tileSize;
  const checker = canvas(scene, 'casino-board-checker', size * 2, size, (ctx) => {
    for (let i = 0; i < 2; i += 1) {
      const x = i * size;
      const face = i ? '#77747a' : '#89868c';
      ctx.fillStyle = '#4b484e'; ctx.fillRect(x, 0, size, size);
      ctx.fillStyle = face; ctx.fillRect(x + 2, 2, size - 4, size - 4);
      ctx.fillStyle = i ? '#8b888e' : '#99969c'; ctx.fillRect(x + 3, 3, size - 6, 4);
      ctx.fillStyle = '#5d5a60'; ctx.fillRect(x + size - 6, 7, 3, size - 13);
      ctx.fillStyle = '#68656b'; ctx.fillRect(x + 3, size - 7, size - 6, 4);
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
        const [face, highlight, side, shade] = unlocked
          ? ['#f3f2f1', '#ffffff', '#d1cfd0', '#dfddde']
          : ['#e5e3e4', '#f2f0f1', '#c8c6c7', '#d8d6d7'];
        ctx.fillStyle = '#171317';
        ctx.fillRect(x, 0, size, size);
        ctx.fillStyle = face;
        ctx.fillRect(x + 2, 2, size - 4, size - 4);
        ctx.fillStyle = highlight;
        ctx.fillRect(x + 3, 3, size - 6, 4);
        ctx.fillStyle = side;
        ctx.fillRect(x + size - 6, 7, 3, size - 13);
        ctx.fillStyle = shade;
        ctx.fillRect(x + 3, size - 7, size - 6, 4);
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
  scene.cameras.main.setBackgroundColor('#100d0f');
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
  board.fillStyle(0x080708, .82).fillRoundedRect(-22, 66, 1324, 606, 32);
  board.fillStyle(C.ink).fillRoundedRect(-22, 47, 1324, 610, 32);
  board.fillStyle(C.gold).fillRoundedRect(-18, 50, 1316, 602, 28);
  board.fillStyle(C.felt).fillRoundedRect(-13, 55, 1306, 592, 24);

  const g = scene.casinoRoute;
  g.clear();
  for (const [width, color] of [[64, C.ink], [52, 0x9a2833], [40, C.route]]) {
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
    g.fillStyle(0x6f2027, .75).fillPoints([point(5, 0), point(-3, -4), point(-3, 4)], true);
  }

  const p = MAP.portal;
  g.fillStyle(C.ink).fillCircle(p.x, p.y, 28);
  g.fillStyle(0x8e1e29).fillCircle(p.x, p.y, 23);
  g.lineStyle(3, 0xe54853).strokeCircle(p.x, p.y, 18);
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
    const color = tile.unlocked ? C.gold : C.mint;
    g.lineStyle(6, color, .12).strokeRoundedRect(tile.x - 29, tile.y - 29, 58, 58, 7);
    g.lineStyle(3, color, pulse).strokeRoundedRect(tile.x - 29, tile.y - 29, 58, 58, 7);
  }
}
