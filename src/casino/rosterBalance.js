// Shared level prices and growth. Rarity affects collection/skills, never the
// price of buying a normal die level. Attack-speed caps scale with base cadence
// so rapid dice do not fall behind heavy hitters once both reach their caps.
export const DICE_LEVEL_BALANCE = Object.freeze({
    cost: 75, costGrowth: 1.50, damageGrowth: 1.32, speedGrowth: 1.045,
    maxCadenceMultiplier: 4, fireBurstCap: 3.5,
    pushBonusCap: .30, farmBonusCap: .12
});
export const ROSTER_ABILITY_BALANCE = Object.freeze({
    thunder: { jumps: 3, matchJumps: 4, range: 120, ratio: .68, highRollMultiplier: 1.35 },
    haste: 1.24, jadeHaste: 1.20, amplifier: 1.20,
    scopeRange: 32, relayRange: 48,
    displacementCooldown: 1.8
});

// Name | direct DPS | attacks/s | range | role | damage category.
// DPS excludes the listed ability: splash/DoT/control/support are budgeted
// separately. All 100 entries are explicit rather than category placeholders.
const rows = `
Dart|25|1.55|175|striker|physical
Cannon|16|.65|175|area|physical
Sniper|30|.48|275|striker|physical
Gatling|18|1.15|175|sustained|physical
Piercing|18|.95|185|area|physical
Scatter|18|1.1|170|area|physical
Ricochet|18|1.05|175|area|physical
Mortar|14|.62|215|area|physical
Boomerang|17|.95|185|striker|physical
Executioner|25|.88|175|striker|physical
Flame|19|.95|170|sustained|fire
Frost|16|.95|180|control|magical
Lightning|18|1.05|175|area|magical
Venom|18|.95|175|sustained|magical
Acid|16|.90|180|support|magical
Gale|17|.95|185|control|magical
Earthquake|15|.72|180|area|physical
Tidal|18|.82|190|area|magical
Solar|18|.90|185|support|fire
Lunar|21|.88|190|striker|magical
Flame Dragon|19|.85|185|area|fire
Frost Dragon|18|.95|190|control|magical
Thunder Dragon|19|.92|195|area|magical
Jade Dragon|15|.85|190|support|magical
Obsidian Dragon|25|.82|185|striker|magical
Crystal Dragon|19|.90|185|area|magical
Golden Dragon|21|.90|185|economy|magical
Hydra Dragon|18|.85|190|area|physical
Moon Dragon|21|.90|195|control|magical
Ancient Dragon|20|.80|195|sustained|fire
Rune|21|.95|185|hybrid|magical
Curse|17|.85|185|support|magical
Gravity|15|.80|180|control|magical
Time|14|.85|190|control|magical
Mirror|22|.85|185|hybrid|magical
Portal|16|.80|190|control|magical
Hex|17|.95|180|support|magical
Prism|19|.95|185|area|magical
Silence|19|.95|195|control|magical
Spellbook|20|.90|190|hybrid|magical
Lucky|21|.95|180|striker|magical
Loaded|20|.90|180|striker|physical
Snake Eyes|26|1.05|175|striker|physical
Doubles|22|1.10|180|area|magical
Jackpot|21|.95|180|area|magical
Roulette|21|.95|180|hybrid|magical
Coinflip|25|1.00|175|striker|physical
High Roller|25|1.05|185|sustained|physical
Comeback|26|1.10|180|striker|physical
Wildcard|23|.95|190|hybrid|magical
Glue|15|.90|175|control|magical
Chain|16|.90|180|control|physical
Quicksand|15|.80|185|control|magical
Mine|16|.75|180|area|physical
Magnet|15|.85|185|control|magical
Repulsion|17|.80|185|control|magical
Frostbite|18|1.00|180|control|magical
Beacon|18|.95|190|support|magical
Dispel|20|.95|185|support|magical
Warden|17|.90|190|support|magical
Haste|13|.90|190|support|magical
Scope|17|.90|205|support|physical
Amplifier|13|.85|190|support|magical
Catalyst|18|.95|185|support|magical
Conductor|16|.95|185|support|magical
Echo|23|.95|185|hybrid|magical
Harmony|15|.95|190|support|magical
Battery|24|.75|185|striker|magical
Relay|17|.90|205|support|magical
Tempo|14|.90|190|support|magical
Mint|18|1.00|175|economy|physical
Bounty|18|.95|185|economy|physical
Vault|19|.85|180|economy|physical
Coupon|19|.95|185|economy|magical
Dividend|20|.90|185|economy|magical
Treasure|21|.90|185|economy|physical
Gambit|21|1.05|185|economy|physical
Cashback|19|.95|185|economy|magical
Interest|20|.90|185|economy|magical
Collector|20|.95|185|economy|magical
Thorn|20|1.00|175|sustained|physical
Vine|16|.90|180|control|magical
Spore|18|.95|175|area|magical
Bee|19|1.10|185|area|physical
Mushroom|17|.85|175|area|magical
Phoenix|20|.90|185|area|fire
Wolf|24|1.05|185|striker|physical
Serpent|21|1.00|180|sustained|magical
Coral|17|.80|185|area|physical
Leviathan|17|.85|195|control|magical
Comet|17|.72|205|area|fire
Black Hole|16|.85|195|control|magical
Eclipse|23|.95|195|hybrid|magical
Quantum|25|1.00|195|area|magical
Chronos|21|.90|205|striker|magical
Void|27|.90|190|striker|magical
Oracle|19|.95|195|support|magical
Constellation|21|.90|205|area|magical
Crown|26|.80|195|striker|magical
Dragon Emperor|23|.85|205|support|magical
`.trim().split('\n');

export const ROSTER_BALANCE = Object.freeze(Object.fromEntries(rows.map(row => {
    const [name, dps, speed, range, role, damageType] = row.split('|');
    return [name, Object.freeze({ dps: +dps, speed: +speed, range: +range, role, damageType })];
})));
const rarityPower = { Common: 1, Rare: 1.03, Epic: 1.06, Legendary: 1.10, Mythic: 1.14 };

export function rosterStats(die) {
    const p = ROSTER_BALANCE[die.name];
    if (!p) throw new Error(`Missing balance profile for ${die.id}`);
    return { damage: Math.round(p.dps / p.speed * rarityPower[die.rarity] * 100) / 100,
        attacksPerSecond: p.speed, range: p.range, damageType: p.damageType,
        role: p.role, traitBonus: ['striker', 'sustained'].includes(p.role) ? .28 : .22 };
}
