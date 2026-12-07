import { MEADOW_ART, MEADOW_ROAD } from './MapArt.js';
import { roadPolygon } from './RoadGeometry.js';

const ROAD_KEY = 'green-meadow-exact-road-v2';

// Composite the painted earth through the same sampled centerline used by enemies.
// This runs once on scene creation; no texture is redrawn during combat.
export function buildRoadTexture(scene, path) {
    if (scene.textures.exists(ROAD_KEY)) scene.textures.remove(ROAD_KEY);
    const bounds = MEADOW_ROAD;
    const texture = scene.textures.createCanvas(ROAD_KEY, bounds.width, bounds.height);
    if (!texture) throw new Error('Could not create Green Meadow road texture.');
    const context = texture.getContext();
    const source = scene.textures.get(MEADOW_ART.road.key).getSourceImage();
    context.clearRect(0, 0, bounds.width, bounds.height);
    context.drawImage(source, 0, 0, bounds.width, bounds.height);
    context.save();
    context.globalCompositeOperation = 'destination-in';
    context.translate(-bounds.x, -bounds.y);
    const outline = roadPolygon(path, bounds.widthOnMap / 2);
    context.beginPath();
    context.moveTo(outline[0].x, outline[0].y);
    for (const point of outline.slice(1)) context.lineTo(point.x, point.y);
    context.closePath();
    context.fillStyle = '#fff';
    context.fill();
    context.restore();
    texture.refresh();
    return ROAD_KEY;
}
