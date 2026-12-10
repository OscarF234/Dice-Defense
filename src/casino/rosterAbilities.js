import { createCoreSkillEffects } from './coreSkillEffects.js';
import { secondaryHit } from './attackDelivery.js';
import { ROSTER_100 } from './roster100.js';
import { addStatus, strongestStatus } from '../game/combat/statuses.js';
import { abilitiesSuppressed, auraSuppressed, consumeMisroll } from '../game/combat/diceDebuffs.js';
import { DICE_LEVEL_BALANCE as LEVEL, ROSTER_ABILITY_BALANCE as BALANCE } from './rosterBalance.js';
import { supportTargets, supportSources } from './supportTargets.js';

const byId = new Map(ROSTER_100.map(die => [die.id, die]));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tier = hero => hero.diceSkills?.tier ?? 0;
const matching = (die, enemy) => die.traits.some(trait => enemy.traits?.includes(trait));
const cap = (value, low, high) => Math.max(low, Math.min(high, value));
const sourceKey = hero => `roster:${hero.id}`;

export function installRosterAbilities(scene) {
    const sim = scene.sim, prepared = new WeakSet();
    const pending = [], zones = [];
    sim.rosterZones = zones;
    sim.clearRosterEffects = id => {
        for (const list of [pending, zones]) for (let i = list.length - 1; i >= 0; i--) if (list[i].owner === id) list.splice(i, 1);
        const hero = sim.towers.find(h => h.id === id); if (hero?.roster) hero.roster.coreHits = 0;
        sim.projectiles = sim.projectiles.filter(p => p.sourceHeroId !== id || !p.secondaryAttack);
        if (sim.attackFields) sim.attackFields = sim.attackFields.filter(f => f.owner !== id);
    };
    let earnedBase = 0, earnedBonus = 0, collected = new Set();
    sim.rollDie = () => 1 + Math.floor(Math.random() * 6);
    const dieOf = hero => byId.get(hero?.definition.id);
    const heroOf = id => sim.towers.find(hero => hero.id === id);
    const aliveNear = (point, radius, omit = null) => sim.enemies.filter(enemy => enemy.alive && enemy !== omit && distance(enemy, point) <= radius);
    const nearbyAllies = (hero, radius = 125) => sim.towers.filter(ally => ally !== hero && distance(ally, hero) <= radius);
    const emit = (point, radius, color) => sim.emit('dicePulse', { x: point.x, y: point.y, radius, color });
    const status = (hero, enemy, name, data, duration = 2) => {
        if (!enemy?.alive) return;
        const catalyst = supportSources(sim, hero).some(ally => dieOf(ally)?.name === 'Catalyst' && !auraSuppressed(ally));
        addStatus(enemy, `${sourceKey(hero)}:${name}`, { name,
            remaining: duration * (catalyst ? 1.25 : 1), sourceId: hero.id,
            diceSource: hero.id, ...data,
            ...(data.rosterDot && catalyst ? { rosterDot: data.rosterDot * 1.2 } : {}) });
    };
    const slow = (hero, enemy, strength = .7, duration = 2, label = 'Slowed') => {
        if (enemy.traits?.includes('boss')) strength = Math.max(.65, strength);
        status(hero, enemy, label, { moveSpeedMultiplier: strength }, duration);
    };
    const burn = (hero, enemy, ratio = .16, duration = 3, label = 'Burning') =>
        status(hero, enemy, label, { burning: true, rosterDot: ratio * hero.stats().damage,
            dotKind: 'burn', dotType: 'fire' }, duration);
    const poison = (hero, enemy, ratio = .13, duration = 3, label = 'Poisoned') =>
        status(hero, enemy, label, { rosterDot: ratio * hero.stats().damage,
            dotKind: 'poison', dotType: 'magical' }, duration);
    const mark = (hero, enemy, amount = .15, duration = 3, label = 'Marked') =>
        status(hero, enemy, label, { rosterVulnerability: amount }, duration);
    const cleanseAlly = (source, ally) => {
        let removed = false;
        for (const [key, effect] of ally.statuses ?? []) if (effect.debuff || effect.stunned || effect.silenced || effect.attackSpeedMultiplier < 1) {
            ally.statuses.delete(key); removed = true;
        }
        if (removed) sim.emit('diceCleansed', { x: ally.x, y: ally.y, sourceHeroId: source.id, targetHeroId: ally.id });
    };
    const pull = (enemy, amount, extendSameImpact = false) => {
        if (!enemy.alive) return;
        let prior = 0;
        if (strongestStatus(enemy, 'rosterDisplacementCooldown', 0, 'max') > 0) {
            if (!extendSameImpact || enemy.rosterDisplacement?.impact !== sim.rosterImpactSequence) return;
            prior = enemy.rosterDisplacement.amount;
            amount = Math.max(0, amount - prior);
            if (!amount) return;
        } else addStatus(enemy, 'roster:displacement-recovery', { name: 'Displacement recovery',
            rosterDisplacementCooldown: 1, remaining: BALANCE.displacementCooldown });
        enemy.rosterDisplacement = { impact: sim.rosterImpactSequence, amount: prior + amount };
        enemy.progress = Math.max(0, enemy.progress - amount * (enemy.traits?.includes('boss') ? .25 : 1));
        Object.assign(enemy, sim.path.at(enemy.progress));
    };
    const hit = (hero, enemy, ratio, kind = 'roster', context = {}) => enemy?.alive
        ? sim.damage(enemy, hero.stats().damage * ratio, { sourceHeroId: hero.id,
            damageType: hero.definition.damageType, kind, groundEffect: ['mine', 'quake', 'spikes', 'zone'].includes(kind), ...context }) : null;
    const stripShield = (enemy, amount) => {
        if (!enemy || (enemy.shield ?? 0) <= 0) return;
        const before = enemy.shield ?? 0;
        enemy.shield = Math.max(0, before - amount);
        if (before > 0 && enemy.shield <= 0) sim.emit('shieldShattered', { x: enemy.x, y: enemy.y, enemyId: enemy.id });
    };
    const area = (hero, point, radius, ratio, kind = 'area', omit = null) => {
        for (const enemy of aliveNear(point, radius, omit)) hit(hero, enemy, ratio, kind);
        sim.emit('specialBlast', { x: point.x, y: point.y, radius, sourceHeroId: hero.id, kind, color: 0xff704d });
        emit(point, radius, 0xf5b56b);
    };
    const shock = (hero, enemy) => {
        const name = dieOf(hero)?.name;
        if (!enemy?.alive || !['Lightning', 'Thunder Dragon', 'Conductor'].includes(name)) return;
        const boss = enemy.traits?.includes('boss');
        // Shock is a short movement interrupt, not a stun. Source-keying and
        // strongestStatus keep multiple lightning dice from multiplying it.
        status(hero, enemy, 'Shocked', { shocked: true,
            moveSpeedMultiplier: boss ? .9 : .68 }, boss ? .38 : .72);
        sim.emit('enemyShocked', { x: enemy.x, y: enemy.y, boss });
    };
    // Pattern deliveries (Surge ticks, Wave, fragments, etc.) preserve the
    // source die's signature contact effect without replaying its full attack
    // ability or recursively starting another weapon proc.
    sim.applyPatternContactEffect = (hero, enemy) => {
        const name = dieOf(hero)?.name;
        if (!enemy?.alive || !name) return;
        if (['Lightning', 'Thunder Dragon', 'Conductor'].includes(name)) shock(hero, enemy);
        if (['Chain', 'Glue', 'Quicksand', 'Time', 'Frostbite', 'Frost Dragon'].includes(name))
            slow(hero, enemy, name === 'Chain' ? .72 : .78, name === 'Chain' ? 1.4 : 1, name === 'Chain' ? 'Tethered' : 'Pattern slow');
        if (['Solar', 'Acid', 'Curse', 'Beacon', 'Hex'].includes(name))
            mark(hero, enemy, name === 'Solar' ? .12 : .14, 1.5, `${name} mark`);
        if (['Silence', 'Jade Dragon'].includes(name))
            status(hero, enemy, 'Pattern silence', { silenced: true }, .8);
        if (name === 'Executioner' && enemy.hp / enemy.maxHP < .3)
            status(hero, enemy, 'Healing blocked', { healingBlocked: true }, 1.2);
    };
    const chain = (hero, target, jumps = 2, range = 95, ratio = .55) => {
        const visited = new Set([target.id]), points = [{ x: target.x, y: target.y }];
        shock(hero, target);
        let previous = target;
        for (let i = 0; i < jumps; i++) {
            const next = aliveNear(previous, range).filter(enemy => !visited.has(enemy.id))
                .sort((a, b) => distance(a, previous) - distance(b, previous) || a.id - b.id)[0];
            if (!next) break;
            visited.add(next.id); points.push({ x: next.x, y: next.y });
            hit(hero, next, ratio * .85 ** i, 'chain'); shock(hero, next); previous = next;
        }
        if (points.length > 1) sim.emit('diceChain', { points, color: 0x8dc5ff, electric: true });
    };
    const delayed = (hero, target, delay, radius, ratio, kind = 'blast') => {
        if (pending.length < 48) pending.push({ owner: hero.id, x: target.x, y: target.y, remaining: delay, radius, ratio, kind });
    };
    const zone = (hero, target, radius, duration, damage = 0, movement = 1) => {
        if (zones.length >= 48) zones.shift();
        zones.push({ owner: hero.id, x: target.x, y: target.y, radius, remaining: duration, damage, movement });
    };
    const grant = amount => {
        const bonusCap = sim.progression.mode === 'farm' ? LEVEL.farmBonusCap : LEVEL.pushBonusCap;
        const limit = Math.max(0, Math.floor(earnedBase * bonusCap) - earnedBonus);
        const paid = Math.min(limit, Math.max(0, Math.floor(amount)));
        if (paid) { earnedBonus += paid; sim.economy.gold += paid; sim.emit('chipBonus', { amount: paid }); }
        return paid;
    };
    const coreSkills = createCoreSkillEffects(sim, { near: aliveNear, chain, hit, delayed, zone, slow, pull, burn, poison, mark, status });
    const applySkillEffect = (hero, die, target, roll) => {
        if (coreSkills(hero, target)) return;
        const level = tier(hero);
        if (!level || !target?.alive) return;
        const runtime = hero.roster;
        runtime.skillHits = (runtime.skillHits ?? 0) + 1;
        const cadence = die.category === 2 || die.category === 9 ? 5 : 4;
        const pulse = runtime.skillHits % (die.category === 6 && level >= 3 ? 4 : cadence) === 0;
        const nearby = radius => aliveNear(target, radius, target);
        const root = (enemy, duration) => slow(hero, enemy, 0,
            enemy.traits?.includes('boss') ? Math.min(duration, .5) : duration, 'Skill root');
        const color = [0x74d8ff, 0x86e5b1, 0xff9b54, 0xb99cff, 0xffd56f,
            0x6bd4d0, 0xf5d278, 0xffc45e, 0x91db75, 0xd5a6ff][die.category];

        switch (die.category) {
        case 0: // Combat: set up focused shots, then disable the marked target.
            if (!pulse) return;
            mark(hero, target, .12, 3, 'Combat skill mark');
            if (level >= 2) {
                const second = nearby(85).sort((a, b) => distance(a, target) - distance(b, target))[0];
                if (second) { mark(hero, second, .12, 3, 'Combat skill mark'); slow(hero, target, .72, 1.5, 'Skill stagger'); slow(hero, second, .72, 1.5, 'Skill stagger'); }
            }
            if (level >= 3) root(target, 1);
            emit(target, 48 + level * 8, color);
            break;
        case 1: // Elemental: spread control and the die's existing damage-over-time element.
            if (!pulse) return;
            mark(hero, target, .1, 3, 'Elemental skill mark');
            for (const enemy of nearby(level >= 2 ? 78 : 48)) {
                slow(hero, enemy, .78, 1.4, 'Elemental skill slow');
                if (level >= 3) {
                    const dot = hero.definition.damageType === 'fire' ? burn : poison;
                    dot(hero, enemy, .07, 2.5, 'Elemental aftereffect');
                }
            }
            if (level >= 2) zone(hero, target, 52, 2, 0, .72);
            emit(target, level >= 2 ? 70 : 48, color);
            break;
        case 2: // Dragons: area presence plus a short allied attack-speed rally.
            if (!pulse) return;
            burn(hero, target, .1, 2.5, 'Dragon skill scorch');
            for (const enemy of nearby(58)) slow(hero, enemy, .78, 1.2, 'Dragon skill wake');
            if (level >= 2 && !auraSuppressed(hero)) for (const ally of supportTargets(sim, hero)) addStatus(ally, `${sourceKey(hero)}:dragon-rally`, {
                name: 'Dragon rally', diceSource: hero.id, rosterAura: true, diceHaste: 1.15,
                remaining: level >= 3 ? 3 : 2
            });
            if (level >= 3) for (const enemy of nearby(72)) {
                status(hero, enemy, 'Dragon skill silence', { silenced: true }, 1);
                mark(hero, enemy, .12, 3, 'Dragon skill mark');
            }
            emit(target, level >= 3 ? 78 : 55, color);
            break;
        case 3: // Arcane: displace, interrupt, then expose clustered enemies.
            if (!pulse) return;
            pull(target, 24 + level * 5);
            status(hero, target, 'Arcane skill silence', { silenced: true }, 1);
            if (level >= 2) for (const enemy of nearby(68)) {
                pull(enemy, 18); slow(hero, enemy, .72, 1.5, 'Rift slow');
            }
            if (level >= 3) mark(hero, target, .2, 3, 'Spellbreak mark');
            emit(target, 50 + level * 12, color);
            break;
        case 4: // Casino: make sixes create a control combo instead of only a damage spike.
            if (roll !== 6) return;
            mark(hero, target, .15, 3, 'Lucky skill mark');
            if (level >= 1) {
                const second = nearby(82).sort((a, b) => distance(a, target) - distance(b, target))[0];
                if (second) { slow(hero, second, .68, 1.5, 'Lucky skill slow'); if (level >= 2) pull(second, 16); }
            }
            if (level >= 2) for (const enemy of nearby(65)) pull(enemy, 15);
            if (level >= 3) for (const enemy of nearby(72)) {
                mark(hero, enemy, .15, 3, 'Jackpot mark');
                root(enemy, .8);
            }
            emit(target, 58 + level * 12, color);
            break;
        case 5: // Control: each pulse increasingly gathers and pins a group.
            if (!pulse) return;
            for (const enemy of nearby(level >= 2 ? 86 : 62)) {
                slow(hero, enemy, .58, 2, 'Control pulse');
                if (level >= 2) pull(enemy, 20);
                if (level >= 3) root(enemy, .8);
            }
            emit(target, level >= 2 ? 90 : 65, color);
            break;
        case 6: { // Support: short, timed buffs make skill levels change team behavior.
            if (!pulse) return;
            if (!auraSuppressed(hero)) for (const ally of supportTargets(sim, hero)) addStatus(ally, `${sourceKey(hero)}:skill-rally`, {
                name: 'Skill rally', diceSource: hero.id, rosterAura: true,
                diceHaste: 1.12, ...(level >= 2 ? { dicePower: 1.1 } : {}),
                remaining: level >= 3 ? 3 : 2
            });
            emit(hero, 55 + level * 8, color);
            break;
        }
        case 7: // Economy: bounty marks use the shared per-wave bonus cap.
            if (!pulse) return;
            status(hero, target, 'Skill bounty', { rosterBounty: .2,
                ...(level >= 3 ? { rosterBossBounty: .15 } : {}) }, level >= 2 ? 5 : 3);
            if (level >= 2) {
                const second = nearby(72).sort((a, b) => distance(a, target) - distance(b, target))[0];
                if (second) status(hero, second, 'Skill bounty', { rosterBounty: .2 }, 5);
            }
            emit(target, 42, color);
            break;
        case 8: // Nature: control the victim while poison spreads through the pack.
            if (!pulse) return;
            poison(hero, target, .1, level >= 2 ? 4 : 3, 'Wild growth poison');
            root(target, level >= 3 ? 1 : .55);
            if (level >= 2) for (const enemy of nearby(level >= 3 ? 82 : 60))
                poison(hero, enemy, .07, 3, 'Spreading wild growth');
            emit(target, level >= 3 ? 82 : 58, color);
            break;
        case 9: // Cosmic: link targets, gather them, and briefly lock down the group.
            if (!pulse) return;
            mark(hero, target, .14, 3, 'Cosmic skill mark');
            chain(hero, target, level >= 2 ? 2 : 1, 95, .32);
            for (const enemy of nearby(level >= 2 ? 88 : 64)) {
                if (level >= 2) { pull(enemy, 16); slow(hero, enemy, .75, 1.4, 'Cosmic drag'); }
                if (level >= 3) root(enemy, .8);
            }
            emit(target, level >= 3 ? 92 : 62, color);
            break;
        default: break;
        }
    };

    function prepare(hero) {
        const die = dieOf(hero);
        if (!die || prepared.has(hero)) return hero;
        prepared.add(hero);
        hero.roster = { target: null, focus: 0, lastRoll: 0, high: 0, low: 0, skillHits: 0, frost: new Map(),
            poison: new Map(), acid: new Map(), energy: 0, time: 0, attacks: 0, vault: 0 };
        if (die.name === 'Mortar') { hero.targetMode = 'trait'; hero.targetTrait = 'support'; }
        if (die.name === 'Portal') { hero.targetMode = 'trait'; hero.targetTrait = 'fast'; }
        const stats = hero.stats.bind(hero);
        hero.stats = level => {
            const value = stats(level);
            if (die.name === 'Ancient Dragon' && !abilitiesSuppressed(hero)) value.damage *= 1 + Math.min(.85, hero.roster.time / 35);
            return value;
        };
        const update = hero.update.bind(hero);
        hero.update = (dt, enemies, fire) => {
            const attacksBefore = hero.attacks;
            update(dt, enemies, (source, target, attack, burst) => {
            if (abilitiesSuppressed(hero)) { fire(source, target, { ...attack, burstMultiplier: 1, splashRadius: 0 }, false); return; }
            const runtime = hero.roster;
            let roll = Math.floor(cap(Number(sim.rollDie()) || 1, 1, 6));
            if (die.name === 'Loaded') roll = Math.max(roll, Math.floor(cap(Number(sim.rollDie()) || 1, 1, 6)));
            const oracle = supportSources(sim, hero).some(ally => dieOf(ally)?.name === 'Oracle' && !auraSuppressed(ally));
            if (oracle) roll = Math.min(6, roll + 1);
            roll = consumeMisroll(hero, roll);
            const previousRoll = runtime.lastRoll;
            runtime.lastRoll = roll; runtime.attacks++;
            runtime.high = roll >= 5 ? Math.min(8, runtime.high + 1) : 0;
            runtime.low = roll <= 2 ? Math.min(8, runtime.low + 1) : 0;
            runtime.focus = runtime.target === target.id ? Math.min(8, runtime.focus + 1) : 0;
            runtime.target = target.id;
            for (const crown of sim.towers) if (dieOf(crown)?.name === 'Crown' && !abilitiesSuppressed(crown) && distance(crown, hero) <= 150 && roll === 6)
                crown.roster.energy = Math.min(12, crown.roster.energy + 1);
            for (const battery of sim.towers) if (dieOf(battery)?.name === 'Battery' && !abilitiesSuppressed(battery) && distance(battery, hero) <= 145)
                battery.roster.energy = Math.min(8, battery.roster.energy + .45);
            const before = sim.projectiles.length;
            fire(source, target, attack, burst);
            const projectile = sim.projectiles.length > before ? sim.projectiles.at(-1) : null;
            if (!projectile) return;
            projectile.rosterRoll = roll; projectile.rosterPreviousRoll = previousRoll;
            projectile.rosterShotIndex = runtime.attacks;
            projectile.rosterHigh = runtime.high; projectile.rosterLow = runtime.low;
            projectile.rosterFocus = runtime.focus; projectile.rosterTime = runtime.time;
            projectile.tracksTarget = ['Scatter', 'Bee'].includes(die.name) && target.traits.includes('flying');
            projectile.stats = { ...projectile.stats };
            if (die.name === 'Dart' && target.traits.includes('fast')) projectile.speed *= 1.8;
            if (die.name === 'Cannon' || die.name === 'Jackpot' && roll === 6) {
                projectile.burst = true; projectile.stats.splashRadius = 55 + tier(hero) * 5
                    + (die.name === 'Cannon' && target.traits.includes('swarm') ? 20 : 0);
                projectile.stats.splashRatio = .55; projectile.stats.burstMultiplier = 1;
            }
            if (die.name === 'Coinflip') {
                if (roll <= 3) projectile.stats.damage *= .7;
                else projectile.stats.damage *= 1.65;
            }
            if (die.name === 'Snake Eyes' && roll === 1 && previousRoll === 1) projectile.stats.damage *= 5;
            if (die.name === 'Doubles' && roll === previousRoll) projectile.rosterDouble = true;
            if (die.name === 'Lunar' && runtime.attacks % 2 === 0) projectile.stats.damage *= 1.8;
            if (die.name === 'Moon Dragon' && runtime.attacks % 2 === 0) projectile.stats.damage *= 1.45;
            if (die.name === 'High Roller') projectile.stats.damage *= 1 + runtime.high * .18;
            if (die.name === 'Loaded') projectile.stats.damage *= 1 + (roll - 1) * .13;
            if (die.name === 'Lucky' && roll >= 5) projectile.stats.damage *= roll === 6 ? 2.5 : 1.7;
            if (die.name === 'Thunder Dragon' && roll >= 5) projectile.stats.damage *= BALANCE.thunder.highRollMultiplier;
            if (die.name === 'Ancient Dragon' && runtime.time >= 30 && runtime.attacks % 4 === 0) projectile.rosterDragonfire = true;
            if (die.name === 'Crown' && runtime.energy >= 4) { projectile.stats.damage *= 1 + runtime.energy * .55; runtime.energy = 0; }
            });
            if (hero.attacks > attacksBefore && !abilitiesSuppressed(hero)) {
                if (die.name === 'Coinflip') hero.cooldown *= hero.roster.lastRoll <= 3 ? .7 : 1.3;
                if (die.name === 'Gatling') hero.cooldown /= 1 + hero.roster.focus * .13;
                if (die.name === 'Lunar' || die.name === 'Moon Dragon')
                    if (hero.roster.attacks % 2) hero.cooldown *= .78;
            }
        };
        return hero;
    }

    sim.towers.forEach(prepare);
    for (const method of ['place', 'deployHero']) if (sim[method]) {
        const original = sim[method].bind(sim);
        sim[method] = (...args) => prepare(original(...args));
    }

    const damage = sim.damage.bind(sim);
    sim.damage = (enemy, amount, context = {}) => {
        const full = { ...sim.rosterContext, ...context };
        const source = heroOf(full.sourceHeroId);
        const vulnerability = strongestStatus(enemy, 'rosterVulnerability', 0, 'max');
        if (vulnerability) full.abilityMultiplier = (full.abilityMultiplier ?? 1) * (1 + vulnerability);
        const before = sim.events.length;
        const marks = [...(enemy.statuses?.values() ?? [])].filter(s => s.remaining > 0);
        const result = damage(enemy, amount, full);
        const rewardEvent = sim.events.slice(before).find(event => event.type === 'kill' && event.reward > 0);
        if (rewardEvent) {
            earnedBase += rewardEvent.reward;
            const credited = abilitiesSuppressed(source) ? null : dieOf(source)?.name;
            let bonus = 0;
            if (credited === 'Mint' || marks.some(s => s.rosterMint)) bonus += rewardEvent.reward * .12;
            if (credited === 'Golden Dragon' || marks.some(s => s.rosterGolden)) bonus += rewardEvent.reward * (enemy.definition.boss ? .2 : .08);
            if (enemy.definition.boss && (credited === 'Treasure' || marks.some(s => s.rosterTreasure))) bonus += rewardEvent.reward * .15;
            for (const marked of marks) if (marked.rosterBounty && heroOf(marked.sourceId)) bonus += rewardEvent.reward * marked.rosterBounty;
            if (enemy.definition.boss) for (const marked of marks) if (marked.rosterBossBounty && heroOf(marked.sourceId))
                bonus += rewardEvent.reward * marked.rosterBossBounty;
            for (const ally of sim.towers) if (dieOf(ally)?.name === 'Vault' && !abilitiesSuppressed(ally) && distance(ally, enemy) < 145) {
                ally.roster.vault += rewardEvent.reward * .04;
                if (ally.roster.vault >= 5) { bonus += ally.roster.vault; ally.roster.vault = 0; }
            }
            const paid = grant(bonus); rewardEvent.reward += paid;
        }
        if (!enemy.alive) for (const marked of marks) if (marked.hex && heroOf(marked.sourceId) && !abilitiesSuppressed(heroOf(marked.sourceId)))
            for (const next of aliveNear(enemy, 65)) {
                const owner = heroOf(marked.sourceId);
                mark(owner, next, .14, 2, 'Hex');
                status(owner, next, 'Hex spread', { hex: true }, 2);
            }
        return result;
    };

    function conductorAssist(hero, target) {
        if (dieOf(hero)?.name === 'Conductor' || !target?.alive) return;
        const conductor = supportSources(sim, hero).find(ally => dieOf(ally)?.name === 'Conductor' && !auraSuppressed(ally));
        if (conductor) chain(conductor, target, matching(dieOf(conductor), target) ? 2 : 1, 80, .32);
    }
    const impact = sim.impact.bind(sim);
    sim.impact = projectile => {
        if (projectile.secondaryAttack) {
            const owner = heroOf(projectile.sourceHeroId);
            return owner && projectile.target?.alive ? secondaryHit(sim, owner, projectile.target, projectile.stats.damage, projectile.secondaryAttack) : { hit: false };
        }
        sim.rosterImpactSequence = (sim.rosterImpactSequence ?? 0) + 1;
        const hero = heroOf(projectile.sourceHeroId), die = dieOf(hero), target = projectile.target;
        if (!die || !target?.alive || abilitiesSuppressed(hero)) {
            const result = impact(projectile);
            if (hero && !result?.evaded) conductorAssist(hero, target);
            return result;
        }
        const name = die.name, match = matching(die, target), t = tier(hero), roll = projectile.rosterRoll ?? 3;
        const stats = projectile.stats = { ...projectile.stats };
        if (name === 'Cannon' || name === 'Jackpot' && roll === 6) {
            projectile.burst = true; stats.splashRadius = 55 + t * 5 + (name === 'Cannon' && match ? 20 : 0);
            stats.splashRatio = .55; stats.burstMultiplier = 1;
        }
        let armorPiercing = 0, resistancePiercing = 0, abilityMultiplier = 1;
        if (name === 'Sniper' && target.definition.boss) abilityMultiplier *= 1.45;
        if (name === 'Gatling') armorPiercing = cap((projectile.rosterFocus ?? 0) * (match ? .09 : .05), 0, .7);
        if (name === 'Acid' || name === 'Curse') armorPiercing = cap((hero.roster.acid?.get(target.id) ?? 0) * (match ? .16 : .1), 0, .75);
        if (name === 'Executioner' && target.hp / target.maxHP < .3) abilityMultiplier *= 1.8;
        if (name === 'Obsidian Dragon') armorPiercing = match ? .75 : .5;
        if (name === 'Earthquake' || name === 'Coral') armorPiercing = match ? .5 : .25;
        if (name === 'Void') { armorPiercing = match ? .75 : .45; resistancePiercing = match ? .65 : .3; }
        if (name === 'Beacon' && match) resistancePiercing = .6;
        if (name === 'Lunar' && (projectile.rosterShotIndex ?? hero.roster.attacks) % 2 === 0 && match) resistancePiercing = 1;
        if (name === 'Moon Dragon' && (projectile.rosterShotIndex ?? hero.roster.attacks) % 2 === 0 && match) resistancePiercing = 1;
        if (name === 'Coinflip' && match) abilityMultiplier *= 1.2;
        if (name === 'Snake Eyes' && roll === 1 && projectile.rosterPreviousRoll === 1 && match) abilityMultiplier *= 1.6;
        if (name === 'Lucky' && match && roll >= 5) abilityMultiplier *= 1.35;
        if (name === 'High Roller' && match) abilityMultiplier *= 1 + (projectile.rosterHigh ?? 0) * .05;
        if (name === 'Comeback' && (projectile.rosterLow ?? 0) >= 3) {
            stats.damage *= 2.6; if (match) stats.damage *= 1.4; hero.roster.low = 0;
        }
        if (name === 'Battery' && hero.roster.energy >= 3) { stats.damage *= 1 + hero.roster.energy * .3; hero.roster.energy = 0; }
        if (name === 'Chronos' && match) abilityMultiplier *= 1.25;
        if (name === 'Wolf' && sim.projectiles.some(other => other !== projectile && other.target === target)) abilityMultiplier *= match ? 1.7 : 1.35;
        if (name === 'Rune' && match && roll <= 2) armorPiercing = .3;
        if (name === 'Roulette' && roll === 6) stats.damage *= 2;
        if (['Mint', 'Bounty', 'Golden Dragon', 'Treasure', 'Gambit'].includes(name)) {
            if (name !== 'Treasure' || target.definition.boss) status(hero, target, 'Reward mark', {
                rosterMint: name === 'Mint', rosterGolden: name === 'Golden Dragon',
                rosterTreasure: name === 'Treasure', rosterBounty: name === 'Bounty' ? .16
                    : name === 'Gambit' ? match ? .25 : .18 : 0
            }, name === 'Gambit' ? 2 : 4);
        }
        if (['Scatter', 'Bee'].includes(name) && target.traits.includes('flying')) projectile.tracksTarget = true;
        sim.rosterContext = { sourceHeroId: hero.id, armorPiercing, resistancePiercing, abilityMultiplier };
        let result;
        try { result = impact(projectile); } finally { sim.rosterContext = null; }
        if (!result?.hit || result.evaded) return result;
        const radius = 55 + t * 5;
        switch (name) {
        case 'Piercing': case 'Tidal': case 'Hydra Dragon':
            for (const enemy of [...sim.enemies].filter(e => e.alive && e !== target && Math.abs(e.progress - target.progress) <= 85).slice(0, name === 'Hydra Dragon' ? match ? 4 : 3 : match ? 3 : 2))
                hit(hero, enemy, name === 'Tidal' ? .65 : .7); break;
        case 'Scatter': case 'Bee':
            for (const enemy of aliveNear(target, 58, target).slice(0, 2)) hit(hero, enemy, match ? .7 : .5); break;
        case 'Ricochet': case 'Lightning': case 'Prism': case 'Conductor':
            chain(hero, target, 1 + (match ? 2 : 1), 95 + t * 8, .53); break;
        case 'Thunder Dragon': {
            const c = BALANCE.thunder;
            chain(hero, target, (match ? c.matchJumps : c.jumps) + (roll >= 5 ? 1 : 0),
                c.range + t * 8, c.ratio * (roll >= 5 ? c.highRollMultiplier : 1));
            break;
        }
        case 'Mortar': delayed(hero, target, .65, 72 + t * 4, .85); break;
        case 'Boomerang': delayed(hero, target, .35, 1, .8, 'return'); break;
        case 'Executioner': if (match) status(hero, target, 'Healing blocked', { burning: true }, 2); break;
        case 'Flame': case 'Flame Dragon': case 'Phoenix': case 'Solar':
            burn(hero, target, match ? .27 : .16, 3 + t * .5);
            if (name === 'Flame Dragon') { area(hero, target, radius, .6, 'dragon-breath', target); zone(hero, target, radius, 2.5, .08, 1); }
            if (name === 'Phoenix' && (projectile.rosterShotIndex ?? hero.roster.attacks) % 4 === 0) area(hero, target, radius, 1.1, 'phoenix', target);
            if (name === 'Solar') mark(hero, target, match ? .28 : .17, 3, 'Sunlight');
            break;
        case 'Frost': case 'Glue': case 'Quicksand': case 'Time':
            if (['Glue', 'Quicksand'].includes(name) && target.traits.includes('flying')) break;
            slow(hero, target, match ? .48 : .68, 2 + t * .3);
            if (name !== 'Frost') zone(hero, target, 48 + t * 4, name === 'Time' ? 3 : 2, 0, match ? .5 : .7);
            break;
        case 'Frost Dragon': case 'Frostbite': case 'Vine':
            if (name === 'Vine') slow(hero, target, 0, match ? 2 : 1.2, 'Rooted');
            else { const stacks = (hero.roster.frost.get(target.id) ?? 0) + (match ? 2 : 1);
                if (stacks >= 4) { slow(hero, target, 0, .6 + t * .1, 'Frozen'); hero.roster.frost.delete(target.id); }
                else { hero.roster.frost.set(target.id, stacks); slow(hero, target, .7, 1); } }
            break;
        case 'Venom': case 'Thorn': case 'Spore': case 'Mushroom': case 'Serpent':
            { const stacks = (hero.roster.poison.get(target.id) ?? 0) + 1;
                const limit = name === 'Serpent' || name === 'Venom' ? match ? 6 : 4 : 3;
                hero.roster.poison.set(target.id, Math.min(stacks, limit));
                poison(hero, target, .09 * Math.min(stacks, limit), 3 + t * .4,
                    name === 'Thorn' ? 'Bleeding' : 'Poisoned');
                if (name === 'Serpent' && stacks >= limit) { hit(hero, target, 2.2, 'venom-burst'); hero.roster.poison.delete(target.id); }
                if (name === 'Mushroom') zone(hero, target, 52, 2.5, .06, 1);
                if (name === 'Spore') for (const enemy of aliveNear(target, match ? 68 : 45, target)) poison(hero, enemy, .09, 2, 'Spore');
            } break;
        case 'Acid': case 'Curse': case 'Beacon': case 'Hex':
            mark(hero, target, match ? .3 : .18, 3, name);
            if (name === 'Acid' || name === 'Curse') hero.roster.acid.set(target.id,
                Math.min(5, (hero.roster.acid.get(target.id) ?? 0) + 1));
            if (name === 'Hex') status(hero, target, 'Hex spread', { hex: true }, 3);
            if (name === 'Beacon' && match) status(hero, target, 'Revealed', { damageReduction: 0 }, 2);
            break;
        case 'Gale': case 'Gravity': case 'Portal': case 'Magnet': case 'Repulsion': case 'Leviathan': case 'Black Hole':
            { const amount = name === 'Portal' ? 50 : name === 'Repulsion' ? 42 : 24;
                if (name === 'Gale' && hero.roster.attacks % 3 !== 0) break;
                pull(target, amount * (match ? 1.4 : 1));
                if (['Gravity', 'Magnet', 'Leviathan', 'Black Hole'].includes(name)) for (const enemy of aliveNear(target, match ? 85 : 60, target)) {
                    pull(enemy, amount * .6); slow(hero, enemy, .72, 1.2);
                    if (name === 'Leviathan' || name === 'Black Hole') hit(hero, enemy, .5);
                }
                if (name === 'Leviathan' || name === 'Black Hole') zone(hero, target, 68, 2.5, .1, .75);
            } break;
        case 'Earthquake': case 'Comet': case 'Mine': case 'Coral':
            delayed(hero, target, name === 'Mine' ? .55 : .3, match ? 83 : 65, .8,
                name === 'Mine' ? 'mine' : name === 'Earthquake' ? 'quake' : name === 'Coral' ? 'spikes' : 'blast'); break;
        case 'Lunar': case 'Moon Dragon': case 'Eclipse':
            if ((projectile.rosterShotIndex ?? hero.roster.attacks) % 2) burn(hero, target, .16, 3);
            else slow(hero, target, match ? .45 : .65, 2);
            break;
        case 'Jade Dragon': if (match) {
            status(hero, target, 'Jade disruption', { silenced: true }, 1.2);
            for (const enemy of sim.enemies) for (const [key, effect] of enemy.statuses ?? [])
                if (effect.sourceId === target.id && effect.formationReduction) enemy.statuses.delete(key);
        } break;
        case 'Crystal Dragon':
            area(hero, target, 48 + t * 4, .55, 'shards', target); if (match) stripShield(target, hero.stats().damage * .9); break;
        case 'Golden Dragon': case 'Mint': case 'Bounty': case 'Gambit': case 'Treasure':
            break;
        case 'Ancient Dragon': if (projectile.rosterDragonfire) { area(hero, target, 92, 1.1, 'dragonfire', target); burn(hero, target, .3, 4); } break;
        case 'Rune':
            if (roll <= 2) burn(hero, target, .12, 2);
            else if (roll <= 4) slow(hero, target, .7, 1.8);
            else chain(hero, target, 2, 80, .5);
            if (match) status(hero, target, 'Runic silence', { silenced: true }, 1.2);
            break;
        case 'Silence': status(hero, target, 'Silenced', { silenced: true }, match ? 3 : 1.5); break;
        case 'Spellbook':
            if (hero.roster.attacks % 3 === 0) area(hero, target, radius, .7, 'spell', target);
            else if (hero.roster.attacks % 3 === 1) mark(hero, target, match ? .25 : .15);
            else slow(hero, target, .65, 2);
            break;
        case 'Roulette':
            if (roll <= 2) slow(hero, target, .65, 1.6);
            else if (roll <= 4) area(hero, target, radius, .65, 'roulette', target);
            else chain(hero, target, match ? 3 : 2, 90, .5);
            break;
        case 'Doubles': if (projectile.rosterDouble) chain(hero, target, match ? 3 : 1, 75, .65); break;
        case 'Jackpot': if (roll === 6) emit(target, match ? 80 : 65, 0xffd66e); break;
        case 'Comeback': if ((projectile.rosterLow ?? 0) >= 3 && match) stripShield(target, hero.stats().damage); break;
        case 'Chain':
            slow(hero, target, .55, match ? 3 : 2, 'Tethered');
            for (const enemy of aliveNear(target, 70, target).slice(0, 1)) slow(hero, enemy, .55, match ? 3 : 2, 'Tethered'); break;
        case 'Dispel':
            stripShield(target, hero.stats().damage * (match ? 2 : 1));
            for (const [key, effect] of target.statuses ?? []) if (effect.sourceId && (effect.damageReduction || effect.formationReduction || effect.speedMultiplier > 1)) target.statuses.delete(key);
            break;
        case 'Echo': case 'Mirror': case 'Wildcard':
            { if (name === 'Mirror' && hero.roster.attacks % 3 !== 0) break;
                const allies = nearbyAllies(hero, 140).filter(ally => !['Echo', 'Mirror', 'Wildcard'].includes(dieOf(ally)?.name));
                const ally = name === 'Wildcard' ? allies[Math.floor(roll / 7 * allies.length)] : allies[0];
                if (ally) hit(hero, target, Math.min(1.2, ally.stats().damage / hero.stats().damage) * .65, 'copy');
            } break;
        case 'Battery': if (projectile.rosterRoll === 6) area(hero, target, radius, 1, 'battery', target); break;
        case 'Tempo': if (match) stripShield(target, hero.stats().damage * .6); break;
        case 'Collector': break;
        case 'Wolf': break;
        case 'Chronos': delayed(hero, target, .45, 1, match ? .8 : .55, 'repeat'); break;
        case 'Quantum': if (roll >= 5) {
            if (match) for (const enemy of aliveNear(target, 95, target).slice(0, 2))
                hit(hero, enemy, .55, 'quantum-copy', { resistancePiercing: .5 });
            else chain(hero, target, 2, 95, .7);
        } break;
        case 'Constellation':
            for (const ally of nearbyAllies(hero, 170).slice(0, 3)) for (const enemy of sim.enemies)
                if (enemy.alive && distance(enemy, hero) + distance(enemy, ally) <= distance(hero, ally) + 30) hit(hero, enemy, .32, 'beam');
            break;
        case 'Dragon Emperor':
            for (const ally of nearbyAllies(hero, 180).filter(other => dieOf(other)?.category === 2))
                hit(hero, target, match ? .9 : .6, 'dragon-command');
            break;
        default: break;
        }
        applySkillEffect(hero, die, target, roll);
        conductorAssist(hero, target);
        return result;
    };

    const step = sim.step.bind(sim);
    sim.step = dt => {
        sim.towers.forEach(prepare);
        if (sim.phase === 'combat') {
            for (const hero of sim.towers) if (dieOf(hero)) hero.roster.time += dt;
            for (const enemy of [...sim.enemies]) if (enemy.alive) for (const effect of enemy.statuses?.values() ?? []) {
                if (!effect.rosterDot || effect.remaining <= 0) continue;
                const source = heroOf(effect.sourceId);
                if (source) sim.damage(enemy, effect.rosterDot * Math.min(dt, effect.remaining),
                    { sourceHeroId: source.id, damageType: effect.dotType, kind: effect.dotKind });
            }
            for (let i = pending.length - 1; i >= 0; i--) {
                const task = pending[i]; task.remaining -= dt;
                if (task.remaining > 0) continue;
                pending.splice(i, 1);
                const owner = heroOf(task.owner); if (!owner || abilitiesSuppressed(owner)) continue;
                const point = { x: task.x, y: task.y };
                if (task.kind === 'return' || task.kind === 'repeat') {
                    const target = aliveNear(point, 36)[0]; if (target) {
                        hit(owner, target, task.ratio, task.kind);
                        if (task.kind === 'return' && matching(dieOf(owner), target))
                            slow(owner, target, .7, .8, 'Returning slow');
                    }
                } else area(owner, point, task.radius, task.ratio, task.kind);
            }
            for (let i = zones.length - 1; i >= 0; i--) {
                const field = zones[i]; field.remaining -= dt;
                const owner = heroOf(field.owner);
                if (field.remaining <= 0 || !owner) { zones.splice(i, 1); continue; }
                if (abilitiesSuppressed(owner)) continue;
                for (const enemy of aliveNear(field, field.radius).filter(e => !e.traits.includes('flying'))) {
                    if (field.movement < 1) slow(owner, enemy, field.movement, .15, 'Zone slow');
                    if (field.damage) hit(owner, enemy, field.damage * dt, 'zone');
                }
            }
            for (const hero of sim.towers) {
                const die = dieOf(hero); if (!die || auraSuppressed(hero)) continue;
                const allies = supportTargets(sim, hero), power = 1 + tier(hero) * .025;
                let aura = null;
                switch (die.name) {
                case 'Jade Dragon': case 'Haste': aura = { diceHaste: (die.name === 'Jade Dragon' ? BALANCE.jadeHaste : BALANCE.haste) * power }; break;
                case 'Scope': case 'Relay': aura = { diceRange: (die.name === 'Relay' ? BALANCE.relayRange : BALANCE.scopeRange)
                    + tier(hero) * 4 + (sim.enemies.some(enemy => enemy.alive && matching(die, enemy)
                        && distance(enemy, hero) <= 180) ? 15 : 0) }; break;
                case 'Amplifier': aura = { dicePower: BALANCE.amplifier * power }; break;
                case 'Harmony': aura = { diceHaste: 1 + Math.min(.30, new Set(sim.towers.filter(ally => ally !== hero).map(ally => ally.definition.id)).size * .05) }; break;
                case 'Tempo': aura = { diceHaste: 1.12 * power, dicePower: 1.09 * power }; break;
                case 'Warden':
                    for (const ally of allies) { addStatus(ally, `${sourceKey(hero)}:ward`, { diceSource: hero.id, rosterAura: true, debuffProtected: true, name: 'Warden protection', remaining: .15 });
                        cleanseAlly(hero, ally); }
                    break;
                case 'Battery': hero.roster.energy = Math.min(8, hero.roster.energy + nearbyAllies(hero, 140).length * dt * .3); break;
                default: break;
                }
                if (aura) for (const ally of allies) addStatus(ally, `${sourceKey(hero)}:aura`, {
                    ...aura, rosterAura: true, name: `${die.name} aura`, sourceId: hero.id, diceSource: hero.id,
                    remaining: .15 });
            }
        }
        const result = step(dt);
        if (sim.phase === 'combat') for (const hero of sim.towers) if (dieOf(hero)?.name === 'Warden' && !auraSuppressed(hero))
            for (const ally of supportTargets(sim, hero)) cleanseAlly(hero, ally);
        if (sim.phase === 'combat') for (const hero of sim.towers) if (dieOf(hero)?.name === 'Collector' && !abilitiesSuppressed(hero)) {
            for (const enemy of sim.enemies) if (enemy.alive && !enemy.generated && !collected.has(`${hero.id}:${enemy.slot}`)
                && distance(hero, enemy) <= 115) {
                collected.add(`${hero.id}:${enemy.slot}`);
                // The collector shares the same 30% cap as every other bonus.
                grant(enemy.reward * (matching(dieOf(hero), enemy) ? .025 : .015));
            }
        }
        return result;
    };

    for (const method of ['startWave', 'resetBattle']) {
        const previous = sim[method].bind(sim);
        sim[method] = (...args) => {
            pending.length = 0; zones.length = 0; collected = new Set(); earnedBase = 0; earnedBonus = 0;
            for (const hero of sim.towers) if (dieOf(hero)) {
                hero.roster ??= {}; Object.assign(hero.roster, { target: null, focus: 0, lastRoll: 0,
                    high: 0, low: 0, skillHits: 0, coreHits: 0, energy: 0, time: 0, attacks: 0, vault: 0,
                    frost: new Map(), poison: new Map(), acid: new Map() });
            }
            return previous(...args);
        };
    }
    const finish = sim.finishWave.bind(sim);
    sim.finishWave = (...args) => {
        const eventStart = sim.events.length;
        const result = finish(...args);
        if (sim.events.slice(eventStart).some(event => event.type === 'clear')) {
            for (const hero of sim.towers) {
                const name = dieOf(hero)?.name;
                if (name === 'Dividend') grant(earnedBase * .15);
                if (name === 'Interest') grant(Math.min(earnedBase * .1, sim.economy.gold * .015));
            }
        }
        pending.length = 0; zones.length = 0;
        return result;
    };
    const upgrade = sim.upgrade.bind(sim);
    sim.upgrade = id => {
        const hero = heroOf(id), cost = hero?.upgradeCost ?? 0;
        const coupon = hero && supportSources(sim, hero).find(ally => dieOf(ally)?.name === 'Coupon' && !auraSuppressed(ally));
        const cashback = hero && supportSources(sim, hero).find(ally => dieOf(ally)?.name === 'Cashback' && !auraSuppressed(ally));
        const discount = coupon ? Math.floor(cost * .12) : 0;
        if (discount) sim.economy.gold += discount;
        const success = upgrade(id);
        if (!success && discount) sim.economy.gold -= discount;
        if (success && cashback) sim.economy.gold += Math.floor(cost * .08);
        return success;
    };
    return sim;
}
