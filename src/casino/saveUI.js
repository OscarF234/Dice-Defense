import { clearProgress, exportSaveText, installImportedSave, MAX_IMPORT_BYTES,
    validateImportedSave } from './saveTools.js';
import { formatNumber } from '../game/utils/format.js';
import './save.css';

export function installSaveUI(scene) {
    const root = scene.ui.root, nav = root.querySelector('.hud-actions');
    if (!nav) return;
    const opener = document.createElement('button');
    opener.type = 'button'; opener.className = 'casino-save-open';
    opener.textContent = 'SAVE'; opener.setAttribute('aria-haspopup', 'dialog');
    nav.insertBefore(opener, nav.querySelector('#speed'));
    const backdrop = document.createElement('div');
    backdrop.className = 'casino-save-backdrop'; backdrop.hidden = true;
    const panel = document.createElement('section');
    panel.className = 'casino-save-panel casino-static'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Save and progress');
    panel.innerHTML = `<header><div><small>YOUR PROGRESS</small><h2>Save &amp; Restore</h2><p>Keep a backup or move your dice to another browser.</p></div><button type="button" class="casino-save-close" aria-label="Close Save menu">×</button></header>
        <div class="casino-save-body"><section><h3>BACK UP</h3><p>Your download includes waves, dice, gear, tickets, unlocked slots, regular chips, gold chips, and boss black chips.</p><div class="casino-save-actions"><button type="button" data-action="save-now">SAVE NOW</button><button type="button" data-action="export">DOWNLOAD JSON</button></div></section>
        <section><h3>IMPORT</h3><p>Choose a Dice Defense save file or paste its JSON. Check it before replacing this browser's progress.</p><input type="file" accept=".json,application/json" aria-label="Choose save JSON file"><textarea spellcheck="false" placeholder="Paste save JSON here" aria-label="Paste save JSON"></textarea><div class="casino-save-actions"><button type="button" data-action="check">CHECK SAVE</button><button type="button" data-action="import" disabled>IMPORT &amp; REPLACE</button></div><p class="casino-save-preview" aria-live="polite"></p></section>
        <section class="casino-save-danger"><h3>START OVER</h3><p>Clear all progress stored in this browser. Download a backup first if you might want it later.</p><button type="button" data-action="reset">RESET PROGRESS</button></section>
        <p class="casino-save-status" role="status" aria-live="polite"></p></div>`;
    root.append(backdrop, panel);
    const status = panel.querySelector('.casino-save-status');
    const preview = panel.querySelector('.casino-save-preview');
    const textArea = panel.querySelector('textarea');
    const fileInput = panel.querySelector('input[type="file"]');
    const importButton = panel.querySelector('[data-action="import"]');
    const resetButton = panel.querySelector('[data-action="reset"]');
    let imported = null, resetArmed = false, wasPaused = false;
    const clearConfirmation = () => { resetArmed = false; resetButton.textContent = 'RESET PROGRESS'; resetButton.classList.remove('armed'); };
    const close = () => {
        panel.hidden = backdrop.hidden = true; clearConfirmation();
        scene.sim.paused = wasPaused; scene.ui.render(); opener.focus();
    };
    opener.onclick = () => {
        wasPaused = scene.sim.paused; scene.sim.paused = true;
        panel.hidden = backdrop.hidden = false; status.textContent = '';
        scene.ui.render(); panel.querySelector('.casino-save-close').focus();
    };
    backdrop.onclick = close;
    panel.querySelector('.casino-save-close').onclick = close;
    const onKey = event => { if (event.key === 'Escape' && !panel.hidden) { event.stopPropagation(); close(); } };
    window.addEventListener('keydown', onKey, true);
    scene.events?.once?.('shutdown', () => window.removeEventListener('keydown', onKey, true));
    const invalidate = () => { imported = null; importButton.disabled = true; preview.textContent = ''; };
    textArea.addEventListener('input', invalidate);
    fileInput.onchange = async () => {
        const file = fileInput.files?.[0]; invalidate();
        if (!file) return;
        if (file.size > MAX_IMPORT_BYTES) { status.textContent = 'Choose a save smaller than 2 MB.'; return; }
        try { textArea.value = await file.text(); status.textContent = 'File loaded. Choose Check Save.'; }
        catch { status.textContent = 'Could not read that file.'; }
    };
    panel.onclick = event => {
        const action = event.target.closest('[data-action]')?.dataset.action;
        if (!action) return;
        if (action !== 'reset') clearConfirmation();
        if (action === 'save-now') {
            scene.persist?.(); status.textContent = 'Progress saved on this device.';
        } else if (action === 'export') {
            scene.persist?.();
            const text = exportSaveText(scene.sim.snapshot());
            const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = url; link.download = `dice-defense-wave-${scene.sim.progression.highestCleared}.json`;
            document.body.append(link); link.click(); link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            status.textContent = 'Backup downloaded.';
        } else if (action === 'check') {
            const result = validateImportedSave(textArea.value, scene.sim.gridTiles);
            if (!result.ok) { invalidate(); status.textContent = result.error; return; }
            imported = result.save; importButton.disabled = false;
            const { wave, chips, goldChips, blackChips, dice, tiles } = result.summary;
            preview.textContent = `Ready to import: wave ${formatNumber(wave)}, ${formatNumber(chips)} chips, ${formatNumber(goldChips)} gold chips, ${formatNumber(blackChips)} black chips, ${formatNumber(dice)} dice, ${formatNumber(tiles)} unlocked slots.`;
            status.textContent = 'Check complete. Import will replace this browser’s progress.';
        } else if (action === 'import' && imported) {
            if (!installImportedSave(localStorage, imported)) { status.textContent = 'Could not write the save. Your current progress remains in place.'; return; }
            scene.persist = () => {}; window.location.reload();
        } else if (action === 'reset') {
            if (!resetArmed) {
                resetArmed = true; resetButton.classList.add('armed');
                resetButton.textContent = 'CONFIRM RESET';
                status.textContent = 'Press Confirm Reset to erase this browser’s progress.';
                return;
            }
            if (!clearProgress(localStorage)) { status.textContent = 'Could not clear progress. Nothing was reset.'; clearConfirmation(); return; }
            scene.persist = () => {}; window.location.reload();
        }
    };
    return { open: () => opener.click(), close };
}
