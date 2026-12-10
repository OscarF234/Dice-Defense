// Presentation only: no damage, targeting, rarity odds, costs or save values.
export const DICE_ART_STYLE = Object.freeze({
    version: 'collectible-toy-v1', sourceSize: 384, artworkExtent: 348,
    light: 'upper-left', outline: '#24162f', shadowAlpha: .28,
    selectionColor: 0xffd975, activationIntervalMs: 160
});

const palettes = [
    '20c8dc f45669 93d329 9d5ce6 20ccbd ed66a2 39d49c 3e8ff5 ff9e30 cd54d8',
    'ff6b40 64dfff 5488ff a9e736 e956aa a4a7f3 c99558 25cbdc ffc343 a18bea',
    'ff8c36 6de3f4 5187ff 8ad631 827191 8de9ed ffc542 3bc785 b69aec e64d79',
    'ffba37 ca76b8 b778ed 22cbe0 7edddb 5586ed e959aa 40d9e9 f76b83 39c77a',
    '8bd327 4488f0 d94757 f1ecd8 a855e5 f05769 69d9a6 4d8aff ff8a32 ac5cdd',
    'f4a136 47c9df d8b66f e8645a 9960de 52d2bb 5999e6 a69bed 63c4f0 f5c344',
    '22c8d6 a49bf0 f17071 96da36 ffac36 bc7be5 53caaa 4699f2 39c4d3 dd7bcb',
    '43d0b8 f46a6f 4888ee 93d743 ec71ae a263df 62b0ec 4ec58f 30b7b7 aa69db',
    'a4d937 3bc993 b797e8 f4c638 f47b96 f46b36 87a9df 41ca89 6ad5df 29a7b2',
    'ffa63d 8754c9 6796ef 4fd6e1 e7b746 796199 48ccbc 687ee9 de64b2 ed5064'
].map(row => row.split(' ').map(hex => `#${hex}`));

export const DICE_RARITY_ART = Object.freeze({
    COMMON: { color: 0xc6deec, alpha: 0 },
    RARE: { color: 0x67caff, alpha: .025 },
    EPIC: { color: 0xc18aff, alpha: .045 },
    LEGENDARY: { color: 0xffd574, alpha: .065 },
    MYTHIC: { color: 0xffa2d3, alpha: .085 }
});

export function collectibleLook(die) {
    const name = die.name;
    let artMotion = 'breathe', artEffect = 'sparkle';
    if (die.dragon) { artMotion = 'dragon'; artEffect = 'dragon'; }
    else if (/Cannon|Gatling|Mortar|Mine|Executioner/.test(name)) { artMotion = 'recoil'; artEffect = 'smoke'; }
    else if (/Fire|Flame|Phoenix|Solar/.test(name)) { artMotion = 'flame'; artEffect = 'ember'; }
    else if (/Frost|Frostbite/.test(name)) { artMotion = 'crystal'; artEffect = 'ice'; }
    else if (/Lightning|Conductor|Battery|Quantum/.test(name)) { artMotion = 'spring'; artEffect = 'electric'; }
    else if (/Sniper|Piercing|Executioner/.test(name)) { artMotion = 'recoil'; artEffect = 'pierce'; }
    else if (/Ricochet|Boomerang|Echo|Relay/.test(name)) { artMotion = 'spring'; artEffect = 'ricochet'; }
    else if (/Gravity|Time|Portal|Lunar|Black Hole|Void|Oracle|Constellation|Chronos|Eclipse|Prism/.test(name)) { artMotion = 'float'; artEffect = 'arcane'; }
    else if (/Thorn|Vine|Spore|Bee|Mushroom|Wolf|Serpent|Coral|Leviathan|Venom|Acid/.test(name)) { artMotion = 'breathe'; artEffect = 'nature'; }
    else if (/Haste|Dart|Boomerang|Gale|Tempo/.test(name)) { artMotion = 'spring'; artEffect = 'wind'; }
    return { color: palettes[die.category][(die.number - 1) % 10], artMotion, artEffect };
}

export function collectiblePose(time, id, pulse, reducedMotion, motion = 'breathe') {
    const idle = reducedMotion ? 0 : Math.sin(time / (motion === 'float' ? 650 : 510) + id * 1.7);
    const attack = reducedMotion ? 0 : Math.max(0, Math.min(1, pulse));
    const recoil = motion === 'recoil';
    return {
        lift: idle * (motion === 'float' ? 1.9 : motion === 'dragon' ? 1.1 : .8),
        scaleX: 1 + attack * (recoil ? .055 : motion === 'crystal' ? .035 : .085),
        scaleY: 1 - attack * (recoil ? .095 : motion === 'crystal' ? .025 : .055),
        angle: reducedMotion ? 0 : idle * (motion === 'crystal' ? .002 : .006) + attack * (recoil ? -.028 : motion === 'spring' ? .035 : .012),
        recoilY: attack * (recoil ? 3.5 : motion === 'spring' ? -1.8 : motion === 'flame' ? -1.2 : 0)
    };
}
