import { ENEMY_TRAITS } from '../game/enemies/traits.js';
import { DICE_DEBUFFS } from '../game/combat/diceDebuffs.js';
import { DICE_COMBAT_DESCRIPTIONS, DICE_SPECIALTIES } from './diceDefinitions.js';
import { ROSTER_100 } from './roster100.js';
import { ENEMY_LORE, DICE_LORE } from './fieldGuideLore.js';

export const escapeGuideText = text => String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const TRAIT_ORDER = ['normal', 'fast', 'swarm', 'armored', 'shielded', 'regenerating', 'flying', 'ethereal', 'undead', 'magical', 'support', 'summoner', 'beast', 'boss'];
const colors = ['#c5c6d7', '#ffcf70', '#ffad85', '#b4c5df', '#83deff', '#a9e18b', '#a6e9ed', '#c2adf1', '#bfc7b5', '#dcadf6', '#f3aece', '#debc8f', '#e8be7b', '#ff8e9c'];
export const TRAIT_STYLES = Object.freeze(Object.fromEntries(TRAIT_ORDER.map((id, i) => [id, { ...ENEMY_TRAITS[id], color: colors[i] }])));

const paths = {
    normal: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
    fast: '<path d="m14 2-9 12h7l-2 8 9-12h-7z"/>',
    swarm: '<rect x="2" y="7" width="6" height="11" rx="1"/><rect x="9" y="4" width="6" height="14" rx="1"/><rect x="16" y="7" width="6" height="11" rx="1"/>',
    armored: '<path d="m12 2 8 4v7c0 5-8 9-8 9s-8-4-8-9V6zM8 9h8m-8 4h8"/>',
    shielded: '<circle cx="12" cy="12" r="9"/><path d="M6 10a7 7 0 0 1 6-5m-4 9 3 3 6-7"/>',
    regenerating: '<path d="M12 21S1 14 3 8c2-5 7-4 9 0 2-4 7-5 9 0 2 6-9 13-9 13ZM8 12h8m-4-4v8"/>',
    flying: '<path d="M3 4q14 0 18 4-4 13-15 13l6-7H6l7-5H3z"/>',
    ethereal: '<path d="M5 21V10a7 7 0 0 1 14 0v11l-4-3-3 3-3-3zM9 9v3m6-3v3"/>',
    undead: '<path d="M5 15a9 9 0 1 1 14 0l-2 1v5H7v-5zM10 17v4m4-4v4"/><circle cx="8" cy="10" r="2"/><circle cx="16" cy="10" r="2"/>',
    magical: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3zM19 3v4m-2-2h4"/>',
    support: '<path d="M5 22V3l15 3-4 5 4 5-15-3"/>',
    summoner: '<ellipse cx="12" cy="17" rx="10" ry="4"/><path d="M12 2v12m-5-5 5 5 5-5M3 9V6m18 3V6"/>',
    beast: '<path d="M6 20c-4-4 0-9 6-9s10 5 6 9c-3 2-3-1-6-1s-3 3-6 1z"/><ellipse cx="4" cy="9" rx="2" ry="3"/><ellipse cx="9" cy="5" rx="2" ry="3"/><ellipse cx="15" cy="5" rx="2" ry="3"/><ellipse cx="20" cy="9" rx="2" ry="3"/>',
    boss: '<path d="m3 7 5 5 4-9 4 9 5-5-2 14H5zM6 17h12"/>',
    attack: '<path d="m4 20 16-16-3 9-4-2-2-4M3 15l6 6"/>',
    splash: '<path d="m12 1 2 7 8-3-5 7 6 4-9-1-2 8-3-8-8 1 6-4-5-7 8 3z"/>',
    chain: '<path d="m9 5 3-2a5 5 0 0 1 7 7l-3 3m-1 6-3 2a5 5 0 0 1-7-7l3-3m1 6 6-10"/>',
    pierce: '<path d="M2 12h19m-5-5 5 5-5 5M6 4v16m6-16v16"/>',
    burn: '<path d="M12 22C0 19 4 9 9 6c-1 5 3 3 4-4 12 10 11 18-1 20zM12 19q-6-4 0-9 6 5 0 9"/>',
    slow: '<circle cx="12" cy="13" r="9"/><path d="M12 7v7l5 3M9 1h6"/>',
    freeze: '<path d="M12 1v22M2 6l20 12M2 18 22 6M8 4l4 3 4-3M8 20l4-3 4 3M2 10l5-1 1-5m14 10-5 1-1 5M2 14l5 1 1 5m14-10-5-1-1-5"/>',
    poison: '<path d="M12 2C8 8 4 11 4 16a8 8 0 0 0 16 0c0-5-4-8-8-14zM8 15h1m6 0h1m-6 4h4"/>',
    corrode: '<path d="m12 2 6 8-5 6-6-6zM3 21h18M8 18l-3 3m11-3 3 3"/>',
    mark: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
    push: '<path d="M2 7h14l-4-4m4 4-4 4M2 17h14l-4-4m4 4-4 4M21 3v18"/>',
    pull: '<path d="m2 7 6 5-6 5m20-10-6 5 6 5M5 12h14"/><circle cx="12" cy="12" r="3"/>',
    teleport: '<ellipse cx="5" cy="12" rx="3" ry="9"/><ellipse cx="19" cy="12" rx="3" ry="9"/><path d="M7 12h10m-3-3 3 3-3 3"/>',
    root: '<path d="M12 2v12L5 22m7-8 7 8M3 5q9-2 9 7-9 2-9-7zm18-1q-9-2-9 7 9 2 9-7z"/>',
    weaken: '<path d="M12 2v17m-7-6 7 8 7-8M3 4l4 3m14-3-4 3"/>',
    silence: '<path d="M3 9h5l6-6v18l-6-6H3zM18 9l5 6m0-6-5 6"/>',
    scramble: '<path d="M2 5h5l10 14h5m-5-4 5 4-5 4M2 19h5L17 5h5m-5-4 5 4-5 4"/>',
    misroll: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12h8"/><circle cx="8" cy="7" r="1"/><circle cx="16" cy="17" r="1"/>',
    obscure: '<path d="M5 17a5 5 0 0 1 0-10 7 7 0 0 1 13-1 5 5 0 0 1 1 11M2 21h17M4 13h18"/>',
    jam: '<path d="m8 2 8 0 6 6v8l-6 6H8l-6-6V8zM9 7v10m6-10v10"/>',
    nullify: '<circle cx="12" cy="12" r="9"/><path d="m5 19 14-14"/>',
    corrupt: '<path d="m12 2 8 5v10l-8 5-8-5V7zM8 8l8 8m0-8-8 8"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="16" cy="16" r="1"/>',
    economy: '<circle cx="12" cy="12" r="9"/><path d="M12 5v14m4-11H9a3 3 0 0 0 0 5h6a3 3 0 0 1 0 5H7"/>',
    haste: '<path d="M3 18 10 12 3 6m8 12 7-6-7-6M21 4v16"/>',
    power: '<path d="M5 22V9h5V2h4v7h5v13zM8 17h8"/>',
    range: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6M3 3l6 6m12-6-6 6M3 21l6-6m12 6-6-6"/>',
    charge: '<path d="M4 6h16v15H4zM9 6V2h6v4m-2 3-5 6h4l-1 4 5-6h-4z"/>'
};
export const guideIcon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[id] ?? paths.magical}</svg>`;
export function traitBadges(traits = [], { targets = false } = {}) {
    return [...new Set(traits)].map(id => {
        const trait = TRAIT_STYLES[id]; if (!trait) return '';
        return `<span class="guide-badge guide-trait${targets ? ' guide-target' : ''}" data-trait="${id}" style="--badge-color:${trait.color}" title="${escapeGuideText(`${targets ? 'Matchup target: ' : ''}${trait.name} — ${trait.description}`)}">${guideIcon(id)}<span>${trait.name}</span></span>`;
    }).join('');
}
export const MECHANICS = Object.freeze(Object.fromEntries([
    ['attack', 'Direct attack', 'attack', '#cfc9e2'], ['rapid', 'Rapid fire', 'haste', '#ffcf85'], ['splash', 'Area damage', 'splash', '#ffb28a'],
    ['precision', 'Precision', 'mark', '#e6adbf'], ['ramp', 'Damage buildup', 'power', '#ebb893'], ['pierce', 'Piercing', 'pierce', '#c4d4ef'],
    ['multi', 'Multiple targets', 'swarm', '#f2c390'], ['chain', 'Chain attack', 'chain', '#a7ccff'], ['delayed', 'Delayed hit', 'slow', '#e7cb9d'],
    ['return', 'Return hit', 'copy', '#dfc9a6'], ['execute', 'Finisher', 'attack', '#ef9daa'], ['burn', 'Burn / anti-heal', 'burn', '#ffa080'],
    ['slow', 'Slow', 'slow', '#96d4fb'], ['freeze', 'Freeze', 'freeze', '#b1e8ff'], ['poison', 'Poison stacks', 'poison', '#b3dd8d'],
    ['bleed', 'Bleed', 'poison', '#f996ac'], ['corrode', 'Armor corrosion', 'corrode', '#bad888'], ['push', 'Knockback', 'push', '#9bdddc'],
    ['pull', 'Pull', 'pull', '#cab3ef'], ['mark', 'Damage mark', 'mark', '#efaccb'], ['alternate', 'Alternating attacks', 'scramble', '#c6b4ee'],
    ['zone', 'Ground zone', 'root', '#b4d49c'], ['haste', 'Attack speed buff', 'haste', '#f1ce85'], ['disrupt', 'Ability disruption', 'silence', '#d7b5ee'],
    ['armor', 'Armor penetration', 'armored', '#bbcbe7'], ['shieldBreak', 'Shield damage', 'shielded', '#a5e4ff'], ['reward', 'Chip reward', 'economy', '#f2d18f'],
    ['spells', 'Spell cycle', 'magical', '#d6b0f3'], ['copy', 'Copy attack', 'copy', '#d3c5ec'], ['teleport', 'Teleport back', 'teleport', '#bda5f0'],
    ['spread', 'Spread on defeat', 'summoner', '#c5b4e7'], ['silence', 'Silence', 'silence', '#c5c5e9'], ['roll', 'Roll-triggered', 'dice', '#f6c3dc'],
    ['root', 'Root / tether', 'root', '#acda9c'], ['reveal', 'Reveal', 'mark', '#c5e6e9'], ['dispel', 'Remove buffs', 'nullify', '#d6c2ef'],
    ['ward', 'Debuff protection', 'shielded', '#b6e3c5'], ['range', 'Range buff', 'range', '#b9d3ee'], ['power', 'Damage buff', 'power', '#efb7b9'],
    ['status', 'Stronger statuses', 'magical', '#cbb2df'], ['charge', 'Charged attack', 'charge', '#f4cd8b'], ['resist', 'Resistance pierce', 'ethereal', '#c7b6ed'],
    ['team', 'Team synergy', 'support', '#e3bad5']
].map(([id, name, icon, color]) => [id, { id, name, icon, color }])));
const mechanicRows = `
Dart|rapid,precision
Cannon|splash
Sniper|precision
Gatling|rapid,ramp,armor
Piercing|pierce,multi
Scatter|multi,precision
Ricochet|chain
Mortar|delayed,splash
Boomerang|return,slow
Executioner|execute,burn
Flame|burn
Frost|slow
Lightning|chain
Venom|poison
Acid|corrode,mark
Gale|push
Earthquake|delayed,splash,armor
Tidal|pierce,multi
Solar|burn,mark
Lunar|alternate,resist
Flame Dragon|burn,splash,zone
Frost Dragon|freeze
Thunder Dragon|chain,roll
Jade Dragon|haste,disrupt
Obsidian Dragon|armor
Crystal Dragon|splash,shieldBreak
Golden Dragon|reward
Hydra Dragon|multi
Moon Dragon|alternate,slow,resist
Ancient Dragon|ramp,burn,splash
Rune|spells,burn,slow,chain
Curse|mark,corrode
Gravity|pull
Time|zone,slow
Mirror|copy
Portal|teleport
Hex|mark,spread
Prism|chain
Silence|silence
Spellbook|spells,splash,mark,slow
Lucky|roll,precision
Loaded|roll
Snake Eyes|roll,charge
Doubles|roll,multi
Jackpot|roll,splash
Roulette|roll,spells
Coinflip|roll,alternate
High Roller|roll,ramp
Comeback|roll,charge,shieldBreak
Wildcard|roll,copy
Glue|zone,slow
Chain|root,multi
Quicksand|zone,slow
Mine|delayed,zone,splash
Magnet|pull,multi
Repulsion|push
Frostbite|freeze
Beacon|reveal,mark
Dispel|dispel,shieldBreak
Warden|ward
Haste|haste
Scope|range
Amplifier|power
Catalyst|status
Conductor|chain,team
Echo|return,copy
Harmony|team,haste
Battery|charge,splash
Relay|range,team
Tempo|haste,power,shieldBreak
Mint|reward
Bounty|reward,mark
Vault|reward
Coupon|reward,team
Dividend|reward
Treasure|reward
Gambit|reward,mark
Cashback|reward,team
Interest|reward
Collector|reward,zone
Thorn|bleed
Vine|root
Spore|poison,spread
Bee|multi,precision
Mushroom|poison,zone
Phoenix|burn,charge,splash
Wolf|team,precision
Serpent|poison,charge
Coral|delayed,armor
Leviathan|pull,slow,zone
Comet|delayed,splash
Black Hole|pull,zone
Eclipse|alternate,burn,slow
Quantum|roll,multi,resist
Chronos|return
Void|armor,resist
Oracle|roll,team
Constellation|multi,team
Crown|roll,charge
Dragon Emperor|team,multi
Fire Die|burn,splash
Ice Die|slow,freeze
Storm Die|chain
Venom Die|poison
Lucky Die|roll,reward
Heart Die|power,haste
Blast Die|splash,armor
Prism Die|pierce
Magnet Die|pull,slow
Shatter Die|shieldBreak,mark
Echo Die|chain
Roulette Die|alternate,splash,slow,chain
`.trim().split('\n');
export const DICE_MECHANICS = Object.freeze(Object.fromEntries(mechanicRows.map(row => {
    const [name, ids] = row.split('|'); return [name, ids.split(',')];
})));
export function abilityBadges(abilities = []) {
    return abilities.map(a => typeof a === 'string' ? MECHANICS[a] : a).filter(Boolean).map(a =>
        `<span class="guide-badge guide-ability" data-ability="${a.id}" style="--badge-color:${a.color ?? '#cec1e7'}" title="${escapeGuideText(a.description ?? a.name)}">${guideIcon(a.icon ?? a.id)}<span>${escapeGuideText(a.name)}</span></span>`).join('');
}
const byId = new Map(ROSTER_100.map(d => [d.id, d]));
export function diceGuide(look) {
    const die = byId.get(look.heroId), specialty = DICE_SPECIALTIES[look.heroId];
    return { lore: DICE_LORE[look.name] ?? 'A veteran defender from the board’s first company, still teaching the new arrivals a few old tricks.',
        description: DICE_COMBAT_DESCRIPTIONS[look.heroId] ?? die?.ability ?? look.type,
        traits: [...(specialty?.traits ?? die?.traits ?? [])], abilityIds: DICE_MECHANICS[look.name] ?? ['attack'],
        matchup: die?.advantage ?? specialty?.label ?? 'General utility', category: die?.category ?? -1 };
}
const percent = n => `${Math.round(n * 100)}%`;
export function enemyGuide(enemy) {
    const abilities = enemy.abilities.map(a => {
        const common = { id: a.id, color: '#cec1e7', icon: a.id };
        const known = {
            sprint: ['Sprint', 'fast', `Moves ${a.speed}× faster for ${a.duration}s, every ${a.cooldown}s.`],
            horde: ['Horde', 'swarm', `Arrives in tightly packed groups of ${a.groupSize}.`],
            armor: ['Heavy Plating', 'armored', `Reduces incoming physical damage by ${percent(a.physicalReduction)}.`],
            barrier: ['Regrowing Barrier', 'shielded', `Starts with a shield worth ${percent(a.hpFraction)} of HP; regenerates after ${a.regenDelay}s without damage.`],
            regeneration: ['Recovery', 'regenerating', `Regenerates ${percent(a.percentPerSecond)} max HP per second${a.regenDelay ? ` after ${a.regenDelay}s without damage` : ''}. Burn suppresses recovery.`],
            flight: ['Flight', 'flying', 'Ignores ground traps, puddles, spikes and shockwaves.'],
            split: ['Split', 'copy', `Creates ${a.count} smaller enemies when defeated. Children grant no rewards.`],
            shuffle: ['Shuffle', 'scramble', `Swaps two dice on occupied unlocked slots for ${a.duration}s. Original positions always return.`],
            decoy: ['Decoy', 'copy', 'Creates an illusion that absorbs 3 attacks and disappears after 6s. No chip rewards.'],
            restoration: ['Healing Pulse', 'regenerating', `Restores ${percent(a.healFraction)} HP to allies within ${a.radius} range every ${a.cooldown}s.`],
            protect: ['Protection', 'shielded', `Grants allies shields worth ${percent(a.fraction)} of HP for ${a.duration}s.`],
            hasteAura: ['Haste Aura', 'fast', `Nearby allies move ${percent(a.speed - 1)} faster. Multiple auras do not stack.`],
            formation: ['Fortify', 'armored', `Nearby allies take ${percent(a.reduction)} less damage.`],
            summon: ['Reanimate', 'summoner', `Summons ${a.count} weaker undead minions; maximum ${a.maxActive} active. Minions grant no rewards.`],
            dealCards: ['Deal Cards', 'summoner', 'Summons random card soldiers: Swarm, Armored, Fast or Shielded.'],
            phase: ['Phase Shift', 'ethereal', `Resists ${percent(a.reduction)} ${a.projectileOnly ? 'projectile' : 'incoming'} damage for ${a.duration}s every ${a.cooldown}s.`],
            blink: ['Blink', 'teleport', `Telegraphs, then jumps ${a.distance} units forward on the path.`],
            adaptive: ['Adapt', 'corrode', `Gains resistance to the damage type recently used most. Capped at ${percent(a.cap)}${a.duration ? `; fades after ${a.duration}s` : ''}.`],
            secondWind: ['Second Wind', 'regenerating', `Below ${percent(a.threshold)} HP: moves ${percent(a.speed - 1)} faster and regenerates ${percent(a.regeneration)} HP per second.`],
            carnival: ['Chaos Carnival', 'scramble', 'Scrambles several dice and summons illusions. Casts faster below half HP.'],
            royalHand: ['Royal Hand', 'summoner', 'Summons four different card soldiers. Takes 30% less damage while any soldier lives.'],
            fateWheel: ['Wheel of Fate', 'dice', 'Telegraphs four cycling phases: Shield, Haste, Regeneration and Disruption.'],
            dragonRoll: ["Dragon’s Roll", 'dice', 'A giant die chooses haste, shielding, minions, weakening, healing or misroll.'],
            houseRules: ['House Rules', 'boss', 'Changes at 65% and 30% HP: Weaken, then Silence, then protection for supporting enemies.'],
            dodge: ['Evade', 'fast', 'Periodically dodges an incoming projectile. Area damage still hits.'],
            weakeningAura: ['Weakening Aura', 'weaken', 'Slows the attacks of dice within its aura.'],
            charge: ['Charge', 'fast', 'Damage taken builds toward a temporary movement burst.'],
            timeDistortion: ['Time Distortion', 'slow', 'Speeds allies and slows the attacks of nearby dice.'],
            thresholdSpawn: ['Reinforcements', 'summoner', 'Calls weaker minions at health thresholds.'],
            boulder: ['Boulder Throw', 'slow', 'Telegraphs a temporary attack slow on a nearby die.'],
            petrify: ['Petrifying Gaze', 'freeze', 'Telegraphs a brief stun. Recent victims gain control immunity.'],
            serpentCurse: ['Serpent Curse', 'weaken', 'Temporarily reduces nearby dice damage.'],
            fury: ['Fury Phases', 'boss', 'Changes speed, defense and regeneration as HP falls.']
        }[a.id];
        if (a.id === 'disrupt') {
            const d = DICE_DEBUFFS[a.debuff];
            return { ...common, id: a.debuff, icon: a.debuff, name: a.strongest ? `Lockdown · ${d.name}` : d.name,
                color: `#${d.color.toString(16).padStart(6, '0')}`, description: `${d.description} ${a.targets > 1 ? `Affects up to ${a.targets} dice.` : a.strongest ? 'Targets the highest-damage die in range.' : 'Targets a nearby die.'} Telegraphs before casting.` };
        }
        return { ...common, name: known?.[0] ?? a.id, icon: known?.[1] ?? 'magical', description: known?.[2] ?? enemy.description ?? 'A special combat ability.' };
    });
    if (!abilities.length) abilities.push({ id: 'basic', name: 'Basic movement', icon: 'normal', description: 'Follows the path. No special ability.' });
    return { lore: ENEMY_LORE[enemy.id] ?? 'An old wanderer of the enchanted board, carrying a story from its forgotten first battles.', abilities, traits: [...enemy.traits] };
}
export function matchesGuideTraits(traits, selected, all = false) {
    return !selected.length || (all ? selected.every(id => traits.includes(id)) : selected.some(id => traits.includes(id)));
}
export const primaryEnemyTrait = enemy => enemy.boss ? 'boss' : enemy.traits[0] ?? 'normal';
