// Small deterministic edge variation makes the painted trail feel worn while
// retaining the gameplay centerline exactly. Both SVG previews and Phaser use it.
export function roadPolygon(path, halfWidth, step = 7) {
    const left = [], right = [];
    const count = Math.ceil(path.length / step);
    for (let index = 0; index <= count; index++) {
        const distance = Math.min(path.length, index * path.length / count);
        const point = path.at(distance);
        const before = path.at(Math.max(0, distance - 1));
        const after = path.at(Math.min(path.length, distance + 1));
        const dx = after.x - before.x, dy = after.y - before.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length, ny = dx / length;
        const leftWidth = halfWidth + Math.sin(distance * .077) * 1.8 + Math.sin(distance * .233) * .65;
        const rightWidth = halfWidth + Math.sin(distance * .061 + 1.5) * 1.6 + Math.sin(distance * .192) * .6;
        left.push({ x: point.x + nx * leftWidth, y: point.y + ny * leftWidth });
        right.push({ x: point.x - nx * rightWidth, y: point.y - ny * rightWidth });
    }
    return [...left, ...right.reverse()];
}

export function polygonSVG(points) {
    const n = value => Number(value.toFixed(2));
    return points.map((point, index) => (index ? 'L' : 'M') + n(point.x) + ' ' + n(point.y)).join(' ') + 'Z';
}
