const a = (id, values = {}) => ({ id, ...values });
const disrupt = (debuff, extra = {}) => a('disrupt', { debuff, cooldown: 9, initialDelay: 2, radius: 175, telegraph: .75, ...extra });
const rows = [
    ['chipling', 'Chipling', ['normal'], [], 'Basic enemy with no special ability.', 'chip'],
    ['rushToken', 'Rush Token', ['fast'], [a('sprint', { cooldown: 7, duration: 1.5, speed: 1.65, initialDelay: 2 })], 'Sprint: periodically gains a burst of movement speed.', 'bolt'],
    ['cardSwarm', 'Card Swarm', ['swarm'], [a('horde', { groupSize: 3, spawnIntervalMultiplier: .28 })], 'Horde: travels in tightly packed groups of weak cards.', 'cards'],
    ['ironChip', 'Iron Chip', ['armored'], [a('armor', { physicalReduction: .38 })], 'Heavy Plating: blocks physical damage. Magic, fire, and armor-piercing attacks can get through.', 'shield'],
    ['barrierDie', 'Barrier Die', ['shielded'], [a('barrier', { hpFraction: .38, regenDelay: 5, regenPercentPerSecond: .14 })], 'Barrier: starts shielded; its shield regrows after 5 seconds without damage.', 'shield'],
    ['regrowthSlime', 'Regrowth Slime', ['regenerating'], [a('regeneration', { percentPerSecond: .025, burningMultiplier: .1, regenDelay: 3 })], 'Recovery: regenerates after 3 seconds without damage. Burn suppresses healing.', 'leaf'],
    ['wingedJoker', 'Winged Joker', ['flying', 'fast'], [a('flight')], 'Flight: ignores ground traps, puddles, spikes and ground shockwaves.', 'wing'],
    ['splitterDie', 'Splitter Die', ['swarm', 'magical'], [a('split', { count: 2, hpFraction: .3, sizeMultiplier: .65 })], 'Split: creates two weaker children on defeat. Children give no rewards.', 'split'],
    ['stunImp', 'Stun Imp', ['magical'], [disrupt('stun')], 'Stun: warns a nearby die, then prevents attacks for 1.5 seconds.', 'star'],
    ['timeThief', 'Time Thief', ['ethereal', 'magical'], [disrupt('slow', { targets: 3 })], 'Slow: nearby dice attack 30% slower for 4 seconds.', 'clock'],
    ['hexWitch', 'Hex Witch', ['magical'], [disrupt('weaken')], 'Weaken: a target die deals 25% less damage for 5 seconds.', 'hex'],
    ['grandJester', 'Grand Jester', ['magical', 'support'], [disrupt('scramble', { targets: 3 })], 'Scramble: randomizes three dice\'s targeting priorities for 4 seconds.', 'jester'],
    ['glitchGremlin', 'Glitch Gremlin', ['magical'], [disrupt('misroll')], 'Misroll: reduces the next 3 rolls by one, with a minimum result of 1.', 'dice'],
    ['silencePhantom', 'Silence Phantom', ['undead', 'ethereal'], [disrupt('silence')], 'Silence: suppresses special abilities for 3 seconds; basic shots continue.', 'mute'],
    ['fogSprite', 'Fog Sprite', ['flying', 'magical'], [disrupt('obscure', { targets: 3 })], 'Obscure: reduces nearby dice\'s range by 25% for 4 seconds.', 'cloud'],
    ['shuffleKnight', 'Shuffle Knight', ['armored', 'magical'], [a('armor', { physicalReduction: .2 }), a('shuffle', { cooldown: 12, initialDelay: 3, radius: 240, duration: 4, telegraph: 1 })], 'Shuffle: swaps two occupied unlocked slots for 4 seconds, then restores both dice. Saves keep original positions.', 'swap'],
    ['jammerGolem', 'Jammer Golem', ['armored'], [a('armor', { physicalReduction: .25 }), disrupt('jam')], 'Jam: adds a 1.5 second delay to the target die\'s next attack.', 'lock'],
    ['nullifier', 'Nullifier', ['ethereal', 'magical'], [disrupt('nullify')], 'Nullify: disables the target die\'s support auras for 3 seconds.', 'null'],
    ['mirrorPhantom', 'Mirror Phantom', ['ethereal'], [a('decoy', { cooldown: 10, initialDelay: 2, count: 1 })], 'Decoy: creates an unrewarded illusion that absorbs 3 direct shots and lasts 6 seconds.', 'mirror'],
    ['corruptionWisp', 'Corruption Wisp', ['undead', 'magical'], [disrupt('corrupt')], 'Corrupt: halves incoming support buff bonuses for 5 seconds.', 'hex'],
    ['darkMedic', 'Dark Medic', ['support', 'magical'], [a('restoration', { cooldown: 6, initialDelay: 2, radius: 115, healFraction: .09, selfHeal: false })], 'Healing Pulse: periodically heals nearby allies for 9% of their maximum HP.', 'plus'],
    ['shieldCroupier', 'Shield Croupier', ['support', 'shielded'], [a('barrier', { hpFraction: .2, regenDelay: 6, regenPercentPerSecond: .1 }), a('protect', { cooldown: 8, initialDelay: 2, radius: 115, duration: 4, fraction: .2 })], 'Protection: gives allies a temporary shield worth 20% of their maximum HP.', 'shield'],
    ['ringmaster', 'Ringmaster', ['support', 'magical'], [a('hasteAura', { radius: 110, speed: 1.2 })], 'Haste Aura: nearby enemies move 20% faster. Auras do not stack.', 'flag'],
    ['royalGuardian', 'Royal Guardian', ['armored', 'support'], [a('armor', { physicalReduction: .28 }), a('formation', { radius: 110, reduction: .22, affectSelf: false })], 'Fortify: protects nearby allies from 22% of incoming damage.', 'crown'],
    ['reanimator', 'Necromancer', ['undead', 'summoner'], [a('summon', { cooldown: 9, initialDelay: 3, count: 2, maxActive: 4, minionType: 'ghostCard', hpFraction: .18 })], 'Reanimate: summons capped weaker undead minions. Summons give no rewards.', 'skull'],
    ['cardMagician', 'Card Magician', ['magical', 'summoner'], [a('dealCards', { cooldown: 10, initialDelay: 3, count: 2, maxActive: 4 })], 'Deal Cards: summons random weak card soldiers with different traits.', 'cards'],
    ['ghostCard', 'Ghost Card', ['undead', 'ethereal'], [a('phase', { cooldown: 7, initialDelay: 2, duration: 2.2, reduction: .55, projectileOnly: true })], 'Phase Shift: periodically resists 55% of projectile damage. Area damage bypasses its phase.', 'ghost'],
    ['aceAssassin', 'Ace Assassin', ['fast', 'ethereal'], [a('blink', { cooldown: 7, initialDelay: 3, distance: 55, telegraph: .8 })], 'Blink: telegraphs, then jumps a short distance forward along the path.', 'spade'],
    ['chaosOrb', 'Chaos Orb', ['magical'], [a('adaptive', { gainPerHit: .04, cap: .45, duration: 4 })], 'Adapt: gains temporary capped resistance to the damage type hurting it most.', 'orb'],
    ['fortuneBeast', 'Fortune Beast', ['beast', 'regenerating'], [a('secondWind', { threshold: .5, speed: 1.3, regeneration: .02 })], 'Second Wind: below half HP, moves 30% faster and regenerates 2% HP per second.', 'fang'],
    ['madJester', 'The Mad Jester', ['boss', 'magical', 'support'], [a('carnival', { cooldown: 10, initialDelay: 3, radius: 230, telegraph: 1 })], 'Chaos Carnival: scrambles dice, then creates illusions. Casts faster below half HP.', 'jester'],
    ['pitBoss', 'The Pit Boss', ['boss', 'armored', 'support'], [a('armor', { physicalReduction: .32 }), disrupt('stun', { strongest: true, radius: 240, cooldown: 10, telegraph: 1 }), a('protect', { cooldown: 9, initialDelay: 4, radius: 145, duration: 4, fraction: .25 })], 'Lockdown: stuns the highest damage die in range and grants nearby enemies temporary shields.', 'lock'],
    ['queenSpades', 'Queen of Spades', ['boss', 'magical', 'summoner'], [a('royalHand', { cooldown: 14, initialDelay: 3, maxActive: 4 })], 'Royal Hand: summons four distinct soldiers and takes 30% less damage while they live.', 'spade'],
    ['rouletteTitan', 'Roulette Titan', ['boss', 'magical', 'shielded'], [a('barrier', { hpFraction: .25, regenDelay: 6, regenPercentPerSecond: .08 }), a('fateWheel', { cooldown: 8, initialDelay: 2, radius: 230, telegraph: 1.2 })], 'Wheel of Fate: warns before cycling Shield, Haste, Regeneration and Disruption phases.', 'wheel'],
    ['fortuneDragon', 'Dragon of Fortune', ['boss', 'beast', 'magical'], [a('dragonRoll', { cooldown: 9, initialDelay: 3, radius: 230, telegraph: 1.1 })], 'Dragon\'s Roll: a visible d6 roll grants haste, shields, healing, minions or a dice debuff.', 'dragon'],
    ['houseKing', 'The House King', ['boss', 'armored', 'magical'], [a('armor', { physicalReduction: .3 }), a('houseRules', { cooldown: 9, initialDelay: 3, radius: 250, telegraph: 1 })], 'House Rules: at 65% and 30% HP, changes from Weaken to Silence to protecting support enemies.', 'crown']
];
const colors = ['#78d69b', '#ffad63', '#e4c48a', '#9cb4cf', '#80dcee', '#a3df73', '#eb8ed2', '#bd9bf3', '#e98698', '#ac9bf3', '#cc90e9', '#efb0db'];
export const CASINO_ENEMIES = Object.freeze(rows.map(([id, name, traits, abilities, description, symbol], index) => {
    const boss = traits.includes('boss'), swarm = traits.includes('swarm');
    return Object.freeze({ id, name, traits, abilities, description, symbol, rosterNumber: index + 1,
        category: index < 8 ? 'Basic' : index < 20 ? 'Disruptor' : index < 30 ? 'Advanced' : 'Boss',
        unlockWave: boss ? (index - 29) * 25 : Math.max(1, index * 5), boss,
        hpMultiplier: boss ? 1.1 : swarm ? .55 : traits.includes('armored') ? 1.18 : traits.includes('support') ? .9 : 1,
        speedMultiplier: boss ? .72 : traits.includes('fast') ? 1.4 : traits.includes('armored') ? .78 : 1,
        goldMultiplier: boss ? 4 : swarm ? .6 : 1.2, baseDamage: boss ? 8 : 2,
        radius: boss ? 24 : swarm ? 10 : 12, color: parseInt(colors[index % colors.length].slice(1), 16),
        art: { key: `enemy-${id}`, frame: index % 20, height: boss ? 86 : 46, color: colors[index % colors.length] }
    });
}));
export const CASINO_ENEMY_IDS = new Set(CASINO_ENEMIES.map(enemy => enemy.id));
