// Raster art is aligned to the same world coordinates as the map geometry.
const root = '/assets/maps/green-meadow/';

export const MEADOW_ART = Object.freeze({
    ground: Object.freeze({ key: 'green-meadow-ground', url: `${root}ground.png`, x: -800, y: -490, width: 2880, height: 1621 }),
    portal: Object.freeze({ key: 'green-meadow-portal', url: `${root}portal.png`, width: 118, height: 118, xOffset: 0, bottomOffset: 32 }),
    sanctuary: Object.freeze({ key: 'green-meadow-sanctuary', url: `${root}sanctuary.png`, width: 153, height: 136, xOffset: 0, bottomOffset: 40 })
});
