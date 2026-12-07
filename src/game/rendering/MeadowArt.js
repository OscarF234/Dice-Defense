// The sampled path drives both enemy movement and the transparent vector map layer.
// Raster terrain and landmarks sit on separate Phaser layers at the same coordinates.
import { MEADOW_ART } from './MapArt.js';
const f = n => Number(n.toFixed(2));
const ellipse = (x, y, rx, ry, fill, opacity = 1, extra = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" opacity="${opacity}" ${extra}/>`;
const line = (d, stroke, width = 1, opacity = 1) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`;
const polygon = (points, fill, extra = '') => `<polygon points="${points.map(p => p.map(f).join(',')).join(' ')}" fill="${fill}" ${extra}/>`;

export const MEADOW_BOUNDS = { x: -800, y: -400, width: 2880, height: 1440 };

export function meadowSVG(map, path, assetHrefs = {}) {
    let seed = 32741;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const protectedGround = (x, y, clearance = 48) => path.distanceTo(x, y) < clearance || map.summonSpots.some(s => Math.hypot(s.x - x, s.y - y) < 56) || Math.hypot(x - map.sanctuary.x, y - map.sanctuary.y) < 92 || Math.hypot(x - map.portal.x, y - map.portal.y) < 62;
    const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="1440" viewBox="-800 -400 2880 1440">
    <defs>
        <radialGradient id="light"><stop stop-color="#e4e7a2" stop-opacity=".14"/><stop offset="1" stop-color="#e4e7a2" stop-opacity="0"/></radialGradient>
        <radialGradient id="shade"><stop stop-color="#183e2f" stop-opacity=".35"/><stop offset="1" stop-color="#234c34" stop-opacity="0"/></radialGradient>
        <radialGradient id="holy"><stop stop-color="#fff3b0" stop-opacity=".45"/><stop offset=".35" stop-color="#ffe5a0" stop-opacity=".16"/><stop offset="1" stop-color="#ffe5a0" stop-opacity="0"/></radialGradient>
        <radialGradient id="corruption"><stop stop-color="#665377" stop-opacity=".7"/><stop offset=".6" stop-color="#565469" stop-opacity=".22"/><stop offset="1" stop-color="#565469" stop-opacity="0"/></radialGradient>
        <radialGradient id="rift"><stop stop-color="#b1a5df"/><stop offset=".4" stop-color="#74669d"/><stop offset=".75" stop-color="#302a4a"/><stop offset="1" stop-color="#191e2e"/></radialGradient>
        <linearGradient id="stone" x2=".3" y2="1"><stop stop-color="#e5dcc0"/><stop offset="1" stop-color="#a5ae90"/></linearGradient>
        <linearGradient id="altar" x2="0" y2="1"><stop stop-color="#d0ad67"/><stop offset="1" stop-color="#957344"/></linearGradient>
        <linearGradient id="road" x2=".3" y2="1"><stop stop-color="#d6bb87"/><stop offset="1" stop-color="#ba9d6d"/></linearGradient>
        <radialGradient id="leaves" cx="33%" cy="23%"><stop stop-color="#a2b865"/><stop offset=".52" stop-color="#6f954e"/><stop offset="1" stop-color="#3e6c43"/></radialGradient>
        <radialGradient id="bush" cx="40%" cy="18%"><stop stop-color="#94ae60"/><stop offset="1" stop-color="#3c6942"/></radialGradient>
        <linearGradient id="marble" x2="1" y2=".1"><stop stop-color="#f5eed6"/><stop offset=".48" stop-color="#d6d3bb"/><stop offset="1" stop-color="#9da893"/></linearGradient>
    </defs>`];
    if (assetHrefs.ground) svg.push(imageSVG(MEADOW_ART.ground, MEADOW_ART.ground.x, MEADOW_ART.ground.y, assetHrefs.ground));
    // Broad grassy clearings with soft light, then sparse, tiny blades for scale.
    for (const [x, y, rx, ry] of [[200, 280, 330, 230], [660, 310, 350, 280], [1110, 450, 280, 280]]) svg.push(ellipse(x, y, rx, ry, 'url(#light)'));
    for (const [x, y, rx, ry] of [[-70, 400, 200, 400], [1270, 65, 320, 200], [650, 710, 750, 120]]) svg.push(ellipse(x, y, rx, ry, 'url(#shade)'));
    for (let i = 0; i < 5000; i++) {
        const x = random() * 2880 - 800, y = random() * 1440 - 400;
        if (protectedGround(x, y, 31)) continue;
        const color = i % 3 ? '#b7c784' : '#244f34';
        svg.push(ellipse(x, y, 1 + random() * 2.8, 0.5 + random() * 0.5, color, i % 3 ? 0.12 : 0.15));
        if (i % 5 === 0) svg.push(line(`M${f(x - 3)} ${f(y)}q1-4 0-6M${f(x)} ${f(y)}q0-5 2-8M${f(x + 2)} ${f(y)}q1-3 4-4`, '#c4d39b', 0.8, 0.2));
    }
    const route = path.points.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join(' ');
    svg.push(line(route, '#294b2b', 63, 0.2), line(route, '#577746', 56), line(route, '#8f8053', 48), line(route, '#d6bd8e', 44), line(route, 'url(#road)', 39), line(route, '#f5e2ba', 23, .09));
    // Worn earth follows the exact sampled route. Broad marks stay beneath units.
    for (let i = 0, d = 19; d < path.length - 15; i++, d += 24) {
        const p = path.at(d), q = path.at(d + 1), dx = q.x - p.x, dy = q.y - p.y;
        const offset = (random() - .5) * 21, x = p.x - dy * offset, y = p.y + dx * offset;
        const angle = f(Math.atan2(dy, dx) * 180 / Math.PI);
        svg.push(ellipse(x, y, 4 + random() * 5, 1 + random() * 1.3,
            i % 3 === 0 ? '#8b714b' : '#f4dfb3', .17, `transform="rotate(${angle} ${f(x)} ${f(y)})"`));
    }
    // The final approach gains a few quiet stone inlays without changing the road.
    for (let d = path.length - 130; d < path.length - 24; d += 25) {
        const p = path.at(d), q = path.at(d + 1), angle = f(Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI);
        svg.push(`<g transform="translate(${f(p.x)} ${f(p.y)}) rotate(${angle})" opacity=".32"><path d="M-8-13 7-15 9 12-7 14Z" fill="#f0dfb8" stroke="#967c58" stroke-width="1.2"/><path d="M-5-10 4-11" stroke="#fff3d5" stroke-width="1.4" opacity=".65"/></g>`);
    }
    // Stippled earth, edge pebbles, and a few tufts soften the road without hiding it.
    for (let d = 15; d < path.length - 25; d += 8) {
        const p = path.at(d), q = path.at(d + 1), dx = q.x - p.x, dy = q.y - p.y;
        const offset = (random() - .5) * 29;
        svg.push(ellipse(p.x - dy * offset, p.y + dx * offset, 1 + random() * 2, 0.6, '#745e3e', 0.16));
        if (Math.floor(d / 8) % 3) continue;
        for (const sign of [-1, 1]) {
            const x = p.x + dy * 27 * sign, y = p.y - dx * 27 * sign;
            if (map.summonSpots.some(s => Math.hypot(x - s.x, y - s.y) < 42)) continue;
            svg.push(ellipse(x + 1, y + 2, 4 + random() * 3, 2.5, '#294a30', .22));
            svg.push(ellipse(x, y, 3 + random() * 3, 2, '#b4b598', .8));
            if (random() > .65) svg.push(line(`M${f(x - 4)} ${f(y + 3)}l-2-6m3 5 2-8`, '#78944f', 1.2));
        }
    }
    const flowerBeds = [[135, 70, 45], [145, 390, 48], [400, 520, 66], [650, 500, 55], [748, 418, 31], [1040, 250, 54], [990, 584, 45], [1210, 70, 43], [1130, 300, 31]];
    for (const [cx, cy, radius] of flowerBeds) {
        svg.push(ellipse(cx, cy, radius, radius * .45, '#a9bd70', .08));
        for (let i = 0; i < 24; i++) {
            const angle = random() * Math.PI * 2, r = Math.sqrt(random()) * radius;
            const x = cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r * .65;
            if (protectedGround(x, y, 42)) continue;
            svg.push(line(`M${f(x)} ${f(y + 4)}l-1-5`, '#3c6538', 1));
            const petal = i % 4 === 0 ? '#baa5cc' : i % 3 ? '#eee4b9' : '#f1c780';
            for (let k = 0; k < 4; k++) svg.push(ellipse(x + Math.cos(k * Math.PI / 2) * 1.5, y + Math.sin(k * Math.PI / 2) * 1.2, 1.6, 1.3, petal, .9));
            svg.push(ellipse(x, y, 0.8, .8, '#c3a551'));
        }
    }
    // Low, coherent foliage groups leave all eight altar approaches unobstructed.
    for (const [x, y, size] of [[195, 548, 23], [255, 565, 18], [950, 75, 22], [1030, 86, 17], [1150, 595, 22], [114, 276, 17], [55, 330, 19], [1250, 358, 23]]) svg.push(shrub(x, y, size));
    for (const [x, y, size] of [[166, 478, 17], [480, 548, 14], [963, 208, 15], [1100, 110, 22], [705, 563, 13], [1217, 350, 18]]) svg.push(rock(x, y, size));
    svg.push(ruin(405, 97), ruin(1010, 136), ruin(790, 555));
    svg.push(tree(64, 510, 1.03), tree(1207, 148, 0.88));
    for (const spot of map.summonSpots) svg.push(altarSVG(spot));
    svg.push(portalGroundSVG(map.portal), sanctuaryGroundSVG(map.sanctuary));
    if (assetHrefs.portal) svg.push(landmarkImageSVG(MEADOW_ART.portal, map.portal, assetHrefs.portal));
    if (assetHrefs.sanctuary) svg.push(landmarkImageSVG(MEADOW_ART.sanctuary, map.sanctuary, assetHrefs.sanctuary));
    svg.push(`<g font-family="Segoe UI, sans-serif" text-anchor="middle" font-size="8" font-weight="600" letter-spacing="1.4"><text x="${map.portal.x}" y="${map.portal.y + 64}" fill="#e0dce6" stroke="#3e4b39" stroke-width="2.5" paint-order="stroke">THE VEIL</text><text x="${map.sanctuary.x}" y="${map.sanctuary.y + 74}" fill="#f0e7c5" stroke="#44603d" stroke-width="3" paint-order="stroke">SANCTUARY</text></g></svg>`);
    return svg.join('');
}

function shrub(x, y, size) {
    return `<g>${ellipse(x + 4, y + 5, size * 1.3, size * .5, '#183e2c', .2)}${ellipse(x - size * .5, y, size * .7, size * .6, 'url(#bush)')}${ellipse(x + size * .5, y - 2, size * .7, size * .65, 'url(#bush)')}${ellipse(x, y - size * .3, size * .8, size * .7, 'url(#bush)')}${line(`M${x - size * .6} ${y - 5}q8-7 14-5`, '#bfd08d', 1.1, .3)}</g>`;
}
function rock(x, y, size) {
    return `<g>${ellipse(x + 3, y + 6, size, size * .45, '#24452f', .2)}<path d="M${x - size} ${y + 1}q-2-9 ${size * .7}-${size * .8}q${size * .8}-3 ${size * 1.2} ${size * .3}q${size * .8} ${size} ${-size * .2} ${size * .85}q${-size} ${size * .4} ${-size * 1.7}-${size * .35}" fill="#8c9d8a"/>${line(`M${x - size * .7} ${y - 3}q${size * .5}-${size * .7} ${size} -${size * .4}`, '#d2d3b6', 1.8, .7)}${ellipse(x - size * .6, y + 2, size * .5, size * .17, '#719354', .8)}</g>`;
}
function tree(x, y, scale) {
    return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${ellipse(21, 18, 69, 28, '#173c2d', .18)}${ellipse(5, 9, 44, 18, '#183d2b', .12)}
    <path d="M-9 13Q-1-10-8-46L7-47Q3-10 16 13L2 8Z" fill="#706746"/>
    <path d="M-1 6Q5-18 0-39M0-15-15-29M3-20 18-35" fill="none" stroke="#a49463" stroke-width="3"/>
    <path d="M-45-31Q-63-35-57-52Q-64-68-45-75Q-43-96-22-94Q-9-111 8-101Q29-109 37-88Q59-87 58-68Q75-52 56-39Q52-18 30-20Q11-7-4-18Q-31-8-45-31Z" fill="#3d6841"/>
    <path d="M-48-39Q-64-50-50-65Q-53-80-31-82Q-24-103-5-94Q13-107 26-86Q48-92 49-71Q67-58 50-44Q43-26 22-31Q4-18-10-30Q-33-20-48-39Z" fill="#6f934f"/>
    <path d="M-42-60Q-47-77-27-77Q-20-96-4-85Q11-99 20-82Q39-87 41-69Q26-72 20-59Q1-66-9-52Q-28-60-42-60Z" fill="#88a65c"/>
    <path d="M-46-38q16-12 26-1m27-14q18-9 29 1m-47-24q10-6 18-3m-12-17q10-6 18 1m12 23 8-5" fill="none" stroke="#c4d18c" stroke-width="1.4" opacity=".35"/>
    ${ellipse(-31, -65, 3, 1.6, '#c7d48e', .4)}${ellipse(15, -81, 3, 1.5, '#c7d48e', .4)}${ellipse(33, -46, 2.4, 1.3, '#c7d48e', .3)}
    <path d="m-1-5 4-5-4-5-4 5Z" fill="none" stroke="#dfd59b" stroke-width="1" opacity=".7"/>${ellipse(0, -10, 14, 20, 'url(#holy)')}</g>`;
}
function ruin(x, y) {
    return `<g transform="translate(${x} ${y})">${ellipse(5, 14, 37, 14, '#24492f', .18)}<path d="M-18 11V-20L-11-23-4-19V12Z" fill="url(#stone)"/><path d="M-4-19-8-18V12H-4Z" fill="#8c9b83"/>${ellipse(-11, -21, 8, 3, '#e5dfc5')}<path d="m-21-20 12 2 8-4v-4h-18Z" fill="#dbd5b9"/>${line('M-14-15v20m5-19v21', '#909c82', .8, .8)}<path d="M7 13V-3L16-8 24-3v16Z" fill="#b2b79a"/><path d="m7-3 9-5 8 5-9 3Z" fill="#ded9bc"/><path d="m28 13 9-7 8 5-3 5Z" fill="#b3b69b"/>${ellipse(-8, 13, 23, 3, '#74944d', .65)}</g>`;
}

export function altarSVG(spot) {
    const { x, y, elite, id } = spot;
    let s = `<g data-summon-spot="${id}" transform="translate(${x} ${y})">${ellipse(3, 10, elite ? 43 : 34, elite ? 27 : 22, '#1d432f', .22)}`;
    if (elite) {
        s += ellipse(0, 0, 57, 43, 'url(#holy)', .6);
        s += polygon([[-37, -10], [-23, -27], [23, -27], [37, -10], [37, 12], [22, 29], [-22, 29], [-37, 12]], '#806e48');
        s += polygon([[-37, -16], [-23, -32], [23, -32], [37, -16], [37, 6], [22, 23], [-22, 23], [-37, 6]], 'url(#altar)', 'stroke="#ead59b" stroke-width="1.3"');
        s += ellipse(0, -4, 29, 21, 'url(#stone)', 1, 'stroke="#f5dfa3" stroke-width="1.2"');
        s += line('M-43 12q-10-17 0-29M43 12q10-17 0-29', '#d7c281', 1.5);
        for (const sign of [-1, 1]) for (let i = 0; i < 4; i++) s += ellipse(sign * (45 + Math.sin(i) * 3), -12 + i * 6, 3, 1.8, '#d8ca89', .9, `transform="rotate(${sign * 35} ${sign * (45 + Math.sin(i) * 3)} ${-12 + i * 6})"`);
    } else {
        s += ellipse(0, 4, 31, 23, '#7d8c6d');
        s += ellipse(0, 0, 31, 23, 'url(#stone)', 1, 'stroke="#cad0aa" stroke-width="1"');
        s += ellipse(0, -1, 24, 17, '#bac2a3', 1, 'stroke="#94a78d" stroke-width="1"');
        s += line('M-27-6q-3 10 7 16M19-14q10 5 10 12', '#eee5ba', 1.2, .65);
        s += line('M-29 3l6 1M-3-22l1 6M28-4l-6 1', '#88bda3', 1.7, .9);
    }
    s += `<g transform="translate(0 ${elite ? -4 : -1})" stroke="${elite ? '#a58543' : '#78977d'}" fill="none" stroke-width="1.1"><ellipse rx="8" ry="6"/><path d="M0-12v4m0 16v4M-15 0h5m20 0h5M-11-8l4 3m14 10 4 3M-11 8l4-3m14-10 4-3"/></g>`;
    s += `<text y="${elite ? 16 : 19}" text-anchor="middle" font-family="Georgia,serif" font-size="8" font-weight="bold" fill="${elite ? '#f9e7b7' : '#5a7058'}">${id}</text></g>`;
    return s;
}

function imageSVG(art, x, y, href) {
    return `<image href="${href}" x="${f(x)}" y="${f(y)}" width="${art.width}" height="${art.height}"/>`;
}
function landmarkImageSVG(art, { x, y }, href) {
    return imageSVG(art, x + art.xOffset - art.width / 2, y + art.bottomOffset - art.height, href);
}
function portalGroundSVG({ x, y }) {
    return `<g transform="translate(${x} ${y})">${ellipse(0, -6, 80, 62, 'url(#corruption)', .8)}${ellipse(4, 25, 51, 17, '#182d32', .25)}${line('M-61 27l-16 4m135-3 15 5', '#765c80', 2, .25)}</g>`;
}
function sanctuaryGroundSVG({ x, y }) {
    return `<g transform="translate(${x} ${y})">${ellipse(0, -18, 115, 99, 'url(#holy)', .8)}${ellipse(8, 38, 85, 23, '#183c2c', .28)}${ellipse(0, 37, 59, 10, '#d6bc79', .14)}</g>`;
}
