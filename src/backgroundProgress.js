export const BACKGROUND_RULES = {
    interval: 250, simulationChunk: .25, batchBudgetMs: 8, maxChunksPerBatch: 400, saveIntervalMs: 5000
};

// One shared clock drives foreground frames and background ticks. Replaying the
// same simulation in bounded chunks preserves combat, Farm, reward and pause rules.
export function createRealtimeRunner(sim, {
    now = () => Date.now(), budgetNow = () => performance.now(), afterBatch = () => {}
} = {}) {
    const update = sim.update.bind(sim);
    let last = now(), pending = 0;
    return {
        get pending() { return pending; },
        advance(silent = false) {
            const current = now();
            const elapsed = Math.max(0, current - last) / 1000;
            last = current;
            // Time spent deliberately stopped or waiting for Start Wave is never
            // banked and cannot be awarded later when the player resumes.
            if (sim.paused || sim.phase === 'ready') { pending = 0; return; }
            pending += elapsed;
            const quiet = silent || pending > .5;
            // Purchases come from player input between frames. Keep their
            // feedback when catch-up discards effects from simulated combat.
            const purchaseEvents = quiet ? sim.events.filter(event => event.type === 'upgrade') : [];
            const started = budgetNow();
            let chunks = 0, advanced = 0, saveNeeded = false;
            while (pending > 1e-8 && chunks < BACKGROUND_RULES.maxChunksPerBatch) {
                if (sim.paused || sim.phase === 'ready') { pending = 0; break; }
                const step = Math.min(BACKGROUND_RULES.simulationChunk, pending);
                update(step); pending = Math.max(0, pending - step); advanced += step; chunks++;
                if (quiet) {
                    // Hidden combat must not accumulate particles, labels or
                    // animation events to play all at once when the tab returns.
                    for (const event of sim.events.splice(0)) if (['clear', 'defeat', 'wave', 'goldChipReward', 'heroSummoned'].includes(event.type)) saveNeeded = true;
                }
                if (budgetNow() - started >= BACKGROUND_RULES.batchBudgetMs) break;
            }
            if (quiet) for (const event of purchaseEvents) if (!sim.events.includes(event)) sim.events.push(event);
            if (advanced > 0) afterBatch({ advanced, quiet, saveNeeded });
        }
    };
}

export function installBackgroundProgress(scene, {
    page = globalThis.document, host = globalThis,
    now = () => Date.now(), budgetNow = () => performance.now(),
    createWorker = () => new Worker(new URL('./backgroundTicker.worker.js', import.meta.url), { type: 'module' })
} = {}) {
    const create = scene.create.bind(scene);
    scene.create = function createWithBackgroundProgress() {
        create();
        const sim = this.sim, originalUpdate = sim.update;
        let lastSave = now(), worker = null, fallback = null, disposed = false;
        const persist = () => { this.persist(); lastSave = now(); };
        const runner = createRealtimeRunner(sim, {
            now, budgetNow,
            afterBatch: ({ quiet, saveNeeded }) => {
                if (quiet && (saveNeeded || now() - lastSave >= BACKGROUND_RULES.saveIntervalMs)) persist();
            }
        });
        const updateFromClock = () => runner.advance(page.hidden);
        sim.update = updateFromClock;
        const tick = () => { if (!disposed && (page.hidden || runner.pending > 0)) runner.advance(true); };
        const startFallback = () => {
            if (disposed || fallback !== null) return;
            worker?.terminate(); worker = null;
            fallback = host.setInterval(tick, BACKGROUND_RULES.interval);
        };
        try {
            worker = createWorker();
            worker.onmessage = tick;
            worker.onerror = startFallback;
            worker.postMessage({ interval: BACKGROUND_RULES.interval });
        } catch { startFallback(); }
        const visibility = () => {
            runner.advance(true);
            if (!page.hidden) { persist(); this.ui.render(); }
        };
        const pagehide = () => { runner.advance(true); persist(); };
        page.addEventListener('visibilitychange', visibility);
        host.addEventListener('pagehide', pagehide);
        this.events.once('shutdown', () => {
            disposed = true; worker?.terminate();
            if (fallback !== null) host.clearInterval(fallback);
            page.removeEventListener('visibilitychange', visibility);
            host.removeEventListener('pagehide', pagehide);
            if (sim.update === updateFromClock) sim.update = originalUpdate;
        });
    };
}
