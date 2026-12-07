// The renderer keeps its legacy exports so placement extensions remain compatible.
// All active environment artwork now belongs to the Marble Citadel art direction.
export const MEADOW_ATLAS = Object.freeze({
    key: 'marble-citadel-props',
    url: new URL('../citadel/assets/citadel-props.png', import.meta.url).href
});
const image = (key, url) => Object.freeze({ key, url });
const prop = frame => Object.freeze({ ...MEADOW_ATLAS, frame });
const ground = image('marble-citadel-courtyard', new URL('../citadel/assets/marble-courtyard-clean.png', import.meta.url).href);
export const PORTAL_FRAME = Object.freeze({ name: 'portal-in-wall', bounds: [0, 0, 96, 256] });
export const MEADOW_ART = Object.freeze({
    underlay: ground, ground,
    road: image('marble-citadel-slate-route', new URL('../citadel/assets/slate-route.png', import.meta.url).href),
    tree: prop('tree'), shrub: prop('shrub'), ruins: prop('ruins'), pond: prop('pond'),
    altar: prop('altar'), eliteAltar: prop('eliteAltar'), sanctuary: prop('sanctuary'),
    portal: Object.freeze({ ...image('citadel-wall-portal', new URL('../citadel/assets/wall-portal.svg', import.meta.url).href), frame: PORTAL_FRAME.name })
});
// Trim transparent cell padding; gameplay positions never depend on atlas bounds.
export const MEADOW_FRAMES = Object.freeze({
    tree: [98, 53, 250, 342], shrub: [502, 147, 325, 195],
    ruins: [968, 32, 246, 390], pond: [1370, 88, 361, 316],
    altar: [53, 528, 334, 290], eliteAltar: [496, 528, 334, 290],
    portal: [932, 476, 349, 363], sanctuary: [1392, 458, 321, 396]
});
export function registerMeadowFrames(scene) {
    const texture = scene.textures.get(MEADOW_ATLAS.key);
    for (const [name, bounds] of Object.entries(MEADOW_FRAMES)) {
        if (!texture.has(name)) texture.add(name, 0, ...bounds);
    }
    const portal = scene.textures.get(MEADOW_ART.portal.key);
    if (!portal.has(PORTAL_FRAME.name)) portal.add(PORTAL_FRAME.name, 0, ...PORTAL_FRAME.bounds);
}
export const MEADOW_GROUND = Object.freeze({ x: -100, y: -110, width: 1480, height: 833 });
export const MEADOW_ROAD = Object.freeze({ x: -35, y: -40, width: 1350, height: 760, widthOnMap: 39 });
// Rook monuments, clipped planters and fragments frame open combat areas.
// Legacy frame aliases: tree=rook monument, shrub=planter, pond=fountain.
export const MEADOW_DECOR = Object.freeze([
    { art: 'pond', x: 1010, y: 146, width: 105, height: 92, depth: -17 },
    { art: 'ruins', x: 366, y: 90, width: 56, height: 89, depth: -14 },
    { art: 'ruins', x: 735, y: 590, width: 52, height: 83, depth: -14 },
    { art: 'shrub', x: 165, y: 475, width: 108, height: 65, depth: -13 },
    { art: 'shrub', x: 1120, y: 280, width: 108, height: 65, depth: -13 },
    { art: 'tree', x: 70, y: 574, width: 67, height: 92, depth: -12 },
    { art: 'tree', x: 1220, y: 155, width: 67, height: 92, depth: -12 }
]);
// Check the entire visible prop footprint, including its tall silhouette, rather
// than just its bottom anchor. This also excludes scenery over a bend.
export function decorClearOfPath(item, path) {
    const center = { x: item.x, y: item.y - item.height / 2 };
    const footprint = Math.hypot(item.width / 2, item.height / 2);
    return path.distanceTo(center.x, center.y) > footprint + MEADOW_ROAD.widthOnMap / 2 + 12;
}
export const MEADOW_LANDMARKS = Object.freeze({
    portal: Object.freeze({ width: 34, height: 92, xOffset: 24, bottomOffset: 14 }),
    sanctuary: Object.freeze({ width: 119, height: 147, bottomOffset: 34 })
});
export const MEADOW_ALTARS = Object.freeze({
    normal: Object.freeze({ width: 70, height: 45, yOffset: 4 }),
    elite: Object.freeze({ width: 78, height: 50, yOffset: 4 })
});
