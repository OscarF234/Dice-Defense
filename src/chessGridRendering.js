import { GRID_RULES, gridTileAt } from './chessGrid.js';
import { LOCKED_MARBLE_KEY, lockedMarbleTexture } from './chessGridMaterials.js';

export const GRID_MARBLE_ART = Object.freeze({
    key: 'citadel-marble-floor-atlas',
    url: new URL('./citadel/assets/smooth-gloss-tiles.png', import.meta.url).href,
    columns: 4, rows: 4
});
function registerMarbleFrames(texture) {
    const source = texture.getSourceImage();
    for (let row = 0; row < GRID_MARBLE_ART.rows; row++) {
        for (let column = 0; column < GRID_MARBLE_ART.columns; column++) {
            const name = `marble-${row}-${column}`;
            // Integer boundaries also handle generated atlases with odd dimensions.
            const x = Math.round(column * source.width / 4), y = Math.round(row * source.height / 4);
            const right = Math.round((column + 1) * source.width / 4), bottom = Math.round((row + 1) * source.height / 4);
            if (!texture.has(name)) texture.add(name, 0, x, y, right - x, bottom - y);
        }
    }
}

function availabilityInlay(g, tile) {
    const half = GRID_RULES.tileSize / 2 - 3, length = 7;
    // Small brass corner inlays leave the marble face completely exposed.
    g.lineStyle(.85, 0xc5a669, .62);
    for (const direction of [-1, 1]) {
        const x = tile.x + direction * half, y = tile.y + direction * half;
        g.lineBetween(x, y, x - direction * length, y);
        g.lineBetween(x, y, x, y - direction * length);
    }
}

export function drawTileSelection(g, tile, time, reducedMotion, selected) {
    const half = GRID_RULES.tileSize / 2 - 1.8, side = half * 2;
    const pulse = reducedMotion ? .5 : (Math.sin(time / 650) + 1) / 2;
    const x = tile.x - half, y = tile.y - half;
    g.lineStyle(selected ? 4 : 2.5, 0xe8c77e, selected ? .07 + pulse * .05 : .06)
        .strokeRoundedRect(x, y, side, side, 1.6);
    g.lineStyle(selected ? 1.15 : .8, 0xe5c47f, selected ? .58 + pulse * .22 : .40)
        .strokeRoundedRect(x, y, side, side, 1.6);
    if (!selected || reducedMotion) return;
    // A quiet moving glint follows the outline without washing out the artwork.
    const point = distance => {
        const edge = Math.floor(distance / side) % 4, along = distance % side;
        return edge === 0 ? [x + along, y] : edge === 1 ? [x + side, y + along]
            : edge === 2 ? [x + side - along, y + side] : [x, y + side - along];
    };
    const start = (time / 32) % (side * 4);
    g.lineStyle(1.4, 0xffe6ac, .8);
    for (let step = 0; step < 16; step += 2) {
        const a = point(start + step), b = point(start + step + 2);
        g.lineBetween(...a, ...b);
    }
}

export function installChessGridRendering(scene) {
    const preload = scene.preload.bind(scene);
    scene.preload = function preloadMarbleFloor() {
        preload();
        this.load.image(GRID_MARBLE_ART.key, GRID_MARBLE_ART.url);
    };
    const create = scene.create.bind(scene);
    scene.create = function createChessboard() {
        create();
        const marble = this.textures.get(GRID_MARBLE_ART.key);
        registerMarbleFrames(marble);
        registerMarbleFrames(lockedMarbleTexture(this, marble.getSourceImage()));
        this.chessGridTiles = this.sim.gridTiles.map(tile => {
            // Preserve adjacent atlas cells and their shared lighting/vein direction.
            const frame = `marble-${tile.row % 4}-${tile.column % 4}`;
            return this.add.image(tile.x, tile.y, tile.unlocked ? GRID_MARBLE_ART.key : LOCKED_MARBLE_KEY, frame)
                .setDisplaySize(GRID_RULES.tileSize, GRID_RULES.tileSize).setDepth(-24);
        });
        // Floor accents stay below the road, scenery, units and their shadows.
        this.chessGridBase = this.add.graphics().setDepth(-23.9);
        this.chessGridSelection = this.add.graphics().setDepth(-23.8);
    };
    let revision = -1;
    const draw = scene.drawUnits.bind(scene);
    scene.drawUnits = function drawChessboard(time) {
        // The old ambient renderer requires an anchor, but no altar is drawn.
        const spotAt = this.sim.path.spotAt;
        const spots = this.sim.path.config.summonSpots;
        spots.push({ id: -1, ...this.sim.path.config.portal });
        this.sim.path.spotAt = () => null;
        try { draw(time); } finally { spots.length = 0; this.sim.path.spotAt = spotAt; }
        const base = this.chessGridBase, selection = this.chessGridSelection;
        if (!base || !selection) return;
        if (revision !== this.sim.gridRevision) {
            revision = this.sim.gridRevision; base.clear();
            for (const [index, tile] of this.sim.gridTiles.entries()) {
                const sprite = this.chessGridTiles[index];
                sprite.setTexture(tile.unlocked ? GRID_MARBLE_ART.key : LOCKED_MARBLE_KEY, sprite.frame.name);
                if (tile.unlocked) availabilityInlay(base, tile);
            }
        }
        selection.clear();
        const hovered = this.previewPoint && gridTileAt(this.sim.gridTiles, this.previewPoint.x, this.previewPoint.y);
        const hero = this.sim.towers.find(hero => hero.id === this.ui.selectedId);
        const selected = this.sim.gridTiles.find(tile => tile.id === (hero?.slotId ?? this.ui.selectedSpotId));
        for (const tile of new Set([hovered, selected].filter(Boolean))) {
            drawTileSelection(selection, tile, time, this.reducedMotion, tile === selected);
        }
    };
}
