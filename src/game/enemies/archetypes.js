import { CASINO_ENEMIES } from './casinoRoster.js';
const ability = (id, parameters = {}) => ({ id, ...parameters });
const archetype = (id, name, traits, hpMultiplier, speedMultiplier, goldMultiplier, unlockWave, frame, abilities = [], extra = {}) => ({
    id, name, traits, hpMultiplier, speedMultiplier, goldMultiplier, unlockWave, abilities,
    baseDamage: 2, radius: 12, color: 0x94ae8c, art: { frame, height: 46 }, ...extra
});

// All HP is a multiplier of the shared wave reference, never a fixed encounter HP.
export const ENEMY_ARCHETYPES = {
    slime: archetype('slime', 'Slime', ['normal'], 1, 1, 1, 1, 0),
    satyr: archetype('satyr', 'Satyr', ['fast', 'beast'], .85, 1.5, 1.15, 4, 1,
        [ability('sprint', { cooldown: 7, duration: 1.5, speed: 1.65, initialDelay: 2 })]),
    stoneGolem: archetype('stoneGolem', 'Stone Golem', ['armored'], 1.25, .72, 1.25, 21, 2,
        [ability('armor', { physicalReduction: .38 })], { color: 0x969e9b }),
    goblin: archetype('goblin', 'Goblin Horde', ['swarm'], .58, 1.12, .6, 25, 3,
        [ability('horde', { groupSize: 3, spawnIntervalMultiplier: .28 })], { radius: 9, art: { frame: 3, height: 34 } }),
    troll: archetype('troll', 'Troll', ['regenerating', 'beast'], 1.18, .85, 1.25, 51, 4,
        [ability('regeneration', { percentPerSecond: .018, burningMultiplier: .1 })]),
    harpy: archetype('harpy', 'Harpy', ['flying', 'fast', 'beast'], .88, 1.5, 1.2, 101, 5,
        [ability('dodge', { cooldown: 6, initialDelay: 2, animationDuration: .45 })]),
    shieldGuardian: archetype('shieldGuardian', 'Shield Guardian', ['shielded'], 1.08, .88, 1.3, 60, 6,
        [ability('barrier', { hpFraction: .38, regenDelay: 6, regenPercentPerSecond: .12 })]),
    darkPriest: archetype('darkPriest', 'Dark Priest', ['undead', 'magical', 'support'], .95, .9, 1.3, 110, 7,
        [ability('restoration', { cooldown: 6, initialDelay: 2, radius: 100, healFraction: .09, selfHeal: false })]),
    phantom: archetype('phantom', 'Phantom', ['undead', 'ethereal', 'magical'], .95, 1.08, 1.2, 120, 8,
        [ability('phase', { cooldown: 7, initialDelay: 2, duration: 2.2, reduction: .55 })]),
    cursedSpirit: archetype('cursedSpirit', 'Cursed Spirit', ['undead', 'magical', 'support'], .95, .98, 1.3, 201, 9,
        [ability('weakeningAura', { radius: 125, attackSpeedMultiplier: .78 })]),
    minotaur: archetype('minotaur', 'Minotaur', ['beast', 'armored'], 1.22, .95, 1.35, 215, 10,
        [ability('armor', { physicalReduction: .2 }), ability('charge', { damageThreshold: .16, cooldown: 7, initialDelay: 0, duration: 2, speed: 1.8 })]),
    mimic: archetype('mimic', 'Mimic', ['magical'], 1.05, .92, 1.3, 135, 11,
        [ability('split', { count: 2, hpFraction: .32, sizeMultiplier: .72 })]),
    coinScarab: archetype('coinScarab', 'Coin Scarab', ['fast', 'armored', 'beast'], .74, 1.38, 1.12, 32, 0,
        [ability('armor', { physicalReduction: .16 })],
        { radius: 10, art: { atlas: 'extra', frame: 0, height: 42 } }),
    mirrorWisp: archetype('mirrorWisp', 'Mirror Wisp', ['ethereal', 'shielded', 'magical'], .82, 1.12, 1.2, 85, 1,
        [ability('barrier', { hpFraction: .22, regenDelay: 7, regenPercentPerSecond: .08 }),
            ability('phase', { cooldown: 8, initialDelay: 3, duration: 1.2, reduction: .3 })],
        { radius: 11, art: { atlas: 'extra', frame: 1, height: 44 } }),
    bannerSquire: archetype('bannerSquire', 'Banner Squire', ['swarm', 'support'], .68, 1.12, .72, 175, 2,
        [ability('horde', { groupSize: 2, spawnIntervalMultiplier: .42 }),
            ability('formation', { radius: 85, reduction: .1, affectSelf: false })],
        { radius: 10, art: { atlas: 'extra', frame: 2, height: 43 } }),
    rookSentinel: archetype('rookSentinel', 'Rook Sentinel', ['armored', 'shielded'], 1.3, .68, 1.45, 290, 3,
        [ability('armor', { physicalReduction: .25 }),
            ability('barrier', { hpFraction: .28, regenDelay: 7, regenPercentPerSecond: .08 })],
        { radius: 14, art: { atlas: 'extra', frame: 3, height: 50 } }),
    aegisBearer: archetype('aegisBearer', 'Aegis Bearer', ['armored', 'support'], 1.16, .8, 1.4, 240, 12,
        [ability('armor', { physicalReduction: .25 }), ability('formation', { radius: 100, reduction: .22, affectSelf: false })]),
    shapeshifter: archetype('shapeshifter', 'Arcane Shapeshifter', ['magical'], 1.08, 1.05, 1.4, 351, 13,
        [ability('adaptive', { gainPerHit: .025, cap: .5 })]),
    chronoWraith: archetype('chronoWraith', 'Chrono Wraith', ['undead', 'ethereal', 'support'], 1.02, 1.05, 1.4, 365, 14,
        [ability('timeDistortion', { cooldown: 8, initialDelay: 2, duration: 3, radius: 125, enemySpeed: 1.28, attackSpeedMultiplier: .75 })]),
    necromancer: archetype('necromancer', 'Necromancer', ['undead', 'magical', 'summoner'], 1.1, .85, 1.5, 380, 15,
        [ability('summon', { cooldown: 8, initialDelay: 3, count: 2, maxActive: 4, minionType: 'phantom', hpFraction: .24 })]),
    hydra: archetype('hydra', 'Hydra', ['boss', 'beast', 'regenerating'], 1.3, .72, 4, 25, 16,
        [ability('regeneration', { percentPerSecond: .012, burningMultiplier: .05 }),
            ability('thresholdSpawn', { thresholds: [.75, .4], count: 3, minionType: 'satyr', hpFraction: .05, label: 'Serpent' })],
        { boss: true, baseDamage: 8, radius: 23, art: { frame: 16, height: 86 } }),
    cyclops: archetype('cyclops', 'Cyclops', ['boss', 'armored'], 1.25, .68, 4, 50, 17,
        [ability('armor', { physicalReduction: .4 }), ability('boulder', { cooldown: 9, initialDelay: 3, radius: 220, telegraph: .9, duration: 2.2, attackSpeedMultiplier: .4 })],
        { boss: true, baseDamage: 8, radius: 23, art: { frame: 17, height: 86 } }),
    medusa: archetype('medusa', 'Medusa', ['boss', 'magical', 'beast'], 1.12, .85, 4, 75, 18,
        [ability('petrify', { cooldown: 11, initialDelay: 4, radius: 200, telegraph: .9, duration: 1.7 }),
            ability('serpentCurse', { cooldown: 9, initialDelay: 2, radius: 150, duration: 3, damageMultiplier: .82 })],
        { boss: true, baseDamage: 8, radius: 22, art: { frame: 18, height: 80 } }),
    cerberus: archetype('cerberus', 'Cerberus', ['boss', 'beast', 'magical'], 1.22, .85, 4, 100, 19,
        [ability('fury', { thresholds: [.66, .33], firstSpeed: 1.3, secondReduction: .28, thirdRegen: .016, burningMultiplier: .1 })],
        { boss: true, baseDamage: 8, radius: 24, art: { frame: 19, height: 85 } })
};

Object.assign(ENEMY_ARCHETYPES, Object.fromEntries(CASINO_ENEMIES.map(enemy => [enemy.id, enemy])));

// Old save/tests and external extensions can continue resolving normal/fast.
export const ENEMY_ALIASES = { normal: 'slime', fast: 'satyr' };
export const enemyArchetype = id => ENEMY_ARCHETYPES[ENEMY_ALIASES[id] ?? id];

export const ENEMY_RULES = {
    bossMultiplier: 7, maxSpeedMultiplier: 3, minAttackSpeedMultiplier: .35,
    maxDamageReduction: .85, auraStacking: 'strongest', auraReductionCap: .55,
    maxActiveSummons: 32, controlImmunity: 5, auraGrace: .12
};

export const ABILITY_INFO = {
    sprint: ['Sprint', 'Periodically sprints along the path.'], armor: ['Stone Armor', 'Blocks physical damage unless the attack has armor piercing. Magic and fire bypass physical armor.'],
    horde: ['Horde', 'Arrives in tightly spaced groups.'], regeneration: ['Regeneration', 'Recovers a percentage of maximum HP. Burning suppresses recovery.'],
    dodge: ['Evasive Flight', 'Periodically avoids one direct projectile. Area damage still hits.'], barrier: ['Protective Barrier', 'A scaling shield regrows after a damage-free delay.'],
    restoration: ['Dark Restoration', 'Periodically heals nearby living allies.'], phase: ['Phase Shift', 'Temporarily reduces damage, without immunity.'],
    weakeningAura: ['Weakening Aura', 'Slows attacks of nearby gods.'], charge: ['Charge', 'Damage taken triggers a temporary sprint with a cooldown.'],
    split: ['Split', 'Splits once into two smaller, unrewarded children.'], formation: ['Protective Formation', 'Protects nearby allies; strongest aura applies by default.'],
    adaptive: ['Adaptive Resistance', 'Builds capped resistance to the most frequently received damage type.'],
    timeDistortion: ['Time Distortion', 'Periodically hastens nearby enemies and slows nearby gods.'],
    summon: ['Raise Minions', 'Summons capped, unrewarded minions that cannot summon.'], thresholdSpawn: ['Serpent Spawn', 'Summons serpents at health thresholds.'],
    boulder: ['Boulder Throw', 'Telegraphs a temporary attack slow on a nearby god.'], petrify: ['Petrifying Gaze', 'Telegraphs short petrification; gods gain control immunity.'],
    serpentCurse: ['Serpent Curse', 'Temporarily weakens nearby gods.'], fury: ['Three-Headed Fury', 'Speed, resistance, then regeneration as HP crosses phase thresholds.']
};
for (const enemy of CASINO_ENEMIES) for (const ability of enemy.abilities)
    ABILITY_INFO[ability.id] ??= [ability.id.replace(/([A-Z])/g, ' $1'), enemy.description];
