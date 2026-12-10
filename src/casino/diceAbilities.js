import { CORE_SPECIALIZATIONS } from './coreSkills.js';
import { DICE_EFFECTS as E, DICE_SKILLS, DICE_SPECIALTIES } from './diceDefinitions.js';
import { addStatus, strongestStatus } from '../game/combat/statuses.js';
import { BLACK_CHIP_RULES, diceSkillCost, diceSkillLevel } from './blackChips.js';
import { abilitiesSuppressed, auraSuppressed, buffMultiplier } from '../game/combat/diceDebuffs.js';
import { supportTargets } from './supportTargets.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tier = hero => hero?.diceSkills?.tier ?? 0;
const validTier = value => Number.isInteger(value) ? Math.max(0, Math.min(5, value)) : 0;

export function installDiceAbilities(scene) {
    const sim = scene.sim, prepared = new WeakSet();
    const saved = new Map((scene.restoredProgress?.towers ?? []).map(h => [h.id, h.diceSkills]));
    const savedPaid = new Map((scene.restoredProgress?.towers ?? []).map(h => [h.id, h.diceBlackPaid]));
    const savedGoldPaid = new Map((scene.restoredProgress?.towers ?? []).map(h => [h.id, h.diceGoldPaid]));
    function prepare(hero) {
        if (!hero || prepared.has(hero)) return hero;
        prepared.add(hero);
        const specialty = DICE_SPECIALTIES[hero.definition.id];
        if (specialty) hero.combatModifiers = [...(hero.combatModifiers ?? []),
            { id: `die:${hero.definition.id}`, ...specialty }];
        if (DICE_SKILLS[hero.definition.id]) {
            const skills = hero.storedProgress?.diceSkills ?? saved.get(hero.id);
            const blackPaid = hero.storedProgress?.diceBlackPaid ?? savedPaid.get(hero.id);
            const goldPaid = hero.storedProgress?.diceGoldPaid ?? savedGoldPaid.get(hero.id);
            hero.diceSkills = { tier: Math.min(DICE_SKILLS[hero.definition.id].length, validTier(skills?.tier)),
                specialization: CORE_SPECIALIZATIONS[hero.definition.id]?.includes(skills?.specialization) ? skills.specialization
                    : validTier(skills?.tier) >= 3 ? CORE_SPECIALIZATIONS[hero.definition.id]?.[0] ?? null : null };
            hero.diceBlackPaid = Array.isArray(blackPaid)
                ? [...new Set(blackPaid)].filter(i => Number.isInteger(i) && i >= 0 && i < hero.diceSkills.tier) : [];
            hero.diceGoldPaid = Array.isArray(goldPaid)
                ? [...new Set(goldPaid)].filter(i => Number.isInteger(i) && i >= 0 && i < hero.diceSkills.tier)
                : Array.from({ length: hero.diceSkills.tier }, (_, i) => i);
        }
        const stats = hero.stats.bind(hero), update = hero.update.bind(hero);
        hero.stats = level => {
            const s = stats(level), id = hero.definition.id, t = tier(hero);
            s.damage *= buffMultiplier(hero, strongestStatus(hero, 'dicePower', 1, 'max'));
            s.attacksPerSecond *= buffMultiplier(hero, strongestStatus(hero, 'diceHaste', 1, 'max'));
            s.range += strongestStatus(hero, 'diceRange', 0, 'max') * strongestStatus(hero, 'buffEffectiveness');
            if (id === 'luck') { if (t >= 2) s.burstEvery = 4; if (t >= 3) s.burstMultiplier = E.luck.finalCritical; }
            if (id === 'blast' && t >= 1) s.splashRadius += E.blast.extraRadius;
            return s;
        };
        if (hero.definition.id === 'roulette') hero.update = (dt, enemies, fire) => update(dt, enemies, (source, target, attack, burst) => {
            const before = sim.projectiles.length;
            fire(source, target, attack, burst);
            const projectile = sim.projectiles.length > before ? sim.projectiles.at(-1) : null;
            if (!projectile) return;
            projectile.rouletteFace = (hero.attacks - 1) % 4;
            if (projectile.rouletteFace === 0 && !abilitiesSuppressed(hero)) projectile.stats = { ...projectile.stats,
                damage: projectile.stats.damage * (tier(hero) >= 1 ? E.roulette.improvedCritical : E.roulette.critical) };
        });
        return hero;
    }
    sim.towers.forEach(prepare);
    for (const method of ['place', 'deployHero']) if (sim[method]) {
        const previous = sim[method].bind(sim); sim[method] = (...args) => prepare(previous(...args));
    }
    function clearSource(id) {
        sim.clearRosterEffects?.(id);
        for (const entity of [...sim.enemies, ...sim.towers]) {
            entity.dicePoisons?.delete(id);
            entity.diceMagnetCooldowns?.delete(id);
            for (const [key, status] of entity.statuses ?? []) if (status.diceSource === id) entity.statuses.delete(key);
        }
    }
    const damage = sim.damage.bind(sim);
    sim.damage = (enemy, amount, context = {}) => {
        context = { ...sim.damageContext, ...context };
        const hero = sim.towers.find(h => h.id === context.sourceHeroId), id = hero?.definition.id;
        context.abilityMultiplier = (context.abilityMultiplier ?? 1) *
            (1 + strongestStatus(enemy, 'shatterVulnerability', 0, 'max'));
        if (id === 'blast' && tier(hero) >= 2) context.armorPiercing = Math.max(context.armorPiercing ?? 0, E.blast.armorPiercing);
        if (id === 'storm' && tier(hero) >= 2) context.modifiers = [...(context.modifiers ?? []), { id: 'storm-shields', shieldDamageBonus: E.storm.shieldBonus }];
        if (id === 'shatter') {
            context.modifiers = [...(context.modifiers ?? []), { id: 'shatter-shields', shieldDamageBonus: tier(hero) >= 1 ? E.shatter.improvedShieldBonus : E.shatter.shieldBonus }];
            if (tier(hero) >= 1) context.armorPiercing = Math.max(context.armorPiercing ?? 0, E.shatter.armorPiercing);
        }
        const firstEvent = sim.events.length, result = damage(enemy, amount, context);
        if (id === 'luck') for (const event of sim.events.slice(firstEvent)) {
            // Only an economy-credited kill earns a bonus. Summons, splits and
            // replayed failed-wave slots have zero reward and cannot mint chips.
            if (event.type !== 'kill' || !event.reward) continue;
            const bonus = Math.floor(event.reward * (tier(hero) >= 3 ? E.luck.finalBonus : tier(hero) >= 1 ? E.luck.improvedBonus : E.luck.rewardBonus));
            sim.economy.gold += bonus; event.reward += bonus;
        }
        return result;
    };
    function hit(hero, enemy, amount, kind, damageType = 'magical') {
        return sim.damage(enemy, amount, { sourceHeroId: hero.id, kind, damageType });
    }
    function chill(hero, enemy, burst, strength = 1) {
        if (!enemy.alive) return;
        const c = E.ice, t = tier(hero), boss = enemy.traits?.includes('boss');
        if (hero.definition.id === 'ice' && enemy.traits?.some(trait => DICE_SPECIALTIES.ice.traits.includes(trait)))
            strength *= 1.25;
        let multiplier = 1 - (1 - (t >= 2 ? c.improvedSlow : c.slow)) * strength;
        if (burst) multiplier = boss ? c.bossMinimumSpeed : strength >= 1 ? 0 : multiplier;
        if (boss) multiplier = Math.max(c.bossMinimumSpeed, multiplier);
        addStatus(enemy, `dice:${hero.id}:${burst ? 'freeze' : 'chill'}`, {
            diceSource: hero.id, name: burst ? 'Frozen' : 'Chilled', moveSpeedMultiplier: multiplier,
            remaining: burst ? c.freeze : t >= 1 ? c.improvedDuration : c.duration });
    }
    function poison(hero, enemy, strength = 1) {
        if (!enemy.alive) return;
        const c = E.venom, t = tier(hero), cap = t >= 3 ? c.finalStacks : c.stacks + (t >= 1 ? 1 : 0);
        enemy.dicePoisons ??= new Map();
        const previous = enemy.dicePoisons.get(hero.id);
        enemy.dicePoisons.set(hero.id, { remaining: (t >= 3 ? c.finalDuration : c.duration)
                * (enemy.traits?.some(trait => DICE_SPECIALTIES.venom.traits.includes(trait)) ? 1.35 : 1),
            elapsed: previous?.elapsed ?? 0, stacks: Math.min(cap, (previous?.stacks ?? 0) + 1), strength });
    }
    function elemental(hero, target, element, burst, strength = 1, copied = false) {
        const t = copied ? 0 : tier(hero), base = hero.stats().damage * strength;
        if (element === 'ice') {
            chill(hero, target, burst, strength);
            if (burst && t >= 3) for (const e of sim.enemies) if (e !== target && e.alive && distance(e, target) <= E.ice.blizzardRadius) chill(hero, e, true, strength);
            if (burst) sim.emit('dicePulse', { x: target.x, y: target.y, radius: t >= 3 ? E.ice.blizzardRadius : 22, color: 0x5ae5ff });
        } else if (element === 'storm') {
            let last = target;
            const visited = new Set([target.id]), points = [{ x: target.x, y: target.y }];
            for (let i = 0; i < E.storm.jumps + (t >= 1 ? 1 : 0) + (t >= 3 ? 1 : 0); i++) {
                const next = sim.enemies.filter(e => e.alive && !visited.has(e.id) && distance(e, last) <= (t >= 3 ? E.storm.finalRadius : E.storm.radius))
                    .sort((a, b) => Number(b.traits?.some(trait => DICE_SPECIALTIES.storm.traits.includes(trait)))
                        - Number(a.traits?.some(trait => DICE_SPECIALTIES.storm.traits.includes(trait)))
                        || distance(a, last) - distance(b, last) || a.id - b.id)[0];
                if (!next) break;
                visited.add(next.id); points.push({ x: next.x, y: next.y });
                hit(hero, next, base * E.storm.falloff ** (i + 1), 'chain'); last = next;
            }
            if (points.length > 1) sim.emit('diceChain', { points, color: 0x73a0ff });
        } else if (element === 'venom') {
            poison(hero, target, strength);
            if (t >= 2) for (const e of sim.enemies) if (e !== target && e.alive && distance(e, target) <= E.venom.spreadRadius) poison(hero, e, strength);
        } else if (element === 'blast' && (copied || t >= 3 && hero.attacks % E.blast.shockEvery === 0)) {
            const radius = copied ? 65 : E.blast.shockRadius;
            for (const e of [...sim.enemies]) if (e.alive && distance(e, target) <= radius) hit(hero, e, base * (copied ? .65 : E.blast.shockDamage), 'aftershock', 'physical');
            sim.emit('dicePulse', { x: target.x, y: target.y, radius, color: 0xff7886 });
        } else if (element === 'hyperion') {
            // A Prism echo is a secondary fire packet, never a recursive shot
            // or a duplicate of Fire Die's purchased evolution effects.
            if (target.alive) hit(hero, target, base, 'echo', 'fire');
            sim.emit('dicePulse', { x: target.x, y: target.y, radius: 24, color: 0xff9755 });
        }
    }
    function magnetize(hero, target) {
        if (!target.alive) return;
        const c = E.magnet, now = sim.enemyTime;
        target.diceMagnetCooldowns ??= new Map();
        if ((target.diceMagnetCooldowns.get(hero.id) ?? -1) > now) return;
        target.diceMagnetCooldowns.set(hero.id, now + c.cooldown);
        const pull = (tier(hero) >= 3 ? c.improvedPull : c.pull)
            * (target.traits?.some(trait => DICE_SPECIALTIES.magnet.traits.includes(trait)) ? 1.25 : 1)
            * (target.traits?.includes('boss') ? c.bossFactor : 1);
        target.progress = Math.max(0, target.progress - pull);
        Object.assign(target, sim.path.at(target.progress));
        if (tier(hero) >= 1) addStatus(target, `dice:${hero.id}:magnet`, {
            diceSource: hero.id, name: 'Magnetized', moveSpeedMultiplier: c.slow, remaining: c.slowDuration });
        sim.emit('dicePulse', { x: target.x, y: target.y, radius: 23, color: 0x57ddd5 });
    }
    function fracture(hero, target) {
        if (!target.alive) return;
        addStatus(target, `dice:${hero.id}:fracture`, { diceSource: hero.id, name: 'Fractured',
            shatterVulnerability: tier(hero) >= 2 ? E.shatter.improvedMark : E.shatter.mark,
            remaining: E.shatter.markDuration });
    }
    function echo(hero, target, jumps = 1, ratio = E.echo.ratio) {
        const visited = new Set([target.id]), points = [{ x: target.x, y: target.y }];
        let last = target;
        for (let i = 0; i < jumps; i++) {
            const next = sim.enemies.filter(e => e.alive && !visited.has(e.id) && distance(e, last) <= (tier(hero) >= 2 ? E.echo.improvedRadius : E.echo.radius))
                .sort((a, b) => Number(b.traits?.some(trait => DICE_SPECIALTIES.echo.traits.includes(trait)))
                    - Number(a.traits?.some(trait => DICE_SPECIALTIES.echo.traits.includes(trait)))
                    || distance(a, last) - distance(b, last) || a.id - b.id)[0];
            if (!next) break;
            visited.add(next.id); points.push({ x: next.x, y: next.y });
            hit(hero, next, hero.stats().damage * ratio ** (i + 1), 'echo'); last = next;
        }
        if (points.length > 1) sim.emit('diceChain', { points, color: 0xba90ff });
    }
    function roulette(hero, target, face) {
        const c = E.roulette, t = tier(hero);
        sim.emit('dicePulse', { x: target.x, y: target.y, radius: 22,
            color: [0xffdf7d, 0x7ff0d2, 0xff6d91, 0xba90ff][face] });
        if (face === 1 && target.alive) addStatus(target, `dice:${hero.id}:roulette`, {
            diceSource: hero.id, name: 'Roulette slow', moveSpeedMultiplier: c.slow,
            remaining: c.slowDuration * (t >= 2 ? 1.5 : 1) });
        if (face === 2) {
            const radius = c.areaRadius * (t >= 2 ? 1.4 : 1);
            for (const e of [...sim.enemies]) if (e !== target && e.alive && distance(e, target) <= radius)
                hit(hero, e, hero.stats().damage * c.areaRatio, 'roulette-area');
            sim.emit('dicePulse', { x: target.x, y: target.y, radius, color: 0xff6d91 });
        }
        if (face === 3) echo(hero, target, t >= 3 ? 2 : 1, c.chainRatio);
    }
    const impact = sim.impact.bind(sim);
    sim.impact = p => {
        const result = impact(p), hero = sim.towers.find(h => h.id === p.sourceHeroId);
        if (!hero || abilitiesSuppressed(hero) || !DICE_SKILLS[hero.definition.id] || !result?.hit || result.evaded) return result;
        const id = hero.definition.id;
        if (id === 'prism') {
            const c = E.prism, t = tier(hero);
            const allies = sim.towers.filter(h => h !== hero && ['hyperion', 'ice', 'storm', 'venom', 'blast'].includes(h.definition.id)
                && distance(h, hero) <= (t >= 2 ? c.improvedRange : c.range))
                .sort((a, b) => distance(a, hero) - distance(b, hero) || a.id - b.id);
            for (const ally of allies.slice(0, t >= 3 && p.burst ? 2 : 1)) elemental(hero, p.target, ally.definition.id, p.burst, t >= 1 ? c.improvedStrength : c.strength, true);
        } else if (id === 'magnet') {
            const targetX = p.target.x, targetY = p.target.y;
            const nearby = tier(hero) >= 2 ? sim.enemies.filter(e => e !== p.target && e.alive
                && Math.hypot(e.x - targetX, e.y - targetY) <= E.magnet.groupRadius * (tier(hero) >= 3 ? 1.4 : 1)) : [];
            magnetize(hero, p.target); for (const e of nearby) magnetize(hero, e);
        } else if (id === 'shatter') {
            fracture(hero, p.target);
            if (tier(hero) >= 3) for (const e of sim.enemies) if (e !== p.target && e.alive && distance(e, p.target) <= E.shatter.groupRadius) fracture(hero, e);
        } else if (id === 'echo') echo(hero, p.target, tier(hero) >= 3 && p.burst ? E.echo.finalJumps : 1,
            tier(hero) >= 1 ? E.echo.improvedRatio : E.echo.ratio);
        else if (id === 'roulette') roulette(hero, p.target, p.rouletteFace ?? 0);
        else elemental(hero, p.target, id, p.burst);
        return result;
    };
    function auras() {
        // Refresh the chosen target's buff; matching values never multiply.
        for (const h of sim.towers) for (const [key, s] of h.statuses ?? []) if (s.diceAura) h.statuses.delete(key);
        for (const hero of sim.towers) if (hero.definition.id === 'support' && !auraSuppressed(hero)) {
            const c = E.support, t = tier(hero);
            for (const ally of supportTargets(sim, hero)) addStatus(ally, `dice:${hero.id}:heart`, {
                diceAura: true, diceSource: hero.id, name: 'Heart aura', remaining: .2,
                diceHaste: t >= 3 ? c.finalHaste : c.haste, dicePower: t >= 1 ? c.power : 1, diceRange: t >= 2 ? c.extraRange : 0 });
        }
    }
    const step = sim.step.bind(sim);
    sim.step = dt => {
        sim.towers.forEach(prepare);
        const live = new Set(sim.towers.map(h => h.id));
        for (const entity of [...sim.enemies, ...sim.towers]) {
            for (const [key, s] of entity.statuses ?? []) if (s.diceSource != null && !live.has(s.diceSource)) entity.statuses.delete(key);
            for (const id of entity.dicePoisons?.keys() ?? []) if (!live.has(id)) entity.dicePoisons.delete(id);
            for (const id of entity.diceMagnetCooldowns?.keys() ?? []) if (!live.has(id)) entity.diceMagnetCooldowns.delete(id);
        }
        if (sim.phase === 'combat') {
            auras();
            for (const enemy of [...sim.enemies]) for (const [id, p] of enemy.dicePoisons ?? []) {
                if (!enemy.alive) { enemy.dicePoisons.clear(); break; }
                const active = Math.min(dt, p.remaining); p.elapsed += active; p.remaining -= dt;
                if (p.elapsed >= E.venom.tick || p.remaining <= 0) {
                    const hero = sim.towers.find(h => h.id === id);
                    if (hero) hit(hero, enemy, hero.stats().damage * E.venom.dpsRatio * p.stacks * p.strength * p.elapsed, 'poison');
                    p.elapsed = 0;
                }
                if (p.remaining <= 0) enemy.dicePoisons.delete(id);
            }
        }
        return step(dt);
    };
    for (const method of ['resetBattle', 'startWave', 'finishWave']) {
        const previous = sim[method].bind(sim);
        sim[method] = (...args) => { for (const h of sim.towers) clearSource(h.id); return previous(...args); };
    }
    const snapshot = sim.snapshot.bind(sim);
    sim.snapshot = () => {
        const save = snapshot();
        for (const raw of save.towers) {
            const hero = sim.towers.find(h => h.id === raw.id);
            if (hero?.diceSkills) { raw.diceSkills = { ...hero.diceSkills }; raw.diceBlackPaid = [...hero.diceBlackPaid];
                raw.diceGoldPaid = [...hero.diceGoldPaid]; }
        }
        return save;
    };
    return scene.diceAbilities = {
        buy(hero, specialization) {
            const nodes = DICE_SKILLS[hero?.definition.id], t = tier(hero);
            if (!sim.towers.includes(hero) || !nodes?.[t]) return false;
            if (nodes[t].choices && !nodes[t].choices.includes(specialization)) return false;
            if (sim.economy.blackChips != null && (hero?.level < diceSkillLevel(hero, t)
                || sim.economy.blackChips < diceSkillCost(hero, t))) return false;
            if (sim.economy.blackChips != null) {
                if (!sim.economy.spendBlackChips(diceSkillCost(hero, t))) return false;
                hero.diceBlackPaid.push(t);
            } else { if (!sim.economy.spend(nodes[t].cost)) return false; hero.diceGoldPaid.push(t); }
            if (nodes[t].choices) hero.diceSkills.specialization = specialization;
            hero.diceSkills.tier++; clearSource(hero.id);
            sim.emit('upgrade', { x: hero.x, y: hero.y, sourceHeroId: hero.id, kind: 'skill', stage: hero.diceSkills.tier,
                specialization: hero.diceSkills.specialization }); scene.persist?.(); scene.ui?.render(); return true;
        },
        respec(hero) {
            if (!sim.towers.includes(hero) || !hero.diceSkills || !tier(hero) || !['ready', 'intermission'].includes(sim.phase)) return false;
            sim.economy.gold += hero.diceGoldPaid.reduce((sum, i) => sum + DICE_SKILLS[hero.definition.id][i].cost, 0);
            if (sim.economy.blackChips != null) sim.economy.blackChips += hero.diceBlackPaid
                .reduce((sum, i) => sum + diceSkillCost(hero, i), 0);
            hero.diceBlackPaid = [];
            hero.diceGoldPaid = [];
            hero.diceSkills.tier = 0; hero.diceSkills.specialization = null; clearSource(hero.id);
            sim.emit('upgrade', { x: hero.x, y: hero.y, sourceHeroId: hero.id, kind: 'respec' });
            scene.persist?.(); scene.ui?.render(); return true;
        }
    };
}
