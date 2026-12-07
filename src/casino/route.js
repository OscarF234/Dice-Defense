// Smooth, constant-width edging around the existing gameplay centerline.
export function smoothRoadPolygon(path, halfWidth, step = 2) {
    const left = [], right = [], count = Math.ceil(path.length / step);
    for (let i = 0; i <= count; i++) {
        const d = i * path.length / count, p = path.at(d);
        const a = path.at(Math.max(0, d - 2)), b = path.at(Math.min(path.length, d + 2));
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const x = -(b.y - a.y) / length * halfWidth, y = (b.x - a.x) / length * halfWidth;
        left.push({ x: p.x + x, y: p.y + y }); right.push({ x: p.x - x, y: p.y - y });
    }
    return [...left, ...right.reverse()];
}
