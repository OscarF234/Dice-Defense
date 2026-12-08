// The numbered collection is kept separate from the original dice so old save
// identifiers remain stable. Abilities and matchups are player-facing data;
// rosterAbilities.js supplies their combat behavior.
const rows = `
Dart|Common|Fires rapid single-target darts.|Fast: Improved projectile tracking
Cannon|Common|Fires explosive cannonballs.|Swarm: Splash damage
Sniper|Common|Long-range, high-damage shots.|Boss: Bonus precision damage
Gatling|Rare|Attack speed increases while firing at the same target.|Armored: Sustained fire gradually penetrates armor
Piercing|Common|Projectiles pass through multiple enemies.|Swarm: Hits multiple targets
Scatter|Common|Fires several projectiles in a cone.|Flying: Improved accuracy against aerial enemies
Ricochet|Common|Projectiles bounce between enemies.|Swarm: Additional bounces
Mortar|Rare|Fires delayed explosives at enemy clusters.|Support: Prioritizes clusters containing support enemies
Boomerang|Rare|Attacks twice as projectiles return.|Fast: Returning hits apply a brief slow
Executioner|Rare|Increased damage against low-HP enemies.|Regenerating: Finishing attacks briefly suppress healing
Flame|Common|Applies stacking burn damage.|Regenerating: Burn reduces healing
Frost|Common|Slows enemies with icy projectiles.|Fast: Stronger movement reduction
Lightning|Common|Lightning chains between nearby enemies.|Swarm: More chain targets
Venom|Common|Repeated attacks increase poison stacks.|Boss: Higher poison stack limit
Acid|Rare|Gradually corrodes enemy defenses.|Armored: Strong armor reduction
Gale|Rare|Occasionally pushes enemies backward.|Fast: Interrupts speed boosts
Earthquake|Rare|Periodic shockwaves damage and stagger groups.|Armored: Shockwaves partially bypass armor
Tidal|Rare|Sends damaging waves along the path.|Swarm: Hits multiple enemies
Solar|Rare|Marks targets, making subsequent hits stronger.|Undead: Stronger sunlight marks
Lunar|Epic|Alternates rapid shots with empowered lunar attacks.|Ethereal: Empowered shots pierce ethereal defenses
Flame Dragon|Epic|Breathes fire in a cone, leaving burning ground.|Regenerating: Sustained anti-healing
Frost Dragon|Epic|Accumulates frost until enemies freeze.|Fast: Faster freeze buildup
Thunder Dragon|Epic|Releases chained lightning, empowered by high rolls.|Flying: Additional lightning damage
Jade Dragon|Epic|Boosts the attack speed of one chosen die anywhere on the board.|Support: Its attacks weaken enemy support auras
Obsidian Dragon|Epic|Fires armor-piercing dark projectiles.|Armored: Ignores part of armor
Crystal Dragon|Epic|Projectiles shatter into damaging fragments.|Shielded: Increased shield damage
Golden Dragon|Legendary|Attacks generate extra chips from marked kills.|Boss: Additional capped boss bounty
Hydra Dragon|Legendary|Multiple heads attack different enemies simultaneously.|Swarm: More simultaneous targets
Moon Dragon|Legendary|Alternates lunar strikes and freezing attacks.|Ethereal: Lunar strikes penetrate resistances
Ancient Dragon|Mythic|Grows stronger throughout a wave, eventually unleashing dragonfire.|Boss: Gains power through prolonged combat
Rune|Rare|Rolls to select between three magical attacks.|Magical: Runes briefly weaken enemy spell effects
Curse|Rare|Causes enemies to take increased damage.|Armored: Curses reduce effective armor
Gravity|Rare|Pulls enemies into tight groups.|Fast: Temporarily interrupts acceleration
Time|Epic|Creates slowing zones along the path.|Fast: Greater slowing effectiveness
Mirror|Epic|Periodically imitates a neighboring die's basic attack.|Universal utility
Portal|Epic|Occasionally teleports enemies backward.|Fast: Prioritizes fast enemies
Hex|Epic|Curses spread when affected enemies die.|Swarm: Faster curse propagation
Prism|Epic|Magical beams refract toward additional targets.|Flying: Additional refraction targets
Silence|Legendary|Temporarily disables enemy special abilities.|Support, Summoner: Longer disabling duration
Spellbook|Legendary|Cycles between offensive, defensive, and weakening spells.|Magical: Enhanced disruption effects
Lucky|Legendary|High rolls deal dramatically increased damage.|Boss: Enhanced high-roll critical damage
Loaded|Legendary|Rolls are weighted toward higher numbers.|Universal roll-based damage
Snake Eyes|Rare|Rolling two consecutive 1s triggers an enormous attack.|Boss: Strong single-target burst
Doubles|Rare|Repeated identical rolls trigger bonus projectiles.|Swarm: Additional projectile targets
Jackpot|Epic|Rolling a 6 triggers a large explosion.|Swarm: Large area damage
Roulette|Rare|Each roll selects a different attack effect.|Magical: Certain effects disrupt magical defenses
Coinflip|Common|Alternates randomly between fast weak attacks and slow powerful attacks.|Normal: Reliable bonus damage
High Roller|Epic|Consecutive high rolls build damage multipliers.|Boss: Can maintain longer damage streaks
Comeback|Rare|Repeated low rolls charge a guaranteed powerful attack.|Shielded: Charged attacks deal extra shield damage
Wildcard|Mythic|Randomly copies a neighboring die's basic attack.|Universal utility
Glue|Common|Creates sticky slowing puddles.|Fast: Stronger slow
Chain|Rare|Tethers two enemies, restricting their movement.|Fast: Longer tether duration
Quicksand|Rare|Creates persistent slowing terrain.|Armored: Heavy enemies receive additional slowdown
Mine|Common|Places explosive mines on the path.|Swarm: Multiple targets per explosion
Magnet|Epic|Pulls nearby enemies together.|Swarm: Larger gathering radius
Repulsion|Epic|Sends out shockwaves that push enemies backward.|Fast: Greater knockback distance
Frostbite|Common|Builds freeze stacks through repeated attacks.|Fast: Faster freeze buildup
Beacon|Rare|Reveals and marks enemies for bonus damage.|Ethereal: Removes concealment and weakens defenses
Dispel|Rare|Removes protective enemy buffs.|Shielded, Support: Disrupts barriers and support effects
Warden|Epic|Protects one chosen die from disabling effects, anywhere on the board.|Support: Counters enemy support debuffs
Haste|Common|Increases one chosen die's attack speed, anywhere on the board.|Universal support
Scope|Common|Increases one chosen die's attack range, anywhere on the board.|Flying: Helps the chosen die reach aerial targets
Amplifier|Common|Increases damage dealt by one chosen die, anywhere on the board.|Universal support
Catalyst|Rare|Strengthens status effects applied by one chosen die, anywhere on the board.|Regenerating: Enhances healing suppression
Conductor|Rare|Adds chain lightning to one chosen die's attacks, anywhere on the board.|Swarm: More chain targets
Echo|Rare|Periodically repeats an adjacent die's attack.|Boss: Efficient concentrated damage
Harmony|Rare|Boosts one chosen die's attack speed, scaling with the board's different dice types.|Universal support
Battery|Epic|Stores energy from nearby attacks and releases a powerful blast.|Boss: Strong charged damage
Relay|Epic|Extends one chosen die's firing range, anywhere on the board.|Fast: Improves coverage against escaping enemies
Tempo|Epic|Boosts one chosen die's attack speed and power, anywhere on the board.|Shielded: Strong synchronized shield damage
Mint|Common|Generates chips from enemies it helps defeat.|General economy
Bounty|Common|Marks enemies for increased kill rewards.|General economy
Vault|Rare|Stores a share of nearby kill rewards and pays them out periodically.|General economy
Coupon|Rare|Reduces the cost of upgrading one chosen die, anywhere on the board.|Universal support
Dividend|Legendary|Generates a reward after clearing a wave, scaled by its upgrade level.|General economy
Treasure|Rare|Occasionally earns additional rewards from elite enemies.|Boss: Bonus capped rewards
Gambit|Rare|Marks targets for a limited-time bonus if defeated quickly.|Fast: Additional reward for eliminating fast targets
Cashback|Rare|Refunds part of one chosen die's upgrade costs, anywhere on the board.|Universal support
Interest|Epic|Generates capped passive income based on unspent chips.|General economy
Collector|Legendary|Earns chips when unique enemies enter its collection zone.|Swarm: More enemies to collect from
Thorn|Common|Fires projectiles that apply bleeding.|Beast: Stronger bleeding
Vine|Common|Temporarily roots enemies.|Fast: Longer root duration
Spore|Common|Infects enemies with spreading spores.|Swarm: Faster infection spread
Bee|Common|Releases homing bees to attack enemies.|Flying: Bees pursue aerial enemies effectively
Mushroom|Common|Creates lingering poisonous clouds.|Swarm: Large poison coverage
Phoenix|Rare|Charges powerful fiery attacks that burn enemies.|Regenerating: Strong anti-healing
Wolf|Common|Deals increased damage to enemies targeted by allies.|Beast: Enhanced hunting damage
Serpent|Epic|Builds venom stacks, then consumes them for burst damage.|Boss: Higher venom stack limit
Coral|Epic|Creates crystal spikes along the path.|Armored: Spikes penetrate armor
Leviathan|Legendary|Creates powerful whirlpools that damage and pull enemies.|Fast, Swarm: Strong movement control
Comet|Epic|Summons falling comets that explode.|Swarm: Large impact radius
Black Hole|Epic|Creates gravitational fields that pull and damage enemies.|Fast: Stronger movement control
Eclipse|Legendary|Alternates between solar burning and lunar freezing.|Regenerating, Fast: Counters healing and speed
Quantum|Legendary|High rolls duplicate projectiles toward additional enemies.|Ethereal: Duplicates partially bypass resistance
Chronos|Legendary|Repeats a portion of its recently dealt damage.|Boss: Powerful sustained damage
Void|Legendary|Attacks partially ignore defensive effects.|Ethereal, Armored: Resistance penetration
Oracle|Legendary|Strengthens one chosen die's rolls, anywhere on the board.|Universal probability support
Constellation|Mythic|Connects nearby dice with damaging celestial beams.|Swarm, Fast: Controls long sections of the path
Crown|Mythic|Collects energy from nearby rolls of 6, then unleashes a powerful attack.|Universal late-game damage
Dragon Emperor|Mythic|Commands nearby Dragon Dice to unleash synchronized attacks.|Boss: Enhanced coordinated attacks
`.trim().split('\n');

export const RARITIES = Object.freeze({
    Common: { weight: 8, upgrade: 1, damage: 1, speed: 1 },
    Rare: { weight: 4, upgrade: 1.35, damage: 1.08, speed: .95 },
    Epic: { weight: 2, upgrade: 1.9, damage: 1.2, speed: .9 },
    Legendary: { weight: 1, upgrade: 2.8, damage: 1.35, speed: .85 },
    Mythic: { weight: .5, upgrade: 4.2, damage: 1.55, speed: .8 }
});

const traitIds = Object.freeze({ Normal: 'normal', Armored: 'armored', Fast: 'fast', Swarm: 'swarm',
    Regenerating: 'regenerating', Shielded: 'shielded', Flying: 'flying', Undead: 'undead',
    Beast: 'beast', Magical: 'magical', Support: 'support', Ethereal: 'ethereal',
    Summoner: 'summoner', Boss: 'boss' });
const colors = ['#eb8671', '#7cd8eb', '#7eafe5', '#b69aef', '#edca6e', '#9bd6c1', '#d4a8e9', '#91c7a1', '#e9ab84', '#c0b8f1'];
const dragonColors = ['#ff825d', '#86dfff', '#ffd964', '#70df9d', '#8a7baf', '#b7edff', '#f4ce6c', '#9be781', '#b99ff8', '#f48caf'];
const symbols = ['◆', '✦', '●', '✶', '✧', '✹', '◇', '⬡', '✸', '★'];

export const ROSTER_100 = Object.freeze(rows.map((row, index) => {
    const [name, rarity, ability, advantage] = row.split('|');
    const traitPart = advantage.includes(':') ? advantage.split(':')[0] : '';
    const traits = traitPart.split(',').map(s => traitIds[s.trim()]).filter(Boolean);
    const category = Math.floor(index / 10);
    return Object.freeze({ number: index + 1, id: `roster-${name.toLowerCase().replaceAll(' ', '-')}`,
        name, rarity, ability, advantage, traits, category,
        color: category === 2 ? dragonColors[index - 20] : dieColor(index, category),
        symbol: symbols[index % symbols.length], dragon: category === 2 || name === 'Dragon Emperor' });
}));

function dieColor(index, category) {
    if (index === 99) return '#f1b766';
    return colors[category];
}
