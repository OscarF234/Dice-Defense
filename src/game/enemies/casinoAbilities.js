import { addStatus, hasStatus, isBurning } from '../combat/statuses.js';
import { applyDiceDebuff } from '../combat/diceDebuffs.js';

const near = (a, b, radius) => Math.hypot(a.x - b.x, a.y - b.y) <= radius;
const allies = (sim, e, radius) => sim.enemies.filter(v => v.alive && v !== e && near(e, v, radius));
const heroes = (sim, e, a) => sim.towers.filter(h => near(e, h, a.radius ?? 200));
const selfEffect = (e, name, values, duration) => addStatus(e, `enemy:${e.id}:${name}`, { sourceId: e.id, name, remaining: duration, ...values });
const pulse = (sim, e, name, radius = 60) => {
    e.lastAbility = name; e.abilityFlash = .7;
    sim.emit('enemyAbility', { id: e.id, x: e.x, y: e.y, name, radius });
};
function cast(sim, e, a, s, dt, action, label = a.id) {
    if (s.pending) {
        s.pending.remaining -= dt;
        if (s.pending.remaining <= 0) { const pending = s.pending; s.pending = null; pulse(sim, e, label, a.radius ?? 60); action(pending); }
        return;
    }
    s.clock -= dt;
    if (s.clock > 0) return;
    s.clock = a.cooldown * (a.id === 'carnival' && e.hp < e.maxHP * .5 ? .65 : 1);
    const targets = heroes(sim, e, a).sort((x, y) => a.strongest ? y.stats().damage - x.stats().damage : Math.hypot(x.x - e.x, x.y - e.y) - Math.hypot(y.x - e.x, y.y - e.y));
    s.pending = { remaining: a.telegraph ?? .6, heroIds: targets.slice(0, a.targets ?? 1).map(h => h.id) };
    selfEffect(e, 'Casting', { telegraph: true }, s.pending.remaining);
    for (const hero of targets.slice(0, a.targets ?? 1)) addStatus(hero, `warning:${e.id}`, {
        sourceId: e.id, name: label, telegraph: true, remaining: s.pending.remaining });
    sim.emit('enemyTelegraph', { x: e.x, y: e.y, id: e.id, name: label, radius: a.radius ?? 70, duration: s.pending.remaining });
}
function shield(e, target, fraction, duration) {
    addStatus(target, `enemy:${e.id}:shield`, { sourceId: e.id, name: 'Protection', shield: target.maxHP * fraction, remaining: duration });
}
function illusion(sim, e, count = 1) {
    const active = sim.enemies.filter(v => v.alive && v.summonerId === e.id && v.illusion).length;
    for (let i = 0; i < Math.min(count, 3 - active); i++) sim.spawnGenerated(e, 'mirrorPhantom', .04,
        { offset: -18 * (i + 1), illusion: true, decoyHits: 3, lifetime: 6, label: 'Illusion' });
}
function soldiers(sim, e, count, maximum = 4) {
    const types = ['cardSwarm', 'ironChip', 'rushToken', 'barrierDie'];
    const active = sim.enemies.filter(v => v.alive && v.summonerId === e.id).length;
    for (let i = 0; i < Math.min(count, maximum - active); i++) {
        const index = count === 4 ? i : Math.floor((sim.random ?? Math.random)() * types.length);
        sim.spawnGenerated(e, types[index], .055, { offset: -(i + 1) * 16, abilitiesDisabled: false,
            label: ['Swarm soldier', 'Armored soldier', 'Rush soldier', 'Shield soldier'][index] });
    }
}
export function restoreShuffles(sim, sourceId = null) {
    for (const [key, swap] of sim.enemyShuffles ?? []) {
        if (sourceId != null && swap.sourceId !== sourceId) continue;
        for (const original of swap.originals) {
            const hero = sim.towers.find(h => h.id === original.id);
            if (hero) { Object.assign(hero, { x: original.x, y: original.y, slotId: original.slotId }); hero.statuses?.delete(`shuffle:${key}`); }
        }
        sim.enemyShuffles.delete(key);
    }
}
export function tickShuffles(sim, dt) {
    for (const swap of sim.enemyShuffles?.values() ?? []) swap.remaining -= dt;
    for (const swap of [...(sim.enemyShuffles?.values() ?? [])])
        if (swap.remaining <= 0 || !sim.enemies.some(e => e.alive && e.id === swap.sourceId)) restoreShuffles(sim, swap.sourceId);
}
export const CASINO_ABILITIES = {
    flight: {},
    disrupt: { tick(sim, e, a, s, dt) {
        cast(sim, e, a, s, dt, pending => {
            for (const id of pending.heroIds) {
                const hero = sim.towers.find(h => h.id === id);
                if (hero && near(e, hero, a.radius)) applyDiceDebuff(sim, e, hero, a.debuff);
            }
        }, a.debuff.toUpperCase());
    } },
    shuffle: { tick(sim, e, a, s, dt) {
        cast(sim, e, a, s, dt, () => {
            const busy = new Set([...(sim.enemyShuffles?.values() ?? [])].flatMap(v => v.originals.map(h => h.id)));
            const valid = heroes(sim, e, a).filter(h => !busy.has(h.id) && !hasStatus(h, 'debuffProtected')
                && sim.gridTiles?.some(t => t.unlocked && t.id === h.slotId));
            if (valid.length < 2) return;
            const pair = valid.slice(0, 2), originals = pair.map(({ id, x, y, slotId }) => ({ id, x, y, slotId }));
            if (originals[0].slotId === originals[1].slotId) return;
            const key = `${e.id}:${sim.enemyTime}`;
            sim.enemyShuffles ??= new Map();
            sim.enemyShuffles.set(key, { sourceId: e.id, originals, remaining: a.duration });
            pair.forEach((h, i) => { const position = originals[1 - i]; Object.assign(h, { x: position.x, y: position.y, slotId: position.slotId });
                addStatus(h, `shuffle:${key}`, { sourceId: e.id, name: 'Shuffled', shuffled: true, remaining: a.duration }); });
            sim.emit('diceShuffle', { x: originals[0].x, y: originals[0].y, toX: originals[1].x, toY: originals[1].y });
        }, 'SHUFFLE');
    } },
    decoy: { tick(sim, e, a, s, dt) { cast(sim, e, a, s, dt, () => illusion(sim, e, a.count), 'DECOY'); } },
    protect: { tick(sim, e, a, s, dt) { cast(sim, e, a, s, dt, () => {
        for (const ally of allies(sim, e, a.radius)) shield(e, ally, a.fraction, a.duration);
    }, 'PROTECTION'); } },
    hasteAura: { tick(sim, e, a) { for (const ally of allies(sim, e, a.radius)) addStatus(ally, `enemy:${e.id}:haste`, {
        sourceId: e.id, name: 'Haste', speedMultiplier: a.speed, remaining: .15 }); } },
    dealCards: { tick(sim, e, a, s, dt) { cast(sim, e, a, s, dt, () => soldiers(sim, e, a.count, a.maxActive), 'DEAL CARDS'); } },
    blink: { tick(sim, e, a, s, dt) { cast(sim, e, a, s, dt, () => {
        const old = { x: e.x, y: e.y }; e.progress = Math.min(sim.path.length - 1, e.progress + a.distance); Object.assign(e, sim.path.at(e.progress));
        sim.emit('enemyBlink', { x: old.x, y: old.y, toX: e.x, toY: e.y });
    }, 'BLINK'); } },
    secondWind: { tick(sim, e, a, s, dt) {
        if (e.hp / e.maxHP > a.threshold) return;
        if (!s.awakened) { s.awakened = true; pulse(sim, e, 'SECOND WIND'); }
        selfEffect(e, 'Second Wind', { speedMultiplier: a.speed, regenerating: true }, .15);
        e.hp = Math.min(e.maxHP, e.hp + e.maxHP * a.regeneration * dt * (isBurning(e) ? .1 : 1));
    } },
    carnival: { tick(sim, e, a, s, dt) { cast(sim, e, { ...a, targets: 3 }, s, dt, pending => {
        for (const id of pending.heroIds) applyDiceDebuff(sim, e, sim.towers.find(h => h.id === id), 'scramble');
        illusion(sim, e, e.hp < e.maxHP * .5 ? 3 : 2); e.phase = e.hp < e.maxHP * .5 ? 2 : 1;
    }, 'CHAOS CARNIVAL'); } },
    royalHand: { tick(sim, e, a, s, dt) {
        cast(sim, e, a, s, dt, () => soldiers(sim, e, 4, a.maxActive), 'ROYAL HAND');
        if (sim.enemies.some(v => v.alive && v.summonerId === e.id)) selfEffect(e, 'Royal Protection', { damageReduction: .3 }, .15);
    } },
    fateWheel: { tick(sim, e, a, s, dt) {
        const names = ['SHIELD', 'HASTE', 'REGENERATION', 'DISRUPTION'];
        cast(sim, e, { ...a, targets: 3 }, s, dt, pending => {
            const phase = s.turn = (s.turn ?? -1) + 1; e.phase = phase % 4 + 1;
            if (e.phase === 1) shield(e, e, .22, 6);
            if (e.phase === 2) selfEffect(e, 'Wheel Haste', { speedMultiplier: 1.4 }, 6);
            if (e.phase === 3) selfEffect(e, 'Wheel Recovery', { regenerationRate: .02 }, 6);
            if (e.phase === 4) for (const id of pending.heroIds) applyDiceDebuff(sim, e, sim.towers.find(h => h.id === id), 'slow');
            pulse(sim, e, `WHEEL: ${names[phase % 4]}`, 85);
        }, `NEXT: ${names[((s.turn ?? -1) + 1) % 4]}`);
        if (hasStatus(e, 'regenerationRate')) e.hp = Math.min(e.maxHP, e.hp + e.maxHP * .02 * dt * (isBurning(e) ? .1 : 1));
    } },
    dragonRoll: { tick(sim, e, a, s, dt) { cast(sim, e, { ...a, targets: 3 }, s, dt, pending => {
        const roll = 1 + Math.min(5, Math.floor((sim.random ?? Math.random)() * 6)); e.lastRoll = roll;
        if (roll === 1) selfEffect(e, 'Dragon Haste', { speedMultiplier: 1.35 }, 5);
        if (roll === 2) shield(e, e, .2, 5);
        if (roll === 3) soldiers(sim, e, 2);
        if (roll === 4) for (const id of pending.heroIds) applyDiceDebuff(sim, e, sim.towers.find(h => h.id === id), 'weaken');
        if (roll === 5) { e.hp = Math.min(e.maxHP, e.hp + e.maxHP * (isBurning(e) ? .005 : .05)); illusion(sim, e); }
        if (roll === 6) for (const id of pending.heroIds) applyDiceDebuff(sim, e, sim.towers.find(h => h.id === id), 'misroll');
        pulse(sim, e, `DRAGON ROLL: ${roll}`, 85);
    }, 'DRAGON\'S ROLL'); } },
    houseRules: { tick(sim, e, a, s, dt) {
        const phase = e.hp / e.maxHP <= .3 ? 3 : e.hp / e.maxHP <= .65 ? 2 : 1;
        if (phase !== e.phase) { e.phase = phase; s.clock = 0; s.pending = null; pulse(sim, e, `HOUSE RULE ${phase}`, 90); }
        cast(sim, e, { ...a, targets: 3 }, s, dt, pending => {
            if (phase < 3) for (const id of pending.heroIds) applyDiceDebuff(sim, e, sim.towers.find(h => h.id === id), phase === 1 ? 'weaken' : 'silence');
            else for (const ally of allies(sim, e, 180).filter(v => v.traits.includes('support'))) {
                shield(e, ally, .3, 6); addStatus(ally, `enemy:${e.id}:house`, { sourceId: e.id, name: 'House Protection', damageReduction: .35, remaining: 6 });
            }
        }, ['WEAKEN', 'SILENCE', 'PROTECT SUPPORT'][phase - 1]);
    } }
};
