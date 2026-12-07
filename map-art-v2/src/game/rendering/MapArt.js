// Illustrated assets are separate from gameplay coordinates. All dimensions are
// world units; the source PNGs stay high-resolution for fullscreen rendering.
const root = '/assets/maps/green-meadow/';
const image = (name, file = `${name}-v2.png`) => Object.freeze({ key: `green-meadow-${name}-v2`, url: `${root}${file}` });

export const MEADOW_ART = Object.freeze({
    underlay: image('underlay', 'ground.png'),
    ground: image('terrain'),
    road: image('road-surface'),
    tree: image('tree'),
    shrub: image('shrub'),
    ruins: image('ruins'),
    pond: image('pond'),
    altar: image('altar'),
    eliteAltar: image('elite-altar'),
    portal: image('portal'),
    sanctuary: image('sanctuary')
});

export const MEADOW_GROUND = Object.freeze({ x: -270, y: -200, width: 1820, height: 1024 });
export const MEADOW_ROAD = Object.freeze({ x: -35, y: -40, width: 1350, height: 760, widthOnMap: 39 });

// Decorative props sit in quiet terrain. The path and all summoning spots remain
// data-driven and independent of this artwork.
export const MEADOW_DECOR = Object.freeze([
    { art: 'pond', x: 1010, y: 150, width: 174, height: 87, depth: -17 },
    { art: 'ruins', x: 376, y: 94, width: 112, height: 75, depth: -14 },
    { art: 'ruins', x: 1005, y: 298, width: 100, height: 68, depth: -14 },
    { art: 'ruins', x: 630, y: 586, width: 126, height: 86, depth: -14 },
    { art: 'shrub', x: 158, y: 332, width: 100, height: 52, depth: -13 },
    { art: 'shrub', x: 270, y: 570, width: 112, height: 58, depth: -13, flipX: true },
    { art: 'shrub', x: 800, y: 592, width: 106, height: 54, depth: -13 },
    { art: 'shrub', x: 1178, y: 328, width: 102, height: 53, depth: -13, flipX: true },
    { art: 'shrub', x: 1215, y: 620, width: 99, height: 51, depth: -13 },
    { art: 'tree', x: 70, y: 591, width: 183, height: 166, depth: -12 },
    { art: 'tree', x: 1214, y: 167, width: 173, height: 157, depth: -12, flipX: true },
    { art: 'tree', x: 480, y: 72, width: 128, height: 116, depth: -12, flipX: true }
]);

export const MEADOW_LANDMARKS = Object.freeze({
    portal: Object.freeze({ width: 135, height: 151, bottomOffset: 31 }),
    sanctuary: Object.freeze({ width: 168, height: 140, bottomOffset: 32 })
});

export const MEADOW_ALTARS = Object.freeze({
    normal: Object.freeze({ width: 81, height: 54, yOffset: 2 }),
    elite: Object.freeze({ width: 95, height: 65, yOffset: 3 })
});
