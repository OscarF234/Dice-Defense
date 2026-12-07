// All balance values live here; the simulation has no Phaser dependency.
export const GAME = {
    startingGold: 180, baseHP: 20, intermission: 2.8,
    maxStep: 0.05, saveKey: 'mythbound.prototype.v1', saveVersion: 2,
    farm: { safetyOffset: 2, restoreEachWave: true, fallbackStep: 1, recoveryWave: 1 }
};

export const HYPERION = {
    id: 'hyperion', name: 'Hyperion', title: 'Titan of heavenly light',
    cost: 90, radius: 22, damage: 18, attacksPerSecond: 0.85, range: 163,
    projectileSpeed: 520, burstEvery: 5, burstMultiplier: 2.2,
    splashRatio: 0.65, splashRadius: 62,
    upgrade: { cost: 65, costGrowth: 1.55, damageGrowth: 1.32,
        speedGrowth: 1.055, maxAttacksPerSecond: 5,
        rangePerLevel: 4, maxRange: 245, burstPerLevel: 0.13, splashPerLevel: 1.5 }
};

export const ENEMIES = {
    normal: { name: 'Shade', hp: 36, speed: 54, reward: 9, baseDamage: 2, radius: 12, color: 0xb36e92 },
    fast: { name: 'Wisp', hp: 30, speed: 98, reward: 11, baseDamage: 2, radius: 10, color: 0x7cc7cb }
};

export const WAVES = {
    startingCount: 7, countPerWave: 1.3, maxCount: 90,
    hpGrowth: 1.23, speedGrowth: 0.012, maxSpeedMultiplier: 1.6,
    rewardGrowth: 1.065, spawnInterval: 0.95, minSpawnInterval: 0.32,
    intervalDecay: 0.025, fastFromWave: 4, fastEvery: 4
};

export const MAP = {
    id: 'green-meadow', name: 'Green Meadow', region: 'THE GREEK REALM',
    width: 1280, height: 640, pathWidth: 42, edgePadding: 32,
    curve: 'catmull-rom', curveSamples: 16,
    points: [{ x: 74, y: 155 }, { x: 180, y: 155 }, { x: 255, y: 200 },
        { x: 270, y: 300 }, { x: 330, y: 365 }, { x: 445, y: 365 },
        { x: 520, y: 300 }, { x: 520, y: 190 }, { x: 595, y: 135 },
        { x: 740, y: 145 }, { x: 830, y: 220 }, { x: 820, y: 350 },
        { x: 890, y: 435 }, { x: 1035, y: 455 }, { x: 1150, y: 475 }],
    portal: { x: 74, y: 155 }, sanctuary: { x: 1150, y: 475 },
    summonHitRadius: 37,
    // The elite altar is visually rare; it has no hidden bonus or premium cost.
    summonSpots: [
        { id: 1, x: 235, y: 95, name: 'Dawnwatch', role: 'Outside the first bend' },
        { id: 2, x: 340, y: 290, name: 'Shepherd’s Turn', role: 'Inside the second bend' },
        { id: 3, x: 445, y: 280, name: 'Heartward', role: 'Central choke point' },
        { id: 4, x: 580, y: 390, name: 'Sunward', role: 'Opposite the central bend' },
        { id: 5, x: 720, y: 235, name: 'Flowerfield', role: 'Overlooks the upper sweep' },
        { id: 6, x: 910, y: 330, name: 'Vesper Watch', role: 'Before the last great bend' },
        { id: 7, x: 1080, y: 540, name: 'Sanctuary Guard', role: 'Last line of defense' },
        { id: 8, x: 615, y: 220, name: 'Helios Altar', role: 'Elite central vantage', elite: true }
    ],
    blocked: [{ x: 1150, y: 475, radius: 60 }, { x: 74, y: 155, radius: 35 }]
};
