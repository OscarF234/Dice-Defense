import { CORE_SKILLS } from './coreSkills.js';
import { addStatus } from '../game/combat/statuses.js';
import { launchSecondary } from './attackDelivery.js';
import { supportTargets } from './supportTargets.js';

// Reuses the roster's damage, displacement, status and zone operations. No
// effect calls impact(), so a skill cannot recursively trigger other skills.
export function createCoreSkillEffects(sim, tools) {
    return (hero, target) => {
        const nodes = CORE_SKILLS[hero.definition.id];
        if (!nodes) return false;
        const t = hero.diceSkills?.tier ?? 0, runtime = hero.roster;
        runtime.coreHits = (runtime.coreHits ?? 0) + 1;
        for (const [index, node] of nodes.slice(0, t).entries()) {
            if (runtime.coreHits % node.cadence) continue;
            let effect = node;
            if (node.op === 'specialize') {
                const branch = hero.diceSkills.specialization ?? node.choices[0];
                const variants = {
                    precision: { op: 'projectiles', count: 1, same: true, ratio: .6 },
                    penetration: { op: 'pierce', count: 3, range: 120, ratio: .45 },
                    shatter: { op: 'delayed', radius: 70, ratio: .75, delay: .15 },
                    'deep-freeze': { op: 'slow', radius: 65, movement: 0, duration: .55 },
                    network: { op: 'chain', count: 4, ratio: .4, range: 105 },
                    overload: { op: 'delayed', radius: 70, ratio: .85, delay: .4 }
                };
                effect = { ...node, ...variants[branch] };
            }
            const e = effect, radius = e.radius ?? 0, duration = e.duration ?? 2;
            const targets = radius === 0 ? (target.alive ? [target] : []) : tools.near(target, radius);
            switch (e.op) {
            case 'projectiles': {
                const others = e.same ? (target.alive ? [target] : []) : tools.near(target, e.range ?? 100).filter(a => a !== target)
                    .sort((a, b) => hero.definition.id.includes('executioner') ? a.hp / a.maxHP - b.hp / b.maxHP : a.id - b.id);
                for (const enemy of others.slice(0, e.count)) launchSecondary(sim, hero, target, enemy, e.ratio, 'skill');
                break;
            }
            case 'chain': tools.chain(hero, target, e.count, e.range ?? 95, e.ratio); break;
            case 'pierce':
                for (const enemy of sim.enemies.filter(a => a.alive && a !== target && Math.abs(a.progress - target.progress) <= (e.range ?? 90))
                    .sort((a, b) => Math.abs(a.progress - target.progress) - Math.abs(b.progress - target.progress)).slice(0, e.count)) {
                    tools.hit(hero, enemy, e.ratio, 'pierce');
                    sim.emit('diceChain', { points: [{ x: target.x, y: target.y }, { x: enemy.x, y: enemy.y }], color: 0xffe7aa });
                } break;
            case 'delayed': tools.delayed(hero, target, e.delay ?? .45, radius, e.ratio, 'signature'); break;
            case 'zone': tools.zone(hero, target, radius, duration, e.ratio, e.movement ?? 1); break;
            case 'slow': for (const enemy of targets) tools.slow(hero, enemy, e.movement, duration); break;
            case 'pull': for (const enemy of targets) tools.pull(enemy, e.distance, true); break;
            case 'burn': for (const enemy of targets) tools.burn(hero, enemy, e.ratio, duration, `Skill burn ${index}`); break;
            case 'poison': for (const enemy of targets) tools.poison(hero, enemy, e.ratio, duration, `Skill poison ${index}`); break;
            case 'mark': for (const enemy of targets) tools.mark(hero, enemy, e.strength, duration, `Skill mark ${index}`); break;
            case 'silence': for (const enemy of targets) tools.status(hero, enemy, 'Skill silence', { silenced: true }, duration); break;
            case 'shield': for (const enemy of targets) {
                // Shield damage uses the combat pipeline, including shield scaling.
                if (enemy.shield > 0) tools.hit(hero, enemy, Math.min(e.ratio, enemy.shield / hero.stats().damage), 'shield-break');
            } break;
            case 'bounty': for (const enemy of targets) tools.status(hero, enemy, 'Skill contract', { rosterBounty: e.strength }, duration); break;
            case 'buff': for (const ally of supportTargets(sim, hero)) {
                // Add this milestone to the strongest innate aura. Exclude all
                // skill statuses from the baseline so refreshing cannot stack.
                const innate = [...(ally.statuses ?? [])].filter(([key,s]) => !key.startsWith('skill:') && s.remaining > 0).map(([,s]) => s);
                const base = (field, fallback) => Math.max(fallback, ...innate.map(s => s[field] ?? fallback));
                addStatus(ally, `skill:${hero.id}:${index}`, {
                    name: node.name, dicePower: e.power ? base('dicePower', 1) + e.power - 1 : 1,
                    diceHaste: e.haste ? base('diceHaste', 1) + e.haste - 1 : 1,
                    diceRange: e.range ? base('diceRange', 0) + e.range : 0,
                    debuffProtected: !!e.protection, diceSource: hero.id, sourceId: hero.id, remaining: duration });
            } break;
            case 'cleanse': for (const ally of supportTargets(sim, hero)) {
                const debuff = [...(ally.statuses ?? [])].find(([,s]) => s.debuff || s.stunned || s.silenced || s.attackSpeedMultiplier < 1);
                if (debuff) {
                    ally.statuses.delete(debuff[0]);
                    sim.emit('diceCleansed', { x: ally.x, y: ally.y, sourceHeroId: hero.id, targetHeroId: ally.id });
                }
            } break;
            }
            // Small ring communicates a proc without an opaque screen-filling burst.
            if (index === t - 1) sim.emit('dicePulse', { x: target.x, y: target.y, radius: Math.max(18, Math.min(72, radius)), color: 0xffdf9a });
        }
        return true;
    };
}
