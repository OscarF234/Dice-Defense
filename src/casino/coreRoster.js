import { ARTIFACT_PRESENTATION } from './artifactPresentation.js';
// The active collection. Historical IDs and definitions remain loadable.
export const CORE_ROSTER_VERSION = 1;
export const CORE_DICE_NAMES = ['Dart', 'Cannon', 'Sniper', 'Gatling', 'Piercing', 'Ricochet', 'Mortar', 'Executioner',
    'Frost', 'Lightning', 'Venom', 'Acid', 'Gale', 'Gravity', 'Time', 'Silence', 'Beacon', 'Dispel', 'Warden',
    'Haste', 'Scope', 'Amplifier', 'Catalyst', 'Conductor', 'Oracle', 'Mint', 'Bounty', 'Loaded', 'Battery'];
export const coreId = name => `roster-${name.toLowerCase().replaceAll(' ', '-')}`;
export const CORE_DICE_IDS = new Set(['hyperion', ...CORE_DICE_NAMES.map(coreId)]);
export const isCoreDie = id => CORE_DICE_IDS.has(id);

// Redundant elemental/dragon designs become evolutions of these core units.
// Explicit role mapping is also used to preserve ownership during migration.
const families = {
    hyperion: ['Flame', 'Flame Dragon', 'Ancient Dragon', 'Phoenix', 'Solar'],
    Frost: ['Frost Dragon', 'Frostbite', 'Moon Dragon', 'Lunar'],
    Lightning: ['Thunder Dragon', 'Thunder', 'Echo'],
    Cannon: ['Scatter', 'Jackpot', 'Explosive'], Mortar: ['Mine', 'Earthquake'],
    Piercing: ['Obsidian Dragon', 'Thorn'], Ricochet: ['Boomerang', 'Prism', 'Crystal Dragon', 'Hydra Dragon'],
    Executioner: ['Wolf'], Sniper: ['Comet'],
    Venom: ['Spore', 'Mushroom', 'Serpent', 'Hydra'], Acid: ['Curse', 'Hex'],
    Gale: ['Repulsion', 'Tidal', 'Leviathan', 'Portal'], Gravity: ['Magnet', 'Black Hole', 'Void'],
    Time: ['Chronos', 'Quicksand', 'Glue', 'Chain', 'Vine', 'Coral'],
    Silence: ['Rune', 'Spellbook'], Warden: ['Harmony'], Haste: ['Jade Dragon', 'Tempo'],
    Amplifier: ['Crown', 'Dragon Emperor', 'Golden Dragon'], Conductor: ['Relay', 'Bee'],
    Oracle: ['Mirror', 'Wildcard', 'Quantum', 'Constellation', 'Eclipse'],
    Mint: ['Vault', 'Dividend', 'Treasure', 'Interest', 'Collector'], Bounty: ['Coupon', 'Gambit', 'Cashback'],
    Loaded: ['Lucky', 'Snake Eyes', 'Doubles', 'Roulette', 'Coinflip', 'High Roller', 'Comeback']
};
export const RETIRED_DICE_MAP = Object.fromEntries(Object.entries(families).flatMap(([target, names]) =>
    names.map(name => [coreId(name), target === 'hyperion' ? target : coreId(target)])));
Object.assign(RETIRED_DICE_MAP, { ice: coreId('Frost'), storm: coreId('Lightning'), venom: coreId('Venom'),
    luck: coreId('Loaded'), support: coreId('Haste'), blast: coreId('Cannon'), prism: coreId('Ricochet'),
    magnet: coreId('Gravity'), shatter: coreId('Dispel'), echo: coreId('Ricochet'), roulette: coreId('Loaded') });
export const conversionTarget = id => isCoreDie(id) ? id : RETIRED_DICE_MAP[id];

export function skillPips(hero) {
    return Math.min(6, 1 + (hero?.definition?.id === 'hyperion'
        ? hero.solarSkills?.purchased?.length ?? 0 : hero?.diceSkills?.tier ?? 0));
}

export const PIP_POSITIONS = {
    1: [[0,0]], 2: [[-1,-1],[1,1]], 3: [[-1,-1],[0,0],[1,1]],
    4: [[-1,-1],[1,-1],[-1,1],[1,1]], 5: [[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],
    6: [[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]
};
export function artPipPositions(count) {
    const n = Math.min(6, Math.max(1, Math.floor(count)));
    const { pipGap, faceCenterY } = ARTIFACT_PRESENTATION;
    return PIP_POSITIONS[n].map(([x,y]) => [x*pipGap, faceCenterY-.5+y*pipGap]);
}
export const pipMarkup = (count, overArt = false) => (overArt
    ? artPipPositions(count).map(([x,y]) => [50+x*100,50+y*100])
    : PIP_POSITIONS[Math.min(6, Math.max(1, count))].map(([x,y]) => [50+x*25,50+y*25]))
    .map(([x,y]) => `<i style="left:${x}%;top:${y}%"></i>`).join('');
export function collectionPips(sim, id) {
    const hero = sim.towers.find(h => h.definition.id === id);
    if (hero) return skillPips(hero);
    const raw = sim.storedDice?.get(id);
    return skillPips({ definition: { id }, diceSkills: raw?.diceSkills, solarSkills: raw?.skills });
}
