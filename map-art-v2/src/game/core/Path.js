export class Path {
    constructor(config) {
        this.config = config;
        this.points = config.curve === 'catmull-rom' ? smoothPath(config.points, config.curveSamples ?? 16) : config.points;
        this.segments = [];
        this.length = 0;
        for (let i = 1; i < this.points.length; i++) {
            const a = this.points[i - 1], b = this.points[i];
            const length = Math.hypot(b.x - a.x, b.y - a.y);
            if (length < 0.00001) continue;
            this.segments.push({ a, b, length, start: this.length });
            this.length += length;
        }
    }
    at(distance) {
        let low = 0, high = this.segments.length - 1;
        while (low < high) {
            const mid = (low + high) >> 1;
            if (distance > this.segments[mid].start + this.segments[mid].length) low = mid + 1;
            else high = mid;
        }
        const s = this.segments[low];
        const t = Math.max(0, Math.min(1, (distance - s.start) / s.length));
        if (t >= 1) return { ...s.b };
        return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
    }
    distanceTo(x, y) {
        return Math.min(...this.segments.map(({ a, b, length }) => {
            const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / length ** 2));
            return Math.hypot(x - a.x - t * (b.x - a.x), y - a.y - t * (b.y - a.y));
        }));
    }
    canPlace(x, y, radius, towers, excludeId) {
        const c = this.config;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
        if (c.summonSpots?.length && !this.spotAt(x, y, 0.01)) return false;
        if (x < c.edgePadding || y < c.edgePadding || x > c.width - c.edgePadding || y > c.height - c.edgePadding) return false;
        if (this.distanceTo(x, y) < c.pathWidth / 2 + radius + 5) return false;
        if (c.blocked.some(b => Math.hypot(x - b.x, y - b.y) < b.radius + radius)) return false;
        return !towers.some(t => t.id !== excludeId && Math.hypot(x - t.x, y - t.y) < radius * 2 + 10);
    }
    spotAt(x, y, hitRadius = this.config.summonHitRadius ?? 37) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        return this.config.summonSpots?.find(s => Math.hypot(x - s.x, y - s.y) <= hitRadius) ?? null;
    }
}

function smoothPath(points, samples) {
    const result = [];
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(0, i - 1)], p1 = points[i];
        const p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
        for (let j = 0; j < samples; j++) {
            const t = j / samples, t2 = t * t, t3 = t2 * t;
            const value = axis => 0.5 * (2 * p1[axis] + (-p0[axis] + p2[axis]) * t + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3);
            result.push({ x: value('x'), y: value('y') });
        }
    }
    return [...result, { ...points.at(-1) }];
}
