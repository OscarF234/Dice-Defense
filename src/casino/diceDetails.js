import { CORE_SKILLS } from './coreSkills.js';
import { ATTACK_WEAPONS, activeAttackPattern } from './attackWeapons.js';
import { skillPips } from './coreRoster.js';
import { DICE_EFFECTS, DICE_SKILLS, DICE_SPECIALTIES } from './diceDefinitions.js';
import { ROSTER_100 } from './roster100.js';
import { DICE_LEVEL_BALANCE, ROSTER_ABILITY_BALANCE as B } from './rosterBalance.js';
import { SOLAR_SKILLS, SOLAR_EFFECTS as S, SOLAR_BRANCHES } from '../solarSkills.js';
import { ENEMY_TRAITS } from '../game/enemies/traits.js';
import { diceSkillCost, diceSkillLevel } from './blackChips.js';
import { CRITICAL_RULES } from './criticals.js';

const percent = value => `${Math.round(value * 100)}%`;
const byId = new Map(ROSTER_100.map(die => [die.id, die]));
const recovery = `Displacement has a shared ${B.displacementCooldown}s recovery per enemy; bosses move only one quarter as far.`;
const aura = 'Choose one deployed die using BUFF TARGET. Works anywhere on the board; moving or swapping keeps the target. Matching bonuses use the strongest value instead of multiplying together.';
const economy = `Bonus income shares a per-wave budget of ${percent(DICE_LEVEL_BALANCE.pushBonusCap)} of credited kill chips in Regular and ${percent(DICE_LEVEL_BALANCE.farmBonusCap)} in Farm. Summons and already-credited failed-wave kills cannot fund it.`;
const chain = 'Each later jump deals 15% less than the previous jump; one chain cannot hit an enemy twice.';

// These explanations describe implemented combat behavior, including the exact
// trigger and limits. Values that depend on purchased tiers are read at render.
// "Matched" refers to the trait specialty printed separately below the ability.
export function rosterAbilityDescription(name, t = 0) {
    const radius = 55 + t * 5;
    const burn = `Hits burn for 16% of attack damage per second for ${3 + t * .5}s, or 27% against matched traits. Repeated hits refresh the burn; it suppresses regeneration.`;
    const slow = `Hits slow movement by 32% for ${2 + t * .3}s, or 52% against matched traits. Bosses retain at least 65% movement speed.`;
    const frost = `Each hit adds 1 frost stack, or 2 against matched traits. At 4 stacks, consume them to freeze for ${.6 + t * .1}s. Other hits slow by 30% for 1s. Bosses are slowed rather than frozen.`;
    const poison = (limit, extra = '') => `Repeated hits build up to ${limit} stacks. Each stack deals 9% of attack damage per second for ${3 + t * .4}s; hits refresh the duration. ${extra}`;
    const mark = 'Hits mark for 3s: all dice deal 18% more damage to the target, or 30% against matched traits. The strongest damage mark applies; repeated hits refresh it.';
    const pull = (amount, group = false) => `Hits move the target ${amount} path units backward, or ${amount * 1.4} against matched traits.${group ? ' Also pulls other enemies within 60 range (85 on a matched target) by 14.4 units and slows them by 28% for 1.2s.' : ''} ${recovery}`;
    const descriptions = {
        Dart: 'Rapid single-target shots. Projectiles travel 80% faster when targeting Fast enemies, improving interception; this does not increase the attack rate.',
        Cannon: `Every shot explodes. Other enemies within ${55 + t * 5} range take 55% attack damage; the radius gains 20 against Swarm targets. The primary target takes its normal hit only.`,
        Sniper: 'Long-range single-target shots deal 45% extra damage to Bosses, in addition to the listed trait specialty. Its slower cadence is compensated by stronger individual shots.',
        Gatling: 'Consecutive attacks on the same target gain 13% firing speed per stack, up to 8 stacks. Those stacks ignore 5% of physical armor reduction each, or 9% against Armored targets, capped at 70%. Switching targets resets the buildup.',
        Piercing: 'Each hit also damages up to 2 enemies within 85 path units of the target for 70% attack damage. Hits up to 3 extra enemies when the primary target is Swarm.',
        Scatter: 'Each hit damages up to 2 other enemies within 58 range for 50% attack damage, or 70% when the primary target matches its specialty. Shots track Flying targets.',
        Ricochet: `Hits bounce to 2 additional enemies, or 3 on a matched target, within ${95 + t * 8} range per jump. The first bounce deals 53% attack damage. ${chain}`,
        Mortar: `Prioritizes Support targets. A hit schedules an explosion at that position after 0.65s: 85% attack damage to all enemies within ${72 + t * 4} range. Moving enemies can leave the impact area.`,
        Boomerang: 'After each hit, a return strike arrives at the same position 0.35s later for 80% attack damage if an enemy is still within 36 range. A returning hit on Fast enemies slows them by 30% for 0.8s.',
        Executioner: 'Hits deal 80% extra damage when the target is below 30% HP. Hits on Regenerating enemies also apply a 2s burning status to suppress healing; that status itself deals no damage.',
        Flame: burn,
        Frost: slow,
        Lightning: `Each hit chains to 2 extra targets, or 3 against Swarm, within ${95 + t * 8} range. First jump: 53% attack damage. ${chain}`,
        Venom: poison('4, or 6 against Bosses'),
        Acid: `${mark} Each hit also builds 1 corrosion stack, up to 5. Later direct hits ignore 10% of armor reduction per stack, or 16% against Armored targets, capped at 75%. Corrosion benefits this die's direct hits.`,
        Gale: `Every third attack pushes the target 24 path units backward (33.6 against Fast). ${recovery}`,
        Earthquake: 'Each hit schedules a shockwave after 0.3s for 80% attack damage in 65 range (83 on Armored targets). Direct hits ignore 25% of physical armor reduction, or 50% against Armored. Ground shockwaves do not hit Flying enemies.',
        Tidal: 'Each hit also strikes up to 2 enemies within 85 path units for 65% attack damage, or up to 3 when the primary target is Swarm.',
        Solar: `${burn} Hits also mark the target for 3s so all dice deal 17% more damage to it, or 28% against Undead. Strongest mark wins.`,
        Lunar: 'Odd shots burn for 16% attack damage per second for 3s and shorten the next shot delay by 22%. Even shots deal 1.8× direct damage and slow by 35% for 2s (55% against Ethereal). Empowered direct hits fully pierce Ethereal resistance; other defenses still apply.',
        'Flame Dragon': `${burn} Every hit also deals 60% attack damage to other enemies within ${radius} range and leaves a 2.5s ground zone dealing 8% attack damage per second. Ground damage cannot hit Flying enemies.`,
        'Frost Dragon': frost,
        'Thunder Dragon': `Every hit chains to ${B.thunder.jumps} additional enemies (${B.thunder.matchJumps} on Flying targets), with ${B.thunder.range + t * 8} jump range and ${percent(B.thunder.ratio)} attack damage on the first jump. Rolling 5 or 6 grants 1 extra jump and ${percent(B.thunder.highRollMultiplier - 1)} more direct and chain damage. ${chain}`,
        'Jade Dragon': `Your chosen die attacks ${percent(B.jadeHaste * (1 + t * .025) - 1)} faster. Hits on Support enemies silence abilities for 1.2s and remove formation protection sourced by that enemy. ${aura}`,
        'Obsidian Dragon': 'Direct hits ignore 50% of physical armor reduction, or 75% against Armored enemies. This does not bypass shields or unrelated resistance.',
        'Crystal Dragon': `Every hit shatters onto other enemies within ${48 + t * 4} range for 55% attack damage. Hits on Shielded targets also remove shield equal to 90% attack damage, after the normal hit.`,
        'Golden Dragon': `Hits apply a 4s reward mark. A credited kill by this die, or an ally killing its marked target, can grant 8% extra chips (20% for Bosses). ${economy}`,
        'Hydra Dragon': 'Each hit strikes up to 3 additional enemies within 85 path units for 70% attack damage; hits up to 4 extra enemies on a Swarm primary target.',
        'Moon Dragon': 'Odd shots apply a 3s burn dealing 16% attack damage per second and shorten the next delay by 22%. Even shots deal 1.45× direct damage and slow by 35% for 2s (55% against Ethereal), fully piercing Ethereal resistance on that direct hit.',
        'Ancient Dragon': 'During a wave, attack damage rises gradually to +85% after about 30s. After 30s, every fourth shot also hits other enemies in 92 range for 110% attack damage and burns the primary target for 30% attack damage per second for 4s. Power resets next wave.',
        Rune: 'Each shot rolls: 1–2 burns for 12% attack damage per second for 2s; 3–4 slows by 30% for 1.8s; 5–6 chains to 2 enemies in 80 range, starting at 50% attack damage. Hits on Magical enemies also silence for 1.2s; low-roll direct hits ignore 30% of physical armor reduction.',
        Curse: `${mark} Repeated hits build up to 5 corrosion stacks. Later direct hits ignore 10% of physical armor reduction per stack (16% against Armored), capped at 75%.`,
        Gravity: pull(24, true),
        Time: `${slow} Leaves a 3s ground zone in ${48 + t * 4} range that slows by 30%, or 50% on a matched target. Zones affect non-Flying enemies.`,
        Mirror: 'Every third attack copies 65% of the basic attack damage of the first nearby eligible die within 140 range, capped at 78% of Mirror’s own attack damage. It copies damage only, not the other die’s abilities. Echo, Mirror and Wildcard cannot copy one another.',
        Portal: `Prioritizes Fast targets. ${pull(50)}`,
        Hex: `${mark} If a hexed enemy dies within 3s, the hex spreads to all living enemies within 65 range for 2s, granting a 14% damage mark. It can spread again on a later death while this die remains active.`,
        Prism: `Each hit refracts to 2 extra enemies (3 on Flying targets) within ${95 + t * 8} range. The first refraction deals 53% attack damage. ${chain}`,
        Silence: 'Hits silence the target’s special abilities for 1.5s, or 3s against Support and Summoner enemies. Silence expires unless refreshed by another hit; it does not remove movement or HP.',
        Spellbook: `Repeats a three-shot cycle: mark for +15% allied damage (+25% against Magical) for 3s; slow by 35% for 2s; splash other enemies in ${radius} range for 70% attack damage.`,
        Lucky: 'Rolls 1–4 deal normal damage. A 5 deals 1.7× direct damage; a 6 deals 2.5×. High-roll hits gain another 35% against Bosses, before the listed trait specialty.',
        Loaded: 'Rolls twice and keeps the higher result. Direct damage gains 13% per point above 1: from +0% on a 1 to +65% on a 6. Nearby Oracle can raise the kept result by 1, up to 6.',
        'Snake Eyes': 'Two consecutive rolls of 1 make the second shot deal 5× direct damage, or 8× against Bosses before its trait specialty. Any other result breaks the pair.',
        Doubles: 'When a roll matches the previous roll, the hit chains to 1 extra enemy, or 3 against Swarm, within 75 range per jump. The first bonus hit deals 65% attack damage; later jumps lose 15% each.',
        Jackpot: `A roll of 6 makes the shot explode, dealing 55% attack damage to other enemies within ${55 + t * 5} range. Other rolls remain single-target.`,
        Roulette: `Rolls 1–2 slow by 35% for 1.6s; 3–4 splash other enemies within ${radius} range for 65% attack damage; 5–6 chain to 2 extra enemies (3 against Magical), starting at 50% attack damage in 90 jump range. A 6 also doubles direct damage.`,
        Coinflip: 'Rolls 1–3 deal 70% direct damage and shorten the next delay by 30%; 4–6 deal 165% direct damage and lengthen the next delay by 30%. Direct hits gain another 20% against Normal enemies, before the trait specialty.',
        'High Roller': 'Consecutive rolls of 5 or 6 build up to 8 high-roll stacks. Each grants +18% direct damage; any lower roll resets the streak. Against Bosses, each stack also adds 5% to a separate ability multiplier.',
        Comeback: 'Three consecutive rolls of 1 or 2 empower the third hit to 2.6× direct damage, then clear the low-roll charge. Against Shielded targets it gains another 40% damage and can strip extra shield equal to one attack.',
        Wildcard: 'Each hit chooses an eligible ally within 140 range using its roll, then adds 65% of that ally’s basic attack damage, capped at 78% of Wildcard’s own attack damage. Does not copy abilities; excludes Echo, Mirror and Wildcard.',
        Glue: `${slow} Leaves a 2s sticky zone in ${48 + t * 4} range, slowing by 30% (50% on a matched target). Flying enemies ignore both the puddle and its on-hit slow.`,
        Chain: 'Slows the primary target and 1 other enemy within 70 range by 45% for 2s, or 3s when the primary target is Fast. This is a shared slow, not shared HP or damage.',
        Quicksand: `${slow} Leaves a 2s ground zone in ${48 + t * 4} range, slowing by 30% (50% on an Armored target). Flying enemies ignore the zone and its on-hit slow.`,
        Mine: 'Each hit places a mine at the impact position. It explodes after 0.55s for 80% attack damage in 65 range (83 on Swarm targets). Mines are ground effects and cannot damage Flying enemies.',
        Magnet: pull(24, true),
        Repulsion: pull(42),
        Frostbite: frost,
        Beacon: `${mark} Direct hits against Ethereal enemies ignore 60% of type resistance. Applies a 2s Revealed status; existing unrelated defenses remain.`,
        Dispel: 'After hitting, strips shield equal to one attack (two attacks against Shielded or Support). Removes sourced damage-reduction, formation and positive speed buffs currently on the target; it does not remove innate armor.',
        Warden: `Your chosen die is protected from new enemy debuffs, stuns and attack slows. Existing effects of those kinds are cleared. Protection pauses while Warden's support abilities are disabled. ${aura}`,
        Haste: `Your chosen die attacks ${percent(B.haste * (1 + t * .025) - 1)} faster. ${aura}`,
        Scope: `Your chosen die gains ${B.scopeRange + t * 4} attack range, plus 15 while a matching Flying enemy is within 180 of Scope. ${aura}`,
        Amplifier: `Your chosen die gains ${percent(B.amplifier * (1 + t * .025) - 1)} attack damage. ${aura}`,
        Catalyst: `Your chosen die applies roster status effects that last 25% longer and roster damage-over-time effects that deal 20% more damage per second. Does not amplify every legacy or Fire evolution effect. ${aura}`,
        Conductor: `Own hits chain to 2 additional enemies (3 against Swarm), starting at 53% attack damage. Hits by your chosen die also trigger a chain using Conductor’s attack damage: 1 extra enemy (2 against Swarm), starting at 32% damage in 80 jump range. Only one Conductor assists each hit. ${chain} ${aura}`,
        Echo: 'Every hit adds a copied basic strike from the first eligible die within 140 range: 65% of the ally’s attack damage, capped at 78% of Echo’s own damage. Copies damage only; Echo, Mirror and Wildcard are excluded.',
        Harmony: `Your chosen die gains 5% attack speed for each distinct other die type deployed anywhere on the board, capped at 30%. More copies of one type do not raise this bonus. ${aura}`,
        Battery: `Each attack made by another die within 145 range stores 0.45 energy; nearby allies also supply 0.3 energy per second each. Stores up to 8. At 3+ energy, its next impact consumes it for +30% direct damage per energy. A rolled 6 also splashes other enemies in ${radius} range for 100% attack damage.`,
        Relay: `Your chosen die gains ${B.relayRange + t * 4} attack range, plus 15 while a Fast enemy is within 180 of Relay. ${aura}`,
        Tempo: `Your chosen die gains ${percent(1.12 * (1 + t * .025) - 1)} attack speed and ${percent(1.09 * (1 + t * .025) - 1)} attack damage. Hits on Shielded targets strip extra shield equal to 60% attack damage. ${aura}`,
        Mint: `Hits mark for 4s. A credited kill by Mint or an ally killing its marked enemy can grant 12% extra regular chips. ${economy}`,
        Bounty: `Hits mark for 4s. Any die defeating the marked enemy during that time can earn 16% extra regular chips. ${economy}`,
        Vault: `Stores 4% of credited kill chips from enemies defeated within 145 range. Pays its stored amount once it reaches 5 chips, then resets. Unpaid storage clears next wave. ${economy}`,
        Coupon: `Your chosen die receives a 12% discount on normal level upgrades. Skills, gear and tiles are excluded. ${aura}`,
        Dividend: `After a successful wave clear, attempts to pay 15% of that wave’s credited kill chips. Also works in Farm. Larger enemy rewards raise the payout; it does not pay on failures. ${economy}`,
        Treasure: `Hits mark Bosses for 4s. A credited boss kill by Treasure or an ally killing that marked boss can grant 15% extra regular chips. Does not increase black-chip boss rewards or drop more gear. ${economy}`,
        Gambit: `Hits mark for 2s. Defeating the target before the mark expires can grant 18% extra chips, or 25% against Fast targets. ${economy}`,
        Cashback: `When your chosen die buys a normal level upgrade, refunds 8% of the listed chip price. Skill, gear and tile purchases are excluded. ${aura}`,
        Interest: `After a successful wave clear, pays the smaller of 1.5% of the current regular-chip balance or 10% of that wave’s credited kill chips. No continuous payout while idle. ${economy}`,
        Collector: `A non-summoned enemy entering 115 range can pay 1.5% of its normal reward, or 2.5% for Swarm. Each enemy slot is collected once per wave by this die; integer rounding and the bonus budget apply. ${economy}`,
        Thorn: poison('3', 'The bleed uses magical damage and does not count as a burn.'),
        Vine: 'Each hit roots a non-Boss target for 1.2s, or 2s against Fast. Bosses instead retain at least 65% movement speed. Hits refresh the duration.',
        Spore: `${poison('3')} Hits also infect other enemies within 45 range (68 on Swarm targets) for 2s at 9% attack damage per second. Infection spreads on hit, not on death.`,
        Bee: 'Shots track Flying enemies. Each hit strikes up to 2 other enemies within 58 range for 50% attack damage, or 70% when its primary target is Flying.',
        Mushroom: `${poison('3')} Each hit also leaves a 2.5s poison zone in 52 range dealing 6% attack damage per second to non-Flying enemies.`,
        Phoenix: `${burn} Every fourth shot adds an explosion dealing 110% attack damage to other enemies within ${radius} range.`,
        Wolf: 'A direct hit gains 35% damage if another projectile is already targeting the same enemy at impact, or 70% against Beast targets. The bonus rewards concentrated allied fire; it is not active on every solo hit.',
        Serpent: poison('4, or 6 against Bosses', 'Reaching the stack limit adds a 220%-attack-damage burst and resets the buildup; the existing timed poison continues until refreshed or expired.'),
        Coral: 'Every hit schedules a spike burst after 0.3s for 80% attack damage in 65 range (83 on Armored targets). Direct hits ignore 25% of physical armor reduction, or 50% against Armored. Ground spikes do not hit Flying enemies.',
        Leviathan: `${pull(24, true)} Other pulled enemies also take 50% attack damage. Leaves a 2.5s ground zone in 68 range dealing 10% attack damage per second and slowing by 25%.`,
        Comet: 'Each hit calls a comet at the impact position after 0.3s: 80% attack damage to all enemies within 65 range, or 83 when targeting Swarm. It can hit Flying enemies.',
        'Black Hole': `${pull(24, true)} Other pulled enemies take 50% attack damage. Leaves a 2.5s ground field in 68 range dealing 10% attack damage per second and slowing by 25%.`,
        Eclipse: 'Odd shots apply a 3s burn dealing 16% attack damage per second. Even shots slow movement by 35% for 2s, or 55% against Regenerating and Fast targets. Burns suppress regeneration; bosses retain 65% speed.',
        Quantum: `Rolls of 5 or 6 strike 2 extra enemies within 95 range. Against an Ethereal primary target, each extra hit deals 55% attack damage and ignores 50% of type resistance; otherwise it chains starting at 70% attack damage. ${chain}`,
        Chronos: 'Each hit schedules a repeat at the same position after 0.45s, dealing 55% attack damage (80% against Bosses) if an enemy is still within 36 range. Direct boss hits also gain 25% damage before the trait specialty.',
        Void: 'Direct hits ignore 45% of physical armor reduction and 30% of type resistance. Against Ethereal or Armored targets, these become 75% armor reduction and 65% type resistance. Shields still absorb remaining damage normally.',
        Oracle: `Your chosen die adds 1 to its attack roll, capped at 6. Affects implemented roll-based abilities; summon odds stay the same. ${aura}`,
        Constellation: 'Each hit draws up to 3 links to other dice within 170 range. Enemies along each link take 32% of Constellation’s attack damage. An enemy on multiple links can take one hit from each link.',
        Crown: 'Each roll of 6 by another die within 150 range stores 1 energy, up to 12. With at least 4 stored, Crown’s next shot consumes all energy for +55% direct damage per energy. Stored energy resets each wave.',
        'Dragon Emperor': 'Every hit adds a synchronized strike for each Dragon-category die within 180 range: 60% of the Emperor’s attack damage per dragon, or 90% against Bosses. These are bonus hits, not copies of dragon abilities.'
    };
    return descriptions[name];
}

function legacyDescription(id, t) {
    const E = DICE_EFFECTS;
    return {
        ice: `Hits slow by ${percent(1 - (t >= 2 ? E.ice.improvedSlow : E.ice.slow))} for ${t >= 1 ? E.ice.improvedDuration : E.ice.duration}s; slow strength is 25% greater on Fast/Flying. Every fourth hit freezes for ${E.ice.freeze}s. Bosses retain at least 65% speed.`,
        storm: `Hits chain to ${E.storm.jumps + (t >= 1 ? 1 : 0) + (t >= 3 ? 1 : 0)} enemies in ${t >= 3 ? E.storm.finalRadius : E.storm.radius} range. Each jump deals 70% of the previous hit’s damage. Each enemy is hit once per chain.`,
        venom: `Hits stack poison up to ${t >= 3 ? E.venom.finalStacks : E.venom.stacks + (t >= 1 ? 1 : 0)} times, each dealing ${percent(E.venom.dpsRatio)} attack damage per second for ${t >= 3 ? E.venom.finalDuration : E.venom.duration}s. Hits refresh duration; it lasts 35% longer on Regenerating/Boss targets.`,
        luck: `Every ${t >= 2 ? 4 : 5}th shot is a ${t >= 3 ? E.luck.finalCritical : 2.4}× critical. Credited kills by this die grant ${percent(t >= 3 ? E.luck.finalBonus : t >= 1 ? E.luck.improvedBonus : E.luck.rewardBonus)} bonus regular chips. Zero-reward enemies grant no bonus.`,
        support: `Your chosen die attacks ${percent((t >= 3 ? E.support.finalHaste : E.support.haste) - 1)} faster${t >= 1 ? ` and gains ${percent(E.support.power - 1)} damage` : ''}${t >= 2 ? `, plus ${E.support.extraRange} range` : ''}. ${aura}`,
        blast: 'Every shot explodes for 65% attack damage to other enemies within its splash range. The primary target takes its normal hit only. Skill upgrades enlarge the explosion, pierce armor and add periodic shockwaves.',
        prism: `Copies an elemental effect from the nearest eligible legacy Fire/Ice/Storm/Venom/Blast die within ${t >= 2 ? E.prism.improvedRange : E.prism.range} range, at ${percent(t >= 1 ? E.prism.improvedStrength : E.prism.strength)} strength. It copies a base elemental effect, not purchased skill trees.`,
        magnet: `Hits pull enemies ${t >= 3 ? E.magnet.improvedPull : E.magnet.pull} path units backward (25% farther against Fast/Beast; bosses move one quarter as far). Each enemy has a ${E.magnet.cooldown}s cooldown for this source.`,
        shatter: `Hits deal ${percent(t >= 1 ? E.shatter.improvedShieldBonus : E.shatter.shieldBonus)} additional shield damage and mark for ${E.shatter.markDuration}s, increasing allied damage by ${percent(t >= 2 ? E.shatter.improvedMark : E.shatter.mark)}. Strongest fracture applies.`,
        echo: `Hits bounce to another enemy within ${t >= 2 ? E.echo.improvedRadius : E.echo.radius} range for ${percent(t >= 1 ? E.echo.improvedRatio : E.echo.ratio)} attack damage. Prioritizes Flying/Swarm targets; never hits the same enemy twice in one chain.`,
        roulette: `Cycles through four faces in order: ${t >= 1 ? E.roulette.improvedCritical : E.roulette.critical}× direct damage; ${percent(1 - E.roulette.slow)} slow for ${E.roulette.slowDuration * (t >= 2 ? 1.5 : 1)}s; 65% splash damage in ${E.roulette.areaRadius * (t >= 2 ? 1.4 : 1)} range; an 80%-damage chain hit. This legacy die uses a fixed cycle, not random rolls.`
    }[id];
}

function fireSkillDescription(id) {
    const d = S.dawn, c = S.chariot;
    return {
        sunscorch: `Every fifth shot applies a ${S.burn.duration}s burn dealing ${S.burn.dps} base damage per second. Reapplication refreshes duration and suppresses regeneration.`,
        awakening: `Sunscorch lasts ${S.burn.awakenedDuration}s and deals ${S.burn.awakenedDps} base damage per second. Unlocks one of three exclusive branches.`,
        blazingShots: 'Every shot applies or refreshes Sunscorch instead of only every fifth shot.',
        solarFlare: `Hitting a target already burning from this die explodes for ${percent(S.flare.damageMultiplier)} attack damage to enemies within ${S.flare.radius} range. Cooldown: ${S.flare.cooldown}s.`,
        supernova: `Every ${S.supernova.interval}s, consumes this die’s burns on enemies in attack range. Each takes ${S.supernova.damageMultiplier}× attack damage plus ${percent(S.supernova.remainingBurnMultiplier)} of its remaining burn damage.`,
        firstLight: `Sunscorch also Illuminates for its duration. Non-burn/non-trail allied damage to Illuminated targets increases by ${percent(d.alliedDamageBonus)}.`,
        radiantBlessing: `Your chosen die attacks ${percent(d.attackSpeedMultiplier - 1)} faster while attacking an Illuminated enemy. ${aura}`,
        eternalDawn: `Your chosen die gains ${percent(d.rangeMultiplier - 1)} attack range. Enemies within ${d.auraRadius} range of Fire are Illuminated; the mark fades shortly after leaving. ${aura}`,
        solarChariot: `Every ${c.interval}s sends a chariot along ${c.coverage} path units near this die. Enemies it passes within ${c.hitRadius} range take ${c.hitDamageMultiplier}× attack damage once per pass.`,
        burningTrail: `The chariot leaves ground trails lasting ${c.trailDuration}s. Enemies within ${c.trailRadius} range take ${c.trailDps} base damage per second. Flying enemies ignore the ground trail.`,
        celestialCircuit: `Extends the chariot’s travel to ${c.circuitCoverage} path units. While it runs, fires an extra projectile every ${c.circuitShotInterval}s at an enemy within ${c.circuitRadius} of the chariot, even outside normal attack range.`
    }[id];
}

export function diceSkillDescription(hero, index) {
    if (CORE_SKILLS[hero.definition.id]) return CORE_SKILLS[hero.definition.id][index]?.description ?? '';
    const die = byId.get(hero.definition.id);
    if (!die) return DICE_SKILLS[hero.definition.id]?.[index]?.description ?? '';
    const rows = [
        [
            'Every fourth successful primary hit marks the target for 3s: all dice deal 12% more damage to it. Strongest damage mark applies.',
            'On that same fourth-hit pulse, also marks one other enemy within 85 range. If found, both targets are slowed by 28% for 1.5s. Adds no extra damaging projectile.',
            'Every fourth successful hit also roots the primary target for 1s. Bosses are slowed to 65% speed for 0.5s instead.'
        ], [
            'Every fourth successful hit marks the primary target for +10% allied damage for 3s. Other enemies within 48 range are slowed by 22% for 1.4s.',
            'Expands the pulse to 78 range and leaves a 2s ground zone in 52 range that slows by 28%. Flying enemies ignore the zone.',
            'The same fourth-hit pulse also applies damage over time to other enemies within 78 range: 7% attack damage per second for 2.5s. Fire-type dice burn; other elemental dice poison.'
        ], [
            'Every fifth successful hit burns the primary target for 10% attack damage per second for 2.5s and slows other enemies within 58 range by 22% for 1.2s.',
            'Each fifth-hit pulse also grants your chosen die +15% attack speed for 2s, anywhere on the board. Set BUFF TARGET on this die. Strongest haste applies.',
            'Each fifth-hit pulse silences other enemies within 72 range for 1s and marks them for +12% allied damage for 3s. Dragon Bond now lasts 3s.'
        ], [
            `Every fourth successful hit pulls the primary target backward by 29 path units and silences it for 1s. Pull grows to 34 then 39 units at later skill tiers. ${recovery}`,
            'That fourth-hit pulse also pulls other enemies within 68 range backward by 18 path units and slows them by 28% for 1.5s. Shared displacement recovery applies.',
            'Every fourth successful hit also marks the primary target for 3s so all dice deal 20% more damage to it. Strongest damage mark applies.'
        ], [
            'A successful hit rolled as 6 marks the primary target for +15% allied damage for 3s and slows one other enemy within 82 range by 32% for 1.5s.',
            `On a 6, also pulls that second enemy backward by 16 path units and other enemies within 65 range by 15. ${recovery}`,
            'On a 6, also marks other enemies within 72 range for +15% allied damage for 3s and roots them for 0.8s. Bosses are slowed to 65% speed for up to 0.5s.'
        ], [
            'Every fourth successful hit slows other enemies within 62 range by 42% for 2s. The primary target is excluded from this pulse.',
            `Expands that pulse to 86 range and pulls affected enemies backward by 20 path units. ${recovery}`,
            'Every fourth successful hit also roots those nearby enemies for 0.8s. Bosses are slowed to 65% speed for up to 0.5s. This triggers on each pulse, not every fourth pulse.'
        ], [
            'Every fifth successful hit grants your chosen die +12% attack speed for 2s, anywhere on the board. Set BUFF TARGET on this die. Strongest haste applies.',
            'The same rally also grants +10% attack damage for 2s. Strongest damage aura applies; does not multiply matching auras.',
            'Rally triggers every fourth successful hit instead of every fifth, and its attack-speed and damage buffs last 3s.'
        ], [
            `Every fourth successful hit marks the primary target for 3s. Defeating it while marked can grant 20% extra regular chips. ${economy}`,
            'Extends the reward mark to 5s and also marks one other enemy within 72 range for 5s. It still requires a credited kill.',
            'The primary reward mark grants another 15% regular-chip bonus if its target is a Boss. The shared per-wave bonus budget still applies; no extra black chips.'
        ], [
            'Every fourth successful hit poisons for 10% attack damage per second for 3s and roots the primary target for 0.55s. Bosses are slowed instead.',
            'Extends that primary poison to 4s. Also poisons other enemies within 60 range for 7% attack damage per second for 3s.',
            'That pulse now roots the primary target for 1s and spreads poison within 82 range. Boss roots become a 65%-speed slow lasting up to 0.5s.'
        ], [
            `Every fifth successful hit marks the primary target for +14% allied damage for 3s, then chains to 1 other enemy in 95 range for 32% attack damage. ${chain}`,
            `The pulse now chains to 2 enemies and pulls other enemies within 88 range backward by 16 path units, slowing them by 25% for 1.4s. ${recovery}`,
            'Every fifth successful hit also roots those nearby enemies for 0.8s. Bosses are slowed to 65% speed for up to 0.5s.'
        ]
    ];
    return rows[die.category][index];
}

export function diceAbilityDetails(hero, collection = {}) {
    const id = hero.definition.id, die = byId.get(id), t = hero.diceSkills?.tier ?? 0;
    const pattern = activeAttackPattern(hero, collection);
    const details = [{ name: `Skill stage ${skillPips(hero)} / 6`, state: 'BUILD', description: `Pips represent purchased major skills, never ordinary levels. Specialization: ${hero.diceSkills?.specialization ?? hero.solarSkills?.branch ?? 'none'}. Attack weapon: ${pattern ? ATTACK_WEAPONS[pattern.id].name + (pattern.source === 'poker' ? ` from ${pattern.name}` : '') : 'Basic Shot'}.` }];
    if (pattern) details.push({ name: ATTACK_WEAPONS[pattern.id].name, state: 'WEAPON', description: ATTACK_WEAPONS[pattern.id].description });
    if (id === 'hyperion') {
        const s = hero.stats();
        details.push({ name: 'Fire shot & burst', description: `Fires a single-target projectile. Every ${s.burstEvery}th shot deals ${s.burstMultiplier.toFixed(2)}× direct damage and ${percent(s.splashRatio)} attack damage to other enemies within ${s.splashRadius} range. Burning damage requires Sunscorch below.`, state: 'INNATE' });
    } else {
        const description = die ? rosterAbilityDescription(die.name, t) : legacyDescription(id, t);
        if (!description) throw new Error(`Missing die ability explanation: ${id}`);
        details.push({ name: die?.name ?? hero.definition.name, description, state: 'INNATE' });
    }
    const stats = hero.stats();
    details.push({ name: 'Normal-hit criticals', state: 'INNATE',
        description: `Each normal projectile has a ${Math.round((stats.critChance ?? CRITICAL_RULES.baseChance) * 1000) / 10}% chance to deal ${CRITICAL_RULES.multiplier}× damage and show a large yellow number. Equipped weapons and active runes can raise the chance; higher gear tiers improve their bonuses, capped at ${CRITICAL_RULES.maxChance * 100}%. Guaranteed critical abilities keep their own multiplier. Damage-over-time ticks do not roll criticals.` });
    const specialty = DICE_SPECIALTIES[id];
    if (specialty) {
        const traits = specialty.traits.map(trait => ENEMY_TRAITS[trait]?.name ?? trait).join(' / ');
        const bonuses = [specialty.damageBonus && `${percent(specialty.damageBonus)} more damage`,
            specialty.burnBonus && `${percent(specialty.burnBonus)} stronger burn`,
            specialty.attackSpeedBonus && `${percent(specialty.attackSpeedBonus)} faster attacks`,
            specialty.shieldDamageBonus && `${percent(specialty.shieldDamageBonus)} extra shield damage`,
            specialty.armorPiercing && `ignores ${percent(specialty.armorPiercing)} of armor reduction`].filter(Boolean);
        details.push({ name: `Specialty · ${traits}`, description: `Against any listed trait: ${bonuses.join('; ')}. Matching multiple listed traits applies this specialty once. Innate ability references to “matched traits” mean these targets; defenses still apply.`, state: 'INNATE' });
    }
    if (die) details.push({ name: 'Effect rules', description: 'Damage percentages refer to this die’s attack damage before enemy defenses. Burns and poison refresh per source unless a stack limit is stated. Damage marks use the strongest value. Ground zones cannot hit Flying enemies; projectiles can.', state: 'REFERENCE' });
    if (id === 'hyperion') {
        const purchased = hero.solarSkills?.purchased ?? [];
        for (const [key, skill] of Object.entries(SOLAR_SKILLS)) details.push({ name: `${skill.branch ? `${SOLAR_BRANCHES[skill.branch].name} · ` : ''}${skill.name}`,
            description: `${fireSkillDescription(key)}${skill.requires.length ? ` Requires ${skill.requires.map(id => SOLAR_SKILLS[id].name).join(', ')}.` : ''}`,
            state: purchased.includes(key) ? 'UNLOCKED' : 'LOCKED', locked: !purchased.includes(key) });
    } else for (const [index, skill] of (DICE_SKILLS[id] ?? []).entries()) details.push({
        name: `Skill ${index + 1} · ${skill.name.replace(`${die?.name}: `, '')}`,
        description: `${diceSkillDescription(hero, index)} Requires die level ${diceSkillLevel(hero, index)}${index ? ' and the previous skill' : ''}; costs ${diceSkillCost(hero, index)} black chips.`,
        state: index < t ? 'UNLOCKED' : 'LOCKED', locked: index >= t
    });
    return details;
}

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function renderDiceDetails(details) {
    return details.map(effect => `<p${effect.locked ? ' class="dice-effect-locked"' : ''}><strong>${escape(effect.name)}</strong><span class="dice-effect-state">${escape(effect.state)}</span><br>${escape(effect.description)}</p>`).join('');
}
