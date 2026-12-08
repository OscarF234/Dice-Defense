// Deterministic training encounters through the actual projectile/status pipeline.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Hero } from '../src/game/entities/Hero.js';
import { HYPERION } from '../src/game/config.js';
import { Simulation } from '../src/game/systems/Simulation.js';
import { installEnemySystem } from '../src/enemySystem.js';
import { installSolarSkills } from '../src/solarSkills.js';
import { installDiceAbilities } from '../src/casino/diceAbilities.js';
import { installRosterAbilities } from '../src/casino/rosterAbilities.js';
import { ROSTER_CATALOG } from '../src/casino/diceDefinitions.js';
import { applyCasinoBalance } from '../src/casino/balance.js';
import { strongestStatus } from '../src/game/combat/statuses.js';

export function encounter(id, { level = 10, seconds = 24, count = 1, type = 'slime', spacing = 22, allies = false, supportTarget = true } = {}) {
    applyCasinoBalance();
    const definition = id === 'hyperion' ? HYPERION : ROSTER_CATALOG.find(die => die.id === id)?.definition;
    if (id && !definition) throw new Error(`Unknown die: ${id}`);
    const sim = new Simulation();
    const definitions = [...(definition ? [definition] : []), ...(allies
        ? ['Dart', 'Sniper'].map(name => ROSTER_CATALOG.find(die => die.name === name).definition) : [])];
    sim.towers = definitions.map((d, i) => new Hero(i + 1, 300 + i * 12, 250, d, level));
    if (allies && supportTarget && sim.towers.length > 1) sim.towers[0].supportTargetId = sim.towers.at(-1).id;
    const scene = { sim, persist() {} };
    installEnemySystem(scene); installSolarSkills(scene); installDiceAbilities(scene); installRosterAbilities(scene);
    // An even deterministic sequence exercises high/low/repeated rolls.
    let seed = 125;
    sim.rollDie = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * 6) + 1; };
    sim.waves.update = () => {}; sim.waves.complete = () => false; sim.phase = 'combat';
    const targets = Array.from({ length: count }, (_, i) => {
        const enemy = sim.spawnEnemy(type, i);
        Object.assign(enemy, { x: 355 + i % 3 * spacing, y: 250 + Math.floor(i / 3) * spacing,
            progress: 1000 - i * 10, hp: 1e12, maxHP: 1e12, baseSpeed: 0, abilitiesDisabled: true,
            shield: type === 'shieldGuardian' ? 1e12 : 0 });
        // Stationary training dummies; movement/escape balance is tested separately.
        const position = { x: enemy.x, y: enemy.y };
        enemy.update = () => Object.assign(enemy, position);
        return enemy;
    });
    let damage = 0, controlled = 0;
    const hit = sim.damage.bind(sim);
    sim.damage = (enemy, amount, context) => {
        const result = hit(enemy, amount, context);
        damage += (result?.applied ?? 0) + (result?.absorbed ?? 0);
        return result;
    };
    for (let i = 0; i < Math.round(seconds / .05); i++) {
        sim.step(.05);
        controlled += targets.filter(enemy => strongestStatus(enemy, 'moveSpeedMultiplier') < .99
            || strongestStatus(enemy, 'rosterDisplacementCooldown', 0, 'max') > 0
            || [...enemy.statuses.values()].some(status => status.silenced && status.remaining > 0)).length;
        sim.events.length = 0;
    }
    return { dps: damage / seconds, controlUptime: controlled / (Math.round(seconds / .05) * count),
        upgradeCost: sim.towers[0]?.upgradeCost ?? 0, attacks: sim.towers[0]?.attacks ?? 0 };
}

export function benchmark(levels = [1, 10, 25]) {
    const scenarios = {
        single: {}, swarm: { count: 6 }, spread: { count: 5, spacing: 50 },
        armored: { type: 'stoneGolem' }, flying: { type: 'harpy', count: 5 },
        boss: { type: 'hydra' }, team: { allies: true, count: 4 }
    };
    return levels.map(level => ({ level,
        teamBaseline: encounter(null, { level, allies: true, count: 4 }).dps,
        dice: [{ id: 'hyperion', name: 'Fire' }, ...ROSTER_CATALOG].map(die => ({
            id: die.id, name: die.name, rarity: die.rarity ?? 'Starter',
            encounters: Object.fromEntries(Object.entries(scenarios).map(([name, options]) =>
                [name, encounter(die.id, { level, ...options })]))
        }))
    }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const output = process.argv[2] ?? 'artwork/balance/after.json';
    fs.mkdirSync('artwork/balance', { recursive: true });
    const results = benchmark();
    fs.writeFileSync(output, JSON.stringify({ seconds: 24, notes: 'Stationary dummies, no equipment or purchased skills; roles also include control, economy and ally support.', results }, null, 2));
    for (const result of results) {
        console.log(`Level ${result.level}`);
        for (const name of ['Fire', 'Thunder Dragon', 'Frost', 'Haste', 'Sniper']) {
            const die = result.dice.find(entry => entry.name === name);
            console.log(name, Object.fromEntries(Object.entries(die.encounters).map(([key, value]) => [key, +value.dps.toFixed(1)])));
        }
    }
    console.log(`Saved ${results.length * results[0].dice.length * 7} encounters to ${output}`);
}
