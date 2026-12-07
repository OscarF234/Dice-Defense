import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP } from '../src/game/config.js';
import { Path } from '../src/game/core/Path.js';
import { roadPolygon } from '../src/game/rendering/RoadGeometry.js';
import { MEADOW_ART, MEADOW_DECOR, MEADOW_ROAD } from '../src/game/rendering/MapArt.js';

test('illustrated road mask stays centered on every sampled enemy position', () => {
    const path = new Path(MAP);
    const outline = roadPolygon(path, MEADOW_ROAD.widthOnMap / 2);
    const count = outline.length / 2;
    assert.ok(count > 100);
    for (let index = 0; index < count; index++) {
        const distance = Math.min(path.length, index * path.length / (count - 1));
        const center = path.at(distance);
        const left = outline[index], right = outline[outline.length - 1 - index];
        assert.ok(Math.hypot((left.x + right.x) / 2 - center.x, (left.y + right.y) / 2 - center.y) < 2.5);
        const span = Math.hypot(left.x - right.x, left.y - right.y);
        assert.ok(span > 34 && span < 44);
    }
});

test('illustrated props use separate art and remain clear of the route', () => {
    const path = new Path(MAP);
    assert.equal(MAP.summonSpots.length, 8);
    for (const item of MEADOW_DECOR) {
        assert.ok(MEADOW_ART[item.art]?.url.endsWith('.png'));
        assert.ok(path.distanceTo(item.x, item.y) > 100);
    }
});
