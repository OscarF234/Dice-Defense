// Deliberately drawn face markings layered on the finished raster die body.
// The central pip area remains open; artwork is shared across UI and battlefield.
const path = (d, color, width = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dots = (points, color, radius = 2) => points.map(([cx,cy]) => `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${color}"/>`).join('');
export const FACE_PATTERNS = {
    hyperion: ['Flame ribbons', path('M12 20 Q20 13 28 20 T44 20 T60 20 T76 20 T92 20','#f04432',4.5)
        +path('M12 26 Q20 19 28 26 T44 26 T60 26 T76 26 T92 26','#ffab32',3.5)
        +path('M17 76 Q23 69 22 62 M78 82 Q71 76 78 71','#ff7940',3)],
    dart: ['Fletching', path('M20 17 26 22 20 27 M34 17 40 22 34 27 M48 17 54 22 48 27','#22a6be',3.5)
        +path('M75 75 81 80 75 85','#55cfe0',3)],
    cannon: ['Riveted barrel', '<path d="M18 17H82V26H18Z" fill="#c44b64"/>'
        +dots([[23,21],[37,21],[63,21],[77,21]],'#ffe1a5',1.8)+path('M18 74V82H28 M72 82H82V74','#9c3e54',3.5)],
    sniper: ['Sighting rails', path('M18 29V18H34 M66 18H82V29 M19 73V82H28','#4a8e42',3)
        +path('M43 21H57 M50 17V25','#75ba54',2)],
    gatling: ['Cooling vents', path('M21 18V27 M29 18V27 M37 18V27 M45 18V27 M53 18V27 M61 18V27 M69 18V27 M77 18V27','#7151b7',4)
        +path('M20 80H38 M62 80H80','#b19ae5',3)],
    piercing: ['Penetrating chevrons', path('M19 18 27 23 19 28 M32 18 40 23 32 28 M45 18 53 23 45 28 M58 18 66 23 58 28 M71 18 79 23 71 28','#269d83',3)],
    ricochet: ['Bank-shot ribbon', path('M17 24 29 17 43 25 57 17 71 25 84 18','#cf4f9f',3.5)
        +path('M18 72 23 80 33 76','#f090c9',3)],
    mortar: ['Range arcs', path('M17 27Q50 7 83 27 M23 27Q50 15 77 27','#4772be',3)
        +dots([[19,78],[26,80],[33,81]],'#7d9ee1',2)],
    executioner: ['Cut marks', path('M24 17 18 29 M38 17 32 29 M52 17 46 29 M66 17 60 29 M80 17 74 29','#e39437',4)
        +path('M70 79H82','#a75d30',3)],
    frost: ['Icy crown', '<path d="M16 17H84V25L76 20 68 29 60 21 50 28 40 20 30 29 23 21 16 26Z" fill="#5dc7ed"/>'
        +path('M18 77 22 82 27 77 M75 82 80 77','#92e2f8',2.5)],
    lightning: ['Electric zigzags', path('M18 21H32L38 16 43 27 49 20H62L68 16 73 27 79 21H85','#d6a717',3.5)
        +path('M18 72 23 77 18 83','#f1ce44',3)],
    venom: ['Venom drips', '<path d="M16 17H84V23H74V29H69V23H56V26H51V22H36V30H31V23H20V27H16Z" fill="#83af3f"/>'
        +dots([[78,77],[73,82],[19,79]],'#b1d96a',2.3)],
    acid: ['Caustic bubbles', dots([[20,21],[30,24],[41,20],[53,23],[65,20],[78,24]],'#c04f94',3.3)
        +dots([[23,18],[58,18],[80,76],[73,81]],'#f3afd4',1.8)],
    gale: ['Wind channels', path('M16 20H48Q58 20 53 16 M16 26H67Q79 26 74 18 M68 80H84','#8297d0',3)],
    gravity: ['Orbital arcs', path('M17 24Q50 10 83 24 M23 20Q50 31 77 20','#9370c3',3)
        +dots([[31,18],[75,25],[21,79]],'#c1a4ec',2.7)],
    time: ['Clockwork ticks', path('M20 23 22 18 M31 21 32 16 M43 20V15 M56 20V15 M68 21 67 16 M79 23 77 18','#299cae',2.5)
        +path('M18 78Q27 84 35 80 M76 78H82V72','#6bd7df',3)],
    silence: ['Broken signal', path('M17 21H31 M38 21H47 M55 21H64 M72 21H84','#9d7ec4',4)
        +path('M21 17 17 26 M78 75 83 82','#bca2df',2.5)],
    beacon: ['Sunrise rays', path('M21 26 18 20 M33 22 30 16 M45 20V15 M57 20 60 15 M69 23 74 17 M79 28 85 24','#ce9850',3)
        +path('M30 27Q50 17 70 27','#f4c775',3)],
    dispel: ['Cut crystal', path('M17 24 24 17 31 24 24 28Z M38 22 44 17 50 22 44 27Z M59 22 65 17 71 22 65 27Z M77 22 83 17','#409fbd',2.5)],
    warden: ['Fortress edge', '<path d="M17 26V17H26V22H35V17H44V22H54V17H63V22H73V17H83V26Z" fill="#aa8541"/>'
        +path('M18 73V82H28 M72 82H82V73','#d4b775',3)],
    haste: ['Speed streaks', path('M17 18H58 M17 23H73 M17 28H46 M67 18 77 23 67 28','#25a985',3)
        +path('M72 78H84','#64dcb5',3)],
    scope: ['Focusing brackets', path('M17 28V17H29 M39 21H61 M71 17H83V28 M48 17V25 M52 17V25','#8077c4',2.6)],
    amplifier: ['Resonance bars', path('M19 25V20 M28 27V17 M37 28V15 M46 26V18 M55 27V17 M64 28V15 M73 26V18 M82 25V20','#d25c70',3)
        +path('M19 80Q25 74 31 80','#ef99a3',3)],
    catalyst: ['Reaction lattice', path('M17 25 25 17 33 25 41 17 49 25 57 17 65 25 73 17 81 25 M17 21H81','#7fac42',2.6)],
    conductor: ['Connected circuit', path('M17 23H29V18H43V25H57V18H71V23H83','#c88b35',2.7)
        +dots([[17,23],[43,25],[71,18],[83,23]],'#efb957',2.1)],
    oracle: ['Fortune ripples', path('M17 22Q26 14 35 22T53 22T71 22T89 22 M17 27Q26 19 35 27T53 27T71 27T89 27','#389e97',2.7)
        +dots([[22,78],[78,78]],'#7acfc2',2.2)],
    mint: ['Coin milling', path('M18 17V25 M25 17V25 M32 17V25 M39 17V25 M46 17V25 M53 17V25 M60 17V25 M67 17V25 M74 17V25 M81 17V25','#b44d8b',2)
        +path('M18 79H82','#e898c3',3)],
    bounty: ['Reward tassels', path('M18 17V27L24 23 30 27V17 M38 17V27L44 23 50 27V17 M58 17V27L64 23 70 27V17 M78 17V27','#388c62',2.8)],
    loaded: ['Weighted corners', '<path d="M16 16H29V25H16Z M36 16H49V25H36Z M56 16H69V25H56Z M76 16H84V25H76Z" fill="#dd6950"/>'
        +path('M18 74V82H30 M73 82H82V74','#efa481',3.5)],
    battery: ['Charge cells', '<path d="M18 18H29V26H18Z M34 18H45V26H34Z M50 18H61V26H50Z M66 18H77V26H66Z" fill="#8167bd"/>'
        +path('M81 20V24 M18 78H28 M23 73V83','#ac92df',2.4)]
};
export const FACE_ART = Object.fromEntries(Object.entries(FACE_PATTERNS).map(([key,[name,art]]) => {
    const id = key === 'hyperion' ? key : `roster-${key}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100"><defs><clipPath id="face"><rect x="14" y="14" width="72" height="72" rx="10"/></clipPath></defs><g clip-path="url(#face)">${art}</g></svg>`;
    return [id, { name, texture: `die-face-${key}`, url: `data:image/svg+xml;base64,${btoa(svg)}` }];
}));
