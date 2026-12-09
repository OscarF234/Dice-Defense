import { pipMarkup } from './coreRoster.js';
import { FACE_VEIL_URL } from './artifactPresentation.js';
import { CORE_ART, CORE_DIE_COLORS, SHARED_DIE_RIM, FINISHED_DICE_ART } from './coreArt.js';
import { FACE_ART } from './diceFaceArt.js';
import { formatNumber } from '../game/utils/format.js';
import { ROSTER_100 } from './roster100.js';
import { rosterArtUrl } from './rosterArt.js';
import { CASINO_ENEMIES } from '../game/enemies/casinoRoster.js';
import { collectibleLook } from './diceArtStyle.js';

export const CASINO_ART = Object.freeze({
    dice: { key: 'casino-dice', url: new URL('./assets/dice-atlas-flat.png', import.meta.url).href, columns: 4, rows: 2 },
    diceExtra: { key: 'casino-dice-extra', url: new URL('./assets/dice-extra-atlas.png', import.meta.url).href, columns: 2, rows: 2 },
    enemies: { key: 'casino-enemies', url: new URL('./assets/enemies-atlas.png', import.meta.url).href, columns: 5, rows: 4 },
    enemiesExtra: { key: 'casino-enemies-extra', url: new URL('./assets/enemies-extra-atlas.png', import.meta.url).href, columns: 2, rows: 2 }
});
export const CASINO_STYLE = {
    ink: 0x100d0f, backdrop: 0x100d0f, felt: 0x292528, gold: 0xe24851,
    mint: 0xe8e6e7, pink: 0xd9434d, blue: 0xbfc0c3, route: 0xe4e1e2,
    dieSize: 82, enemySize: 96, bossSize: 132, maxParticles: 64
};
export const CHIP_SYMBOL = '◉';
export const chipPrice = amount => `${CHIP_SYMBOL} ${amount}`;
export const chipIcon = (black = false, gold = false) => `<span class="casino-chip-icon${black ? ' black' : gold ? ' gold' : ''}" aria-hidden="true"></span>`;
export const DICE_LOOKS = [
    { id: 'fire', name: 'Fire Die', type: 'BURN / AREA', color: '#ff9755', rarity: 'STARTER', frame: 0, heroId: 'hyperion',
        texture: 'starter-fire', artUrl: new URL('./assets/starter-fire.webp', import.meta.url).href, artMotion: 'flame', artEffect: 'ember' },
    { id: 'ice', name: 'Ice Die', type: 'FREEZE', color: '#5ae5ff', rarity: 'SUMMONABLE', frame: 1, heroId: 'ice' },
    { id: 'storm', name: 'Storm Die', type: 'CHAIN', color: '#73a0ff', rarity: 'SUMMONABLE', frame: 2, heroId: 'storm' },
    { id: 'venom', name: 'Venom Die', type: 'POISON', color: '#c1f550', rarity: 'SUMMONABLE', frame: 3, heroId: 'venom' },
    { id: 'luck', name: 'Lucky Die', type: 'LUCK', color: '#ff7cc9', rarity: 'SUMMONABLE', frame: 4, heroId: 'luck' },
    { id: 'support', name: 'Heart Die', type: 'SUPPORT', color: '#5ff2c5', rarity: 'SUMMONABLE', frame: 5, heroId: 'support' },
    { id: 'blast', name: 'Blast Die', type: 'EXPLOSIVE', color: '#ff7886', rarity: 'SUMMONABLE', frame: 6, heroId: 'blast' },
    { id: 'prism', name: 'Prism Die', type: 'SPECIAL', color: '#c797ff', rarity: 'SUMMONABLE', frame: 7, heroId: 'prism' },
    { id: 'magnet', name: 'Magnet Die', type: 'PATH CONTROL', color: '#57ddd5', rarity: 'SUMMONABLE', frame: 0, atlas: 'diceExtra', heroId: 'magnet' },
    { id: 'shatter', name: 'Shatter Die', type: 'SHIELD BREAK', color: '#ffbf68', rarity: 'SUMMONABLE', frame: 1, atlas: 'diceExtra', heroId: 'shatter' },
    { id: 'echo', name: 'Echo Die', type: 'MULTI TARGET', color: '#ba90ff', rarity: 'SUMMONABLE', frame: 2, atlas: 'diceExtra', heroId: 'echo' },
    { id: 'roulette', name: 'Roulette Die', type: 'ROTATING EFFECT', color: '#ff6d91', rarity: 'SUMMONABLE', frame: 3, atlas: 'diceExtra', heroId: 'roulette' },
    ...ROSTER_100.map(die => ({ id: die.id, heroId: die.id, name: die.name, type: die.ability,
        color: die.color, rarity: die.rarity.toUpperCase(), texture: `roster-die-${die.number}`,
        artUrl: rosterArtUrl(die), roster: true, dragon: die.dragon, ...collectibleLook(die) }))
];
for (const look of DICE_LOOKS) if (CORE_ART[look.heroId]) Object.assign(look, { artUrl: CORE_ART[look.heroId], texture: FINISHED_DICE_ART[look.heroId] ? `collectible-${look.heroId}` : 'core-die-body', cleanArt: true, illustratedArt: !!FINISHED_DICE_ART[look.heroId], color: CORE_DIE_COLORS[look.heroId], faceArt: FINISHED_DICE_ART[look.heroId] ? null : FACE_ART[look.heroId] });
export const ENEMY_NAMES = {
    slime: 'Chip Slime', satyr: 'Speed Imp', stoneGolem: 'Vault Guard', goblin: 'Chip Goblin', troll: 'Troll',
    harpy: 'Flutter', shieldGuardian: 'Bubble Guard', darkPriest: 'Card Dealer', phantom: 'Ghost Chip', cursedSpirit: 'Hex Chip',
    minotaur: 'Bull Rush', mimic: 'Prize Mimic', coinScarab: 'Coin Scarab', mirrorWisp: 'Mirror Wisp',
    bannerSquire: 'Banner Squire', rookSentinel: 'Rook Sentinel', aegisBearer: 'Guard Captain', shapeshifter: 'Prism Blob',
    chronoWraith: 'Tick Tock', necromancer: 'Trick Dealer', hydra: 'Triple Slime', cyclops: 'Big Eye', medusa: 'Hex Queen', cerberus: 'Triple Trouble',
    ...Object.fromEntries(CASINO_ENEMIES.map(enemy => [enemy.id, enemy.name]))
};
// Display names only. All existing IDs, effects, costs and save records stay intact.
export const CASINO_WORDS = [
    ['Stone Golem', 'Vault Guard'], ['Goblin Horde', 'Chip Goblins'], ['Shield Guardian', 'Bubble Guard'],
    ['Dark Priest', 'Card Dealer'], ['Cursed Spirit', 'Hex Chip'], ['Arcane Shapeshifter', 'Prism Blob'],
    ['Aegis Bearer', 'Guard Captain'], ['Chrono Wraith', 'Tick Tock'], ['Necromancer', 'Trick Dealer'],
    ['Minotaur', 'Bull Rush'], ['Hydra', 'Triple Slime'], ['Cyclops', 'Big Eye'], ['Medusa', 'Hex Queen'], ['Cerberus', 'Triple Trouble'],
    ['Hyperion', 'Fire Die'], ['HYPERION', 'FIRE DIE'], ['Sun Titan', 'FIRE DIE'], ['SUN TITAN', 'FIRE DIE'],
    ['Titan of heavenly light', 'Starter · Burn & splash'], ['Solar Awakening', 'Hot Streak'], ['Sunscorch', 'Afterburn'],
    ['Solar Shot', 'Fire Shot'], ['Solar Burst', 'Fire Burst'], ['Solar Chariot', 'Chip Runner'], ['Celestial Circuit', 'Royal Circuit'],
    ['Eternal Dawn', 'Lucky Aura'], ['Radiant Blessing', 'Lucky Charm'], ['First Light', 'Spotlight'], ['Path of the Sun', 'Fire Die · Evolutions'],
    ['Sunfire', 'Wildfire'], ['Dawn', 'Lucky Charm'], ['Illuminated', 'Marked'], ['solar path', 'evolution'],
    ['Greek Realm', 'DICE COLLECTION'], ['THE GREEK REALM', 'DICE COLLECTION'], ['Hall of Summoning', 'Dice Collection'],
    ['SUMMON SCROLLS', 'SUMMON TICKETS'], ['scrolls', 'tickets'], ['scroll', 'ticket'], ['SCROLLS', 'TICKETS'], ['SCROLL', 'TICKET'],
    ['DEPLOYED HERO', 'FIRE · STARTER'], ['STARTER HERO', 'STARTER DIE'], ['CHESS TILE', 'DICE SLOT'], ['chess tile', 'dice slot'],
    ['Chess', 'Casino'], ['chess', 'casino'], ['Heroes', 'Dice'], ['heroes', 'dice'], ['hero', 'die'], ['Hero', 'Die'],
    ['guardians', 'dice'], ['guardian', 'die'], ['Guardian', 'Die'], ['gods', 'dice'], ['god', 'die'],
    ['sacred altar', 'dice slot'], ['altar', 'slot'], ['Gold', 'Chips'], ['gold', 'chips'], ['GOLD', 'CHIPS']
];
export function casinoText(text) {
    let result = String(text);
    for (const [from, to] of CASINO_WORDS) {
        if (from === 'Hydra') result = result.replace(/\bHydra\b(?! Dragon)/g, to);
        else if (from.toLowerCase() === 'gold') result = result.replace(
            new RegExp(`\\b${from}\\b(?!\\s+[Cc][Hh][Ii][Pp][Ss]\\b)`, 'g'), to);
        else if (/^[A-Za-z]+$/.test(from)) result = result.replace(new RegExp(`\\b${from}\\b`, 'g'), to);
        else result = result.replaceAll(from, to);
    }
    result = result.replace(/\b(\d[\d,.]*(?:e[+-]?\d+)?(?:Qa|Qi|Sx|Sp|Oc|No|[KMBT])?)\s+chips\b/gi,
        (_, amount) => {
            const number = Number(amount.replaceAll(',', ''));
            return chipPrice(Number.isFinite(number) ? formatNumber(number) : amount);
        });
    return result.replaceAll('Â·', '·').replaceAll('Ã—', '×').replaceAll('â†’', '→').replaceAll('â€”', '—');
}
export function diePortrait(look = DICE_LOOKS[0], extra = '', pips = 1) {
    if (typeof look === 'number') look = { frame: look };
    if (look?.artUrl) return `<span class="casino-die-art ${look.cleanArt ? 'casino-clean-die' : ''} ${look.illustratedArt ? 'casino-collectible-die' : ''} ${extra}" style="--die-tint:${look.color};--die-rim:url('${SHARED_DIE_RIM}');--die-atlas:url('${look.artUrl}');--die-size:100% 100%;--die-x:0%;--die-y:0%" aria-hidden="true">${look.cleanArt && !look.illustratedArt ? '<span class="casino-die-tint"></span>' : ''}${look.illustratedArt ? `<span class="casino-die-veil" style="background-image:url('${FACE_VEIL_URL}')"></span>` : ''}${look.faceArt ? `<span class="casino-die-feature" style="background-image:url('${look.faceArt.url}')"></span>` : ''}${look.cleanArt ? `<span class="casino-skill-pips">${pipMarkup(pips, look.illustratedArt)}</span>` : ''}</span>`;
    const art = CASINO_ART[look.atlas ?? 'dice'], frame = look.frame ?? 0;
    return `<span class="casino-die-art ${extra}" style="--die-atlas:url('${art.url}');--die-size:${art.columns * 100}% ${art.rows * 100}%;--die-x:${frame % art.columns * 100 / (art.columns - 1)}%;--die-y:${Math.floor(frame / art.columns) * 100 / (art.rows - 1)}%" aria-hidden="true"></span>`;
}
export function diePose(time, id, pulse = 0, reducedMotion = false) {
    const idle = reducedMotion ? 0 : Math.sin(time / 460 + id * 1.7);
    return { lift: reducedMotion ? 0 : idle * 1.2, scaleX: 1 + pulse * .12, scaleY: 1 - pulse * .07,
        angle: reducedMotion ? 0 : idle * .012 + pulse * .10 };
}

