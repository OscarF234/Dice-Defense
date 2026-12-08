import { HYPERION } from '../game/config.js';
import { CASINO_ART, DICE_LOOKS } from './config.js';
import { ROSTER_100, RARITIES } from './roster100.js';

// Innate effects and evolution descriptions live here. Skill gates and boss
// black-chip costs live in blackChips.js.
export const DICE_EFFECTS = {
    ice: { slow: .75, improvedSlow: .55, duration: 2, improvedDuration: 3, freeze: .45, bossMinimumSpeed: .65, blizzardRadius: 55 },
    storm: { jumps: 2, radius: 85, falloff: .7, shieldBonus: .5, finalRadius: 115 },
    venom: { duration: 3, finalDuration: 6, tick: .5, dpsRatio: .25, stacks: 3, finalStacks: 5, spreadRadius: 42 },
    luck: { rewardBonus: .2, improvedBonus: .35, finalBonus: .5, finalCritical: 3 },
    support: { radius: 130, haste: 1.18, finalHaste: 1.3, power: 1.12, extraRange: 20 },
    blast: { extraRadius: 20, armorPiercing: .4, shockEvery: 4, shockRadius: 90, shockDamage: .7 },
    prism: { strength: .6, improvedStrength: .8, range: 150, improvedRange: 260 },
    magnet: { pull: 28, improvedPull: 40, bossFactor: .25, cooldown: 2.5, slow: .72, slowDuration: 1.4, groupRadius: 48 },
    shatter: { shieldBonus: 1.25, improvedShieldBonus: 2, armorPiercing: .25, mark: .12, improvedMark: .2, markDuration: 2.5, groupRadius: 50 },
    echo: { radius: 90, improvedRadius: 130, ratio: .65, improvedRatio: .85, finalJumps: 2 },
    roulette: { critical: 2, improvedCritical: 2.7, slow: .68, slowDuration: 1.6, areaRadius: 48, areaRatio: .65, chainRatio: .8 }
};
// Each die has one clear matchup. The shared trait resolver matches any listed
// trait once, so multi-trait enemies never double-dip the same specialty.
export const DICE_COMBAT_DESCRIPTIONS = Object.freeze({
    hyperion: 'Fires burning shots; every fifth attack bursts and damages nearby enemies.',
    ice: 'Icy shots slow enemies and can freeze groups with Blizzard.',
    storm: 'Lightning jumps between nearby enemies and damages shields.',
    venom: 'Repeated hits stack poison that keeps damaging enemies.',
    luck: 'Critical shots and credited kills can earn extra regular chips.',
    support: 'Boosts nearby dice with attack speed, damage, and range auras.',
    blast: 'Explosive shots hit groups and break through armor.',
    prism: 'Copies elemental effects from nearby dice onto its attacks.',
    magnet: 'Pulls enemies backward and can slow nearby groups.',
    shatter: 'Breaks shields and marks enemies for extra allied damage.',
    echo: 'Repeats attacks on nearby enemies for additional hits.',
    roulette: 'Cycles through critical, slow, area, and chain attacks.',
    ...Object.fromEntries(ROSTER_100.map(die => [die.id, die.ability]))
});
export const DICE_SPECIALTIES = Object.freeze({
    hyperion: { traits: ['regenerating', 'undead'], damageBonus: .22, burnBonus: .30, label: 'Scorches regenerating and undead foes' },
    ice: { traits: ['fast', 'flying'], damageBonus: .20, label: 'Catches fast and flying foes' },
    storm: { traits: ['shielded', 'swarm'], shieldDamageBonus: .45, damageBonus: .12, label: 'Chains through swarms and breaks shields' },
    venom: { traits: ['regenerating', 'boss'], damageBonus: .16, label: 'Poisons regenerators and bosses' },
    luck: { traits: ['normal', 'swarm'], attackSpeedBonus: .22, label: 'Rolls faster against basic crowds' },
    support: { traits: ['support', 'summoner'], damageBonus: .28, label: 'Picks off enemy support and summoners' },
    blast: { traits: ['armored', 'swarm'], damageBonus: .20, armorPiercing: .18, label: 'Blasts armor and dense groups' },
    prism: { traits: ['magical', 'ethereal'], damageBonus: .26, label: 'Refracts through magical spirits' },
    magnet: { traits: ['fast', 'beast'], damageBonus: .16, label: 'Pulls rushing beasts back' },
    shatter: { traits: ['armored', 'shielded'], damageBonus: .22, label: 'Fractures armored and shielded foes' },
    echo: { traits: ['flying', 'swarm'], damageBonus: .18, label: 'Echoes through flying swarms' },
    roulette: { traits: ['magical', 'boss'], damageBonus: .24, label: 'High stakes against magical bosses' },
    ...Object.fromEntries(ROSTER_100.filter(die => die.traits.length).map(die => [die.id,
        { traits: die.traits, damageBonus: .12, label: die.advantage }]))
});
const node = (name, description, cost) => ({ name, description, cost });
export const DICE_SKILLS = {
    ice: [node('Deep Chill', 'Slow lasts 3 seconds.', 75), node('Cold Snap', 'Hits slow enemies by 45%. Bosses retain at least 65% speed.', 145), node('Blizzard', 'Every fourth hit freezes and chills a nearby group.', 260)],
    storm: [node('Forked Lightning', 'Lightning chains to one additional enemy.', 75), node('Overcharge', 'Deal 50% more damage to shields without bypassing them.', 145), node('Thunder Network', 'One more chain jump, with increased jump range.', 260)],
    venom: [node('Concentrated Venom', 'Poison stacks up to four times.', 75), node('Contagion', 'Direct hits also poison nearby enemies.', 145), node('Toxic Bloom', 'Poison lasts 6 seconds and stacks five times.', 260)],
    luck: [node('Chip Collector', 'Credited kills grant 35% bonus chips.', 75), node('Lucky Streak', 'Critical shots occur every fourth attack.', 145), node('Jackpot', 'Critical shots deal triple damage; credited kills grant 50% bonus chips.', 260)],
    support: [node('Heart of Gold', 'Nearby allies gain 12% attack damage.', 75), node('Good Company', 'Nearby allies gain 20 range.', 145), node('Full Hearts', 'Nearby allies attack 30% faster. Strongest Heart aura wins.', 260)],
    blast: [node('Wider Blast', 'Explosion radius increases by 20.', 75), node('Crack the Vault', 'Ignore 40 percentage points of physical armor reduction.', 145), node('Aftershock', 'Every fourth shot adds a second, 70%-damage shockwave.', 260)],
    prism: [node('Brighter Echo', 'Copied elemental effects increase to 80% strength.', 75), node('Wide Spectrum', 'Can copy allies within 260 range.', 150), node('Double Refraction', 'Every fourth shot copies two different nearby elemental dice.', 300)],
    magnet: [node('Tighter Grip', 'Pulled enemies are slowed briefly.', 75), node('Magnetic Field', 'Pull nearby enemies with the target.', 150), node('Polarity Surge', 'Increase pull distance and field radius.', 300)],
    shatter: [node('Piercing Edge', 'Shots ignore 25% of physical armor.', 75), node('Deep Fracture', 'Fractured enemies take 20% more damage from all dice.', 150), node('Chain Fracture', 'Fracture nearby enemies when a shot lands.', 300)],
    echo: [node('Clear Echo', 'Echo shots deal 85% damage.', 75), node('Long Echo', 'Increase echo range to 130.', 150), node('Double Echo', 'Burst shots jump to two other enemies.', 300)],
    roulette: [node('Loaded Wheel', 'Critical face deals 2.7× damage.', 75), node('Wide Bet', 'Area face reaches farther and slows last longer.', 150), node('Full Spin', 'Every fourth face chains to two enemies.', 300)],
    ...Object.fromEntries(ROSTER_100.map(die => [die.id, [
        node(`Focused ${die.name}`, `${die.ability} Skill tier 1: +8% damage and +4 range.`, 150),
        node(`Empowered ${die.name}`, `${die.ability} Skill tier 2: +16% damage and +8 range.`, 330),
        node(`Mastered ${die.name}`, `${die.ability} Skill tier 3: +24% damage and +12 range.`, 726)
    ]]))
};
const stats = {
    ice: [13, .85, 168, 4, 1.2, 'magical'], storm: [12, 1, 155, 5, 1.2, 'magical'],
    venom: [10, .95, 160, 5, 1.4, 'magical'], luck: [17, .8, 165, 5, 2.4, 'physical'],
    support: [8, .6, 145, 6, 1.2, 'magical'], blast: [32, .5, 155, 1, 1, 'physical'], prism: [17, .8, 160, 4, 1.2, 'magical'],
    magnet: [12, .8, 160, 1000000, 1, 'magical'], shatter: [15, .75, 155, 1000000, 1, 'physical'],
    echo: [13, .85, 160, 4, 1, 'magical'], roulette: [16, .9, 155, 1000000, 1, 'magical']
};
export const DICE_CATALOG = DICE_LOOKS.filter(look => !look.roster && look.id !== 'fire').map((look, i) => {
    const [damage, attacksPerSecond, range, burstEvery, burstMultiplier, damageType] = stats[look.id];
    return { id: look.id, name: look.name, title: look.type, portrait: CASINO_ART.dice.url,
        scrollCost: [1, 2, 2, 3, 2, 3, 4, 3, 3, 3, 4][i], art: { ...CASINO_ART[look.atlas ?? 'dice'], frame: look.frame },
        definition: { ...HYPERION, id: look.id, name: look.name, title: look.type, damage, attacksPerSecond,
            range, burstEvery, burstMultiplier, damageType, splashRadius: look.id === 'blast' ? 65 : 0,
            splashRatio: look.id === 'blast' ? .65 : 0,
            upgrade: { ...HYPERION.upgrade, damageGrowth: 1.32, speedGrowth: 1.045, rangePerLevel: 3, burstPerLevel: 0, splashPerLevel: 0 } } };
});

const categoryStats = [
    [17, .9, 172, 'physical'], [15, .85, 165, 'fire'], [19, .7, 180, 'fire'],
    [14, .8, 175, 'magical'], [16, .85, 165, 'magical'], [11, .7, 160, 'magical'],
    [10, .55, 155, 'magical'], [9, .8, 155, 'magical'], [14, .85, 165, 'physical'],
    [19, .65, 185, 'magical']
];
export const ROSTER_CATALOG = Object.freeze(ROSTER_100.map(die => {
    const rarity = RARITIES[die.rarity], [baseDamage, baseSpeed, baseRange, damageType] = categoryStats[die.category];
    const look = DICE_LOOKS.find(item => item.heroId === die.id);
    const heavy = ['Cannon', 'Sniper', 'Mortar', 'Battery', 'Comet', 'Crown'].includes(die.name);
    const support = [6, 7].includes(die.category);
    const damage = Math.round(baseDamage * rarity.damage * (heavy ? 1.45 : support ? .75 : 1));
    const attacksPerSecond = baseSpeed * rarity.speed * (heavy ? .7 : die.name === 'Dart' ? 1.7 : 1);
    return { ...die, title: die.ability, portrait: look.artUrl, scrollCost: 1,
        art: { key: look.texture, url: look.artUrl },
        definition: { ...HYPERION, id: die.id, name: die.name, title: die.ability,
            damage, attacksPerSecond, range: baseRange + (die.name === 'Sniper' ? 100 : 0),
            damageType, splashRadius: 0, splashRatio: 0, burstEvery: 1000000, burstMultiplier: 1,
            projectileSpeed: 510, rarity: die.rarity, rosterNumber: die.number,
            upgrade: { ...HYPERION.upgrade, cost: Math.ceil(95 * rarity.upgrade),
                costGrowth: 1.6, damageGrowth: 1.29, speedGrowth: 1.04,
                maxRange: die.name === 'Sniper' ? 350 : 265, rangePerLevel: 3,
                burstPerLevel: 0, splashPerLevel: 0 } } };
}));
