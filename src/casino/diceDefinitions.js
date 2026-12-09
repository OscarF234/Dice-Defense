import { CORE_SKILLS } from './coreSkills.js';
import { HYPERION } from '../game/config.js';
import { CASINO_ART, DICE_LOOKS } from './config.js';
import { ROSTER_100 } from './roster100.js';
import { DICE_LEVEL_BALANCE as LEVEL, rosterStats } from './rosterBalance.js';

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
    support: 'Boosts one chosen die with attack speed, damage, and range at any distance.',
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
        { traits: die.traits, damageBonus: rosterStats(die).traitBonus, label: die.advantage }]))
});
const node = (name, description, cost) => ({ name, description, cost });
export const DICE_SKILLS = {
    ice: [node('Deep Chill', 'Slow lasts 3 seconds.', 75), node('Cold Snap', 'Hits slow enemies by 45%. Bosses retain at least 65% speed.', 145), node('Blizzard', 'Every fourth hit freezes and chills a nearby group.', 260)],
    storm: [node('Forked Lightning', 'Lightning chains to one additional enemy.', 75), node('Overcharge', 'Deal 50% more damage to shields without bypassing them.', 145), node('Thunder Network', 'One more chain jump, with increased jump range.', 260)],
    venom: [node('Concentrated Venom', 'Poison stacks up to four times.', 75), node('Contagion', 'Direct hits also poison nearby enemies.', 145), node('Toxic Bloom', 'Poison lasts 6 seconds and stacks five times.', 260)],
    luck: [node('Chip Collector', 'Credited kills grant 35% bonus chips.', 75), node('Lucky Streak', 'Critical shots occur every fourth attack.', 145), node('Jackpot', 'Critical shots deal triple damage; credited kills grant 50% bonus chips.', 260)],
    support: [node('Heart of Gold', 'Your chosen die gains 12% attack damage at any distance.', 75), node('Good Company', 'Your chosen die gains 20 range.', 145), node('Full Hearts', 'Your chosen die attacks 30% faster. Strongest Heart buff wins.', 260)],
    blast: [node('Wider Blast', 'Explosion radius increases by 20.', 75), node('Crack the Vault', 'Ignore 40 percentage points of physical armor reduction.', 145), node('Aftershock', 'Every fourth shot adds a second, 70%-damage shockwave.', 260)],
    prism: [node('Brighter Echo', 'Copied elemental effects increase to 80% strength.', 75), node('Wide Spectrum', 'Can copy allies within 260 range.', 150), node('Double Refraction', 'Every fourth shot copies two different nearby elemental dice.', 300)],
    magnet: [node('Tighter Grip', 'Pulled enemies are slowed briefly.', 75), node('Magnetic Field', 'Pull nearby enemies with the target.', 150), node('Polarity Surge', 'Increase pull distance and field radius.', 300)],
    shatter: [node('Piercing Edge', 'Shots ignore 25% of physical armor.', 75), node('Deep Fracture', 'Fractured enemies take 20% more damage from all dice.', 150), node('Chain Fracture', 'Fracture nearby enemies when a shot lands.', 300)],
    echo: [node('Clear Echo', 'Echo shots deal 85% damage.', 75), node('Long Echo', 'Increase echo range to 130.', 150), node('Double Echo', 'Burst shots jump to two other enemies.', 300)],
    roulette: [node('Loaded Wheel', 'Critical face deals 2.7× damage.', 75), node('Wide Bet', 'Area face reaches farther and slows last longer.', 150), node('Full Spin', 'Every fourth face chains to two enemies.', 300)],
    ...Object.fromEntries(ROSTER_100.map(die => {
        const paths = [
            [
                [`Marked Opening`, 'Every fourth hit marks its target, making it take 12% more damage from all dice for 3 seconds.'],
                [`Ricochet Mark`, 'Marked hits jump to one nearby enemy and slow both targets for 1.5 seconds.'],
                [`Crippling Finish`, 'Every fourth hit roots non-boss targets for 1 second; bosses are slowed for 0.5 seconds.']
            ],
            [
                [`Elemental Spread`, 'Every fourth hit marks its target and spreads a brief slow to nearby enemies.'],
                [`Resonant Field`, 'The spread reaches farther and leaves a slowing field for 2 seconds.'],
                [`Elemental Overload`, 'Marked enemies share their burn, poison, or slow with nearby enemies when struck.']
            ],
            [
                [`Dragon Pulse`, 'Every fifth hit burns its target and briefly slows nearby enemies.'],
                [`Dragon Bond`, 'Dragon Pulses grant your chosen die 15% faster attacks for 2 seconds at any distance.'],
                [`Elder Roar`, 'Every fifth hit also silences nearby enemies for 1 second and marks them for 3 seconds.']
            ],
            [
                [`Arcane Snare`, 'Every fourth hit pulls its target backward and silences it for 1 second.'],
                [`Rift Collapse`, 'The snare also pulls nearby enemies and slows them for 1.5 seconds.'],
                [`Spellbreak Sigil`, 'Snared enemies take 20% more damage from all dice for 3 seconds.']
            ],
            [
                [`Lucky Break`, 'A roll of 6 marks the target and chains a slow to one nearby enemy.'],
                [`Loaded Field`, 'A roll of 5 or 6 pulls nearby enemies together and slows them.'],
                [`Jackpot Chain`, 'A roll of 6 marks nearby enemies and roots non-bosses for 0.8 seconds.']
            ],
            [
                [`Control Pulse`, 'Every fourth hit sends a pulse that slows nearby enemies for 2 seconds.'],
                [`Dragnet`, 'Control Pulses also pull nearby enemies backward along the path.'],
                [`Lockdown`, 'Every fourth pulse roots non-boss enemies for 0.8 seconds.']
            ],
            [
                [`Rally Beat`, 'Every fifth hit grants your chosen die 12% faster attacks for 2 seconds at any distance.'],
                [`Rallying Force`, 'Rally also grants your chosen die 10% more damage for 2 seconds.'],
                [`Coordinated Volley`, 'Rally triggers every fourth hit and lasts 3 seconds.']
            ],
            [
                [`Marked Contract`, 'Every fourth hit marks its target for a capped 20% bonus kill reward.'],
                [`Bounty Network`, 'The reward mark spreads to one nearby enemy and lasts 5 seconds.'],
                [`High Stakes`, 'Marked bosses grant an additional capped 15% reward when defeated.']
            ],
            [
                [`Wild Growth`, 'Every fourth hit poisons its target and roots it briefly.'],
                [`Spore Trail`, 'The poison spreads to nearby enemies and lasts 4 seconds.'],
                [`Thornbloom`, 'Every fourth hit roots non-bosses for 1 second and spreads poison in a wider radius.']
            ],
            [
                [`Cosmic Link`, 'Every fifth hit marks its target and chains to one nearby enemy.'],
                [`Gravitic Constellation`, 'Cosmic Links pull nearby enemies together and slow them.'],
                [`Event Horizon`, 'Every fifth hit marks and roots nearby non-boss enemies for 0.8 seconds.']
            ]
        ][die.category];
        return [die.id, paths.map(([name, description], index) => node(`${die.name}: ${name}`, description, [150, 330, 726][index]))];
    }))
};
Object.assign(DICE_SKILLS, CORE_SKILLS);
const stats = {
    ice: [16, .95, 178, 4, 1.2, 'magical'], storm: [18, 1.05, 175, 5, 1.2, 'magical'],
    venom: [16, .95, 175, 5, 1.4, 'magical'], luck: [23, .95, 175, 5, 2.4, 'physical'],
    support: [15, .85, 175, 6, 1.2, 'magical'], blast: [33, .5, 175, 1, 1, 'physical'], prism: [23, .95, 180, 4, 1.2, 'magical'],
    magnet: [18, .85, 180, 1000000, 1, 'magical'], shatter: [20, .85, 180, 1000000, 1, 'physical'],
    echo: [19, .95, 180, 4, 1, 'magical'], roulette: [21, .95, 175, 1000000, 1, 'magical']
};
export const DICE_CATALOG = DICE_LOOKS.filter(look => !look.roster && look.id !== 'fire').map((look, i) => {
    const [damage, attacksPerSecond, range, burstEvery, burstMultiplier, damageType] = stats[look.id];
    return { id: look.id, name: look.name, title: look.type, portrait: CASINO_ART.dice.url,
        scrollCost: [1, 2, 2, 3, 2, 3, 4, 3, 3, 3, 4][i], art: { ...CASINO_ART[look.atlas ?? 'dice'], frame: look.frame },
        definition: { ...HYPERION, id: look.id, name: look.name, title: look.type, damage, attacksPerSecond,
            range, burstEvery, burstMultiplier, damageType, splashRadius: look.id === 'blast' ? 65 : 0,
            splashRatio: look.id === 'blast' ? .65 : 0,
            upgrade: { ...HYPERION.upgrade, cost: LEVEL.cost, costGrowth: LEVEL.costGrowth,
                damageGrowth: LEVEL.damageGrowth, speedGrowth: LEVEL.speedGrowth,
                maxAttacksPerSecond: attacksPerSecond * LEVEL.maxCadenceMultiplier,
                rangePerLevel: 3, burstPerLevel: 0, splashPerLevel: 0 } } };
});

export const ROSTER_CATALOG = Object.freeze(ROSTER_100.map(die => {
    const { damage, attacksPerSecond, range, damageType, role } = rosterStats(die);
    const look = DICE_LOOKS.find(item => item.heroId === die.id);
    return { ...die, title: die.ability, portrait: look.artUrl, scrollCost: 1,
        art: { key: look.texture, url: look.artUrl },
        definition: { ...HYPERION, id: die.id, name: die.name, title: die.ability,
            damage, attacksPerSecond, range, balanceRole: role,
            damageType, splashRadius: 0, splashRatio: 0, burstEvery: 1000000, burstMultiplier: 1,
            projectileSpeed: 510, rarity: die.rarity, rosterNumber: die.number,
            upgrade: { ...HYPERION.upgrade, cost: LEVEL.cost,
                costGrowth: LEVEL.costGrowth, damageGrowth: LEVEL.damageGrowth, speedGrowth: LEVEL.speedGrowth,
                maxAttacksPerSecond: attacksPerSecond * LEVEL.maxCadenceMultiplier,
                maxRange: die.name === 'Sniper' ? 350 : 265, rangePerLevel: 3,
                burstPerLevel: 0, splashPerLevel: 0 } } };
}));
