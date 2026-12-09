// Rendering only: combat always uses the single authoritative path position.
export function enemyDisplayPosition(enemy, path) {
    if (!path) return { x: enemy.x, y: enemy.y };
    const a = path.at(Math.max(0, enemy.progress - 3)), b = path.at(Math.min(path.length, enemy.progress + 3));
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const lane = enemy.definition.boss ? 0 : ((enemy.generated ? enemy.id : enemy.slot ?? enemy.id) % 3 - 1) * 6;
    return { x: enemy.x - (b.y - a.y) / length * lane, y: enemy.y + (b.x - a.x) / length * lane };
}

export const DAMAGE_POPUPS = { ordinaryWindow: .32, criticalWindow: .14, maxPending: 96, maxPerFrame: 4, maxLabels: 12 };
export function createDamageAggregator(show) {
    const pending = new Map();
    let clock = 0, sequence = 0;
    return {
        add(event) {
            if (!(event.amount > 0)) return;
            const critical = !!event.critical, major = ['supernova', 'burst', 'execution', 'signature'].includes(event.kind);
            const key = `${event.enemyId ?? `${event.x}:${event.y}`}:${critical ? 'crit' : major ? 'major' : 'hit'}`;
            let entry = pending.get(key);
            if (!entry) {
                if (pending.size >= DAMAGE_POPUPS.maxPending) return;
                entry = { ...event, amount: 0, count: 0, critical, major,
                    due: clock + (critical || major ? DAMAGE_POPUPS.criticalWindow : DAMAGE_POPUPS.ordinaryWindow) };
                pending.set(key, entry);
            }
            entry.amount += event.amount; entry.count++; entry.x = event.x; entry.y = event.y;
        },
        update(dt) {
            clock += Math.max(0, dt); let budget = DAMAGE_POPUPS.maxPerFrame;
            for (const [key, entry] of pending) if (entry.due <= clock && budget-- > 0) {
                pending.delete(key); sequence++;
                show({ ...entry, x: entry.x + (sequence % 3 - 1) * 16, y: entry.y - 40 - sequence % 2 * 12 });
            }
        },
        clear() { pending.clear(); },
        get size() { return pending.size; }
    };
}
