import { MAP } from './game/config.js';

export const BATTLEFIELD_LAYOUT = {
    version: 4, worldWidth: 1280, worldHeight: 640, hudPixels: 96, bottomPixels: 28, exitOverrun: 96,
    // Fractional positions fill the playable height below the HUD.
    bends: [[.047, .24], [.14, .24], [.225, .34], [.235, .68], [.31, .87],
        [.425, .87], [.49, .69], [.49, .25], [.565, .09], [.695, .09],
        [.775, .29], [.785, .67], [.865, .87], [.97, .87], [1.075, .87]]
};

export function validBattlefieldLayout(value) {
    return [1, 2, 3, 4].includes(value?.version)
        && [value.pixelWidth, value.pixelHeight].every(n => Number.isFinite(n) && n > 0 && n <= 32768);
}

export function layoutMetrics(layout) {
    const width = BATTLEFIELD_LAYOUT.worldWidth;
    if (layout.version >= 2) {
        const height = BATTLEFIELD_LAYOUT.worldHeight, topPixels = layout.pixelWidth < 651 ? 110 : 76;
        // Frame the actual board surface; keep world geometry and input unchanged.
        const framedHeight = layout.version >= 4 ? 548 : height + 12;
        const zoom = Math.max(.1, Math.min((layout.pixelWidth - 58) / (width + 15), (layout.pixelHeight - topPixels - (layout.version >= 4 ? 30 : 45)) / framedHeight));
        const centerX = width / 2, centerY = (layout.version >= 4 ? 340 : height / 2) - (topPixels - 30) / 2 / zoom;
        return { width, height, top: 0, playHeight: height, zoom, centerX, centerY,
            left: centerX - layout.pixelWidth / 2 / zoom, right: centerX + layout.pixelWidth / 2 / zoom };
    }
    const zoom = layout.pixelWidth / width;
    const height = layout.pixelHeight / zoom;
    const top = Math.min(height * .25, BATTLEFIELD_LAYOUT.hudPixels / zoom);
    const bottom = Math.min(height * .08, BATTLEFIELD_LAYOUT.bottomPixels / zoom);
    return { width, height, top, playHeight: height - top - bottom, zoom };
}

export function mapForBattlefieldLayout(layout) {
    const m = layoutMetrics(layout);
    if (layout.version >= 3) {
        const portal = { x: m.left + 60, y: 224 }, exit = { x: m.right + BATTLEFIELD_LAYOUT.exitOverrun, y: 224 };
        const corners = [portal, { x: 352, y: 224 }, { x: 352, y: 448 },
            { x: 896, y: 448 }, { x: 896, y: 224 }, exit];
        return { ...MAP, width: m.width, height: m.height, pathWidth: layout.version >= 4 ? 80 : 72, curve: 'polyline', points: roundedCorners(corners, 64),
            portal, sanctuary: exit, hideSanctuary: true, blocked: [{ ...portal, radius: 35 }], summonSpots: [] };
    }
    if (layout.version === 2) {
        const portal = { x: m.left + 60, y: 96 }, exit = { x: m.right + BATTLEFIELD_LAYOUT.exitOverrun, y: 544 };
        const corners = [portal, { x: 160, y: 96 }, { x: 160, y: 544 }, { x: 416, y: 544 },
            { x: 416, y: 96 }, { x: 672, y: 96 }, { x: 672, y: 544 }, { x: 928, y: 544 },
            { x: 928, y: 96 }, { x: 1184, y: 96 }, { x: 1184, y: 544 }, exit];
        return { ...MAP, width: m.width, height: m.height, pathWidth: 42, curve: 'polyline', points: roundedCorners(corners, 32),
            portal, sanctuary: exit, hideSanctuary: true, blocked: [{ ...portal, radius: 35 }], summonSpots: [] };
    }
    const points = BATTLEFIELD_LAYOUT.bends.map(([x, y]) => ({ x: x * m.width, y: m.top + y * m.playHeight }));
    // The complete portal touches the screen's left edge; the path starts in it.
    points[0].x = 60;
    points.at(-1).x = m.width + BATTLEFIELD_LAYOUT.exitOverrun;
    return { ...MAP, width: m.width, height: m.height, curve: 'catmull-rom', points, portal: { ...points[0] },
        sanctuary: { ...points.at(-1) }, hideSanctuary: true,
        blocked: [{ ...points[0], radius: 35 }], summonSpots: [] };
}

function roundedCorners(corners, radius) {
    const points = [{ ...corners[0] }];
    for (let i = 1; i < corners.length - 1; i++) {
        const p = corners[i], previous = corners[i - 1], next = corners[i + 1];
        const beforeLength = Math.hypot(p.x - previous.x, p.y - previous.y), afterLength = Math.hypot(next.x - p.x, next.y - p.y);
        const r = Math.min(radius, beforeLength / 2, afterLength / 2);
        const a = { x: p.x + (previous.x - p.x) / beforeLength * r, y: p.y + (previous.y - p.y) / beforeLength * r };
        const b = { x: p.x + (next.x - p.x) / afterLength * r, y: p.y + (next.y - p.y) / afterLength * r };
        points.push(a);
        for (let sample = 1; sample <= 8; sample++) {
            const t = sample / 8, s = 1 - t;
            points.push({ x: s * s * a.x + 2 * s * t * p.x + t * t * b.x, y: s * s * a.y + 2 * s * t * p.y + t * t * b.y });
        }
    }
    return [...points, { ...corners.at(-1) }];
}

export function transformBattlefieldPoint(point, before, after) {
    const from = before ? layoutMetrics(before) : { width: 1280, height: 640, top: 0, playHeight: 640 };
    const to = layoutMetrics(after);
    return { x: point.x / from.width * to.width, y: to.top + (point.y - from.top) / from.playHeight * to.playHeight };
}

export function relocateAltars(altars, path, before, after, radius) {
    const placed = [], config = path.config;
    for (const altar of altars) {
        const desired = transformBattlefieldPoint(altar, before, after);
        desired.x = Math.max(config.edgePadding, Math.min(config.width - config.edgePadding, desired.x));
        desired.y = Math.max(config.edgePadding, Math.min(config.height - config.edgePadding, desired.y));
        let candidate = path.canPlace(desired.x, desired.y, radius, placed) ? desired : null;
        // Only positions invalidated by the expanded road move to nearby ground.
        for (let distance = 8; !candidate && distance < Math.hypot(config.width, config.height); distance += 8) {
            for (let angle = 0; angle < 32; angle++) {
                const point = { x: desired.x + Math.cos(angle * Math.PI / 16) * distance, y: desired.y + Math.sin(angle * Math.PI / 16) * distance };
                if (path.canPlace(point.x, point.y, radius, placed)) { candidate = point; break; }
            }
        }
        // Retain the investment even if a very small viewport has no free ground.
        placed.push({ ...altar, ...(candidate ?? desired) });
    }
    return placed;
}
