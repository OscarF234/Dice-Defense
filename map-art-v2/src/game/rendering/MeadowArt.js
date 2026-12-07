// Thin geometry-driven transition around the illustrated road. The actual surface,
// landscape and landmarks are raster artwork, while this route always follows Path.
import { MEADOW_GROUND, MEADOW_ROAD, MEADOW_DECOR, MEADOW_ALTARS, MEADOW_LANDMARKS } from './MapArt.js';
import { roadPolygon, polygonSVG } from './RoadGeometry.js';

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

    // Soft, irregular-feeling verge and a narrow stone-colored lip keep the road
    // legible against green grass. Its center is the painted road texture.
    svg.push(edge(68, '#1d5126', .18));
    svg.push(edge(59, '#5a8138', .74));
    svg.push(edge(51, '#6e653d', .89));
    svg.push(edge(45, '#c49355', .96));
    if (refs.road) {
        svg.push('<g clip-path="url(#exact-road)">' + imageTag(refs.road, MEADOW_ROAD.x, MEADOW_ROAD.y, MEADOW_ROAD.width, MEADOW_ROAD.height) + '</g>');
    }

    let seed = 41397;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let distance = 24; distance < path.length - 25; distance += 16) {
        const point = path.at(distance), next = path.at(distance + 1);
        const dx = next.x - point.x, dy = next.y - point.y, length = Math.hypot(dx, dy) || 1;
        const side = random() > .5 ? 1 : -1;
        const x = point.x - dy / length * (26 + random() * 5) * side;
        const y = point.y + dx / length * (26 + random() * 5) * side;
        if (map.summonSpots.some(spot => Math.hypot(spot.x - x, spot.y - y) < 39)) continue;
        const rx = 1.8 + random() * 2.3;
        svg.push('<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(rx) + '" ry="' + n(rx * .55) + '" fill="#d2bc91" stroke="#775f3d" stroke-width=".6" opacity=".72"/>');
    }

    if (refs.pond) svg.push(propTag(MEADOW_DECOR.find(item => item.art === 'pond'), refs.pond));
    for (const item of MEADOW_DECOR) {
        if (item.art !== 'pond' && refs[item.art]) svg.push(propTag(item, refs[item.art]));
    }
    for (const spot of map.summonSpots) {
        const art = spot.elite ? MEADOW_ALTARS.elite : MEADOW_ALTARS.normal;
        const href = refs[spot.elite ? 'eliteAltar' : 'altar'];
        svg.push('<g data-summon-spot="' + spot.id + '">');
        if (href) svg.push(imageTag(href, spot.x - art.width / 2, spot.y + art.yOffset - art.height / 2, art.width, art.height));
        svg.push('</g>');
    }
    for (const name of ['portal', 'sanctuary']) {
        if (!refs[name]) continue;
        const art = MEADOW_LANDMARKS[name], point = map[name];
        svg.push(imageTag(refs[name], point.x - art.width / 2, point.y + art.bottomOffset - art.height, art.width, art.height));
    }
    svg.push('</svg>');
    return svg.join('');
}
