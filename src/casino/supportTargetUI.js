import { DICE_LOOKS, diePortrait } from './config.js';
import { supportTargets, usesSupportTarget } from './supportTargets.js';

const lookFor = hero => DICE_LOOKS.find(die => die.heroId === hero.definition.id) ?? DICE_LOOKS[0];

export function installSupportTargetUI(scene) {
    const { sim, ui } = scene, root = ui.root;
    const controls = document.createElement('div');
    controls.className = 'casino-support-controls casino-static'; controls.hidden = true;
    controls.innerHTML = '<button type="button" class="casino-support-target"><small>BUFF TARGET</small><strong>Choose a die</strong></button>';
    root.querySelector('.hero-identity').append(controls);
    const button = controls.querySelector('button');
    const picker = document.createElement('section');
    picker.className = 'dice-place-gallery casino-support-picker casino-static'; picker.hidden = true;
    picker.setAttribute('role', 'dialog'); picker.setAttribute('aria-modal', 'true');
    picker.setAttribute('aria-label', 'Choose buff target');
    picker.innerHTML = '<header><div><small>BUFF TARGET</small><h2>Choose a die to support</h2><p>One target, anywhere on the board. Dragging or swapping keeps the link.</p></div><button type="button" class="dice-place-gallery-close" aria-label="Close buff targets">×</button></header><div class="dice-place-gallery-grid"></div><footer><button type="button" class="casino-clear-support">Clear target</button></footer>';
    root.append(picker);
    let sourceId = null, galleryState = '';
    const selected = () => sim.towers.find(hero => hero.id === ui.selectedId);
    const close = () => { picker.hidden = true; sourceId = null; button.focus(); };
    picker.querySelector('.dice-place-gallery-close').onclick = close;
    picker.querySelector('.casino-clear-support').onclick = () => { sim.setSupportTarget(sourceId, null); close(); };
    button.onclick = () => { sourceId = selected()?.id; picker.hidden = false; galleryState = ''; render(); picker.querySelector('.dice-place-gallery-close').focus(); };
    picker.querySelector('.dice-place-gallery-grid').onclick = event => {
        const card = event.target.closest('[data-buff-target-id]');
        if (card && sim.setSupportTarget(sourceId, Number(card.dataset.buffTargetId))) close();
    };
    const onKey = event => { if (event.key === 'Escape' && !picker.hidden) { event.stopPropagation(); close(); } };
    window.addEventListener('keydown', onKey);
    const destroy = ui.destroy.bind(ui);
    ui.destroy = () => { window.removeEventListener('keydown', onKey); picker.remove(); destroy(); };
    function render() {
        const source = selected(), eligible = usesSupportTarget(source);
        controls.hidden = !eligible;
        if (eligible) {
            const target = supportTargets(sim, source)[0];
            button.querySelector('strong').textContent = target ? lookFor(target).name : 'Choose a die';
            button.classList.toggle('assigned', !!target);
            button.title = target ? `Supporting ${lookFor(target).name}. Click to change.` : 'Choose one deployed die to receive buffs at any distance.';
        }
        if (picker.hidden) return;
        if (!eligible || source.id !== sourceId) { picker.hidden = true; sourceId = null; return; }
        picker.querySelector('h2').textContent = `${lookFor(source).name} · Buff target`;
        const state = `${sourceId}:${source.supportTargetId}:${sim.towers.map(hero => `${hero.id}-${hero.level}`).join(',')}`;
        if (galleryState === state) return;
        galleryState = state;
        const candidates = sim.towers.filter(hero => hero !== source);
        picker.querySelector('.dice-place-gallery-grid').innerHTML = candidates.length ? candidates.map(hero => {
            const look = lookFor(hero), current = source.supportTargetId === hero.id;
            return `<button type="button" class="dice-place-card${current ? ' support-selected' : ''}" data-buff-target-id="${hero.id}" aria-pressed="${current}" style="--place-die-color:${look.color}">${diePortrait(look)}<span class="dice-place-card-copy"><small>LEVEL ${hero.level}</small><strong>${look.name}</strong><b>${current ? 'CURRENT TARGET' : 'SUPPORT THIS DIE'}</b></span></button>`;
        }).join('') : '<p class="dice-place-empty">Add another die to the board to choose a buff target.</p>';
    }
    const previous = ui.render.bind(ui);
    ui.render = () => { previous(); render(); };
}
