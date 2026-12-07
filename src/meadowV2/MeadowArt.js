// Thin geometry-driven transition around the illustrated road. The actual surface,
// landscape and landmarks are raster artwork, while this route always follows Path.
import { MEADOW_GROUND, MEADOW_ROAD, MEADOW_DECOR, MEADOW_ALTARS, MEADOW_LANDMARKS, decorClearOfPath } from './MapArt.js';
import { roadPolygon, polygonSVG } from './RoadGeometry.js';
import { MEADOW_STYLE } from './Palette.js';

export const MEADOW_BOUNDS = { x: -800, y: -400, width: 2880, height: 1440 };
const n = value => Number(value.toFixed(2));

function imageTag(href, x, y, width, height, extra = '') {
    if (href.startsWith('#art-')) {
        return '<use href="' + href + '" transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + n(width) + ' ' + n(height) + ')" ' + extra + '/>';
    }
    return '<image href="' + href + '" x="' + n(x) + '" y="' + n(y) + '" width="' + n(width) + '" height="' + n(height) + '" preserveAspectRatio="none" ' + extra + '/>';
}

function propTag(item, href) {
    const x = item.x - item.width / 2;
    const y = item.y - item.height;
    if (item.flipX) {
        return '<g transform="translate(' + n(item.x * 2) + ' 0) scale(-1 1)">' + imageTag(href, x, y, item.width, item.height) + '</g>';
    }
    return imageTag(href, x, y, item.width, item.height);
}

export function meadowSVG(map, path, assetHrefs = {}) {
    const refs = Object.fromEntries(Object.keys(assetHrefs).map(name => [name, '#art-' + name]));
    const assetDefs = Object.entries(assetHrefs).map(([name, href]) => '<image id="art-' + name + '" href="' + href + '" width="1" height="1" preserveAspectRatio="none"/>').join('');
    const outline = width => polygonSVG(roadPolygon(path, width / 2));
    const roadShape = outline(MEADOW_ROAD.widthOnMap);
    const edge = (width, color, opacity = 1) => '<path d="' + outline(width) + '" fill="' + color + '" opacity="' + opacity + '"/>';
    const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="1440" viewBox="-800 -400 2880 1440">',
        '<defs><clipPath id="exact-road"><path d="' + roadShape + '"/></clipPath>' + assetDefs + '</defs>'];

    // These embedded images are for the standalone preview. Phaser uses the same
    // artwork as individually layered textures in the live scene.
    if (refs.underlay) svg.push(imageTag(refs.underlay, -800, -490, 2880, 1621));
    if (refs.ground) svg.push(imageTag(refs.ground, MEADOW_GROUND.x, MEADOW_GROUND.y, MEADOW_GROUND.width, MEADOW_GROUND.height));

    // Inset slate with a limestone curb and a hairline brass inlay. Every layer
    // shares the authoritative movement centerline, including the tight bends.
    svg.push(edge(56, MEADOW_STYLE.verge, .18));
    svg.push(edge(50, MEADOW_STYLE.vergeLight, .96));
    svg.push(edge(45, MEADOW_STYLE.roadLip, .82));
    svg.push(edge(43, MEADOW_STYLE.roadEdge, .96));
    if (refs.road) {
        svg.push('<g clip-path="url(#exact-road)">' + imageTag(refs.road, MEADOW_ROAD.x, MEADOW_ROAD.y, MEADOW_ROAD.width, MEADOW_ROAD.height) + '</g>');
    }

    // Sparse paired mortar joints make the narrow curb read as laid stone,
    // rather than the previous meadow's scattered roadside pebbles.
    for (let distance = 24; distance < path.length - 25; distance += 46) {
        const point = path.at(distance), next = path.at(distance + 1);
        const dx = next.x - point.x, dy = next.y - point.y, length = Math.hypot(dx, dy) || 1;
        for (const side of [-1, 1]) {
            const nx = -dy / length * side, ny = dx / length * side;
            svg.push('<path d="M' + n(point.x + nx * 22.7) + ' ' + n(point.y + ny * 22.7) + 'L' + n(point.x + nx * 25) + ' ' + n(point.y + ny * 25) + '" stroke="#686d73" stroke-width=".65" opacity=".6"/>');
        }
    }

    for (const item of MEADOW_DECOR) {
        if (refs[item.art] && decorClearOfPath(item, path)) svg.push(propTag(item, refs[item.art]));
    }
    for (const spot of map.summonSpots) {
        const art = spot.elite ? MEADOW_ALTARS.elite : MEADOW_ALTARS.normal;
        const href = refs[spot.elite ? 'eliteAltar' : 'altar'];
        svg.push('<g data-summon-spot="' + spot.id + '">');
        if (href) svg.push(imageTag(href, spot.x - art.width / 2, spot.y + art.yOffset - art.height / 2, art.width, art.height));
        svg.push('</g>');
    }
    for (const name of ['portal', 'sanctuary']) {
        if (name === 'sanctuary' && map.hideSanctuary) continue;
        if (!refs[name]) continue;
        const art = MEADOW_LANDMARKS[name], point = map[name];
        svg.push(imageTag(refs[name], point.x - art.width / 2, point.y + art.bottomOffset - art.height, art.width, art.height));
    }
    svg.push('</svg>');
    return svg.join('');
}
