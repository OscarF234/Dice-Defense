// A press buys immediately, then repeats while held. Each tick checks the
// current price and available chips; a stalled tab never catches up purchases.
export function holdUpgrade(button, purchase, {
    delay = 260, interval = 110, minInterval = 42, rampDuration = 900,
    onPurchased = () => {}, documentRef = document, windowRef = globalThis
} = {}) {
    let timer = null, pointer = null, started = 0, suppressPointerClick = false;
    const stop = () => { clearTimeout(timer); timer = null; pointer = null; };
    const buy = () => {
        if (button.disabled || purchase() === false) { stop(); return false; }
        onPurchased();
        if (button.disabled) stop();
        return true;
    };
    const repeat = () => {
        if (pointer === null) return;
        if (!buy()) return;
        if (pointer === null) return;
        const progress = Math.min(1, (Date.now() - started) / rampDuration);
        timer = setTimeout(repeat, interval + (minInterval - interval) * progress);
    };
    const down = event => {
        if (event.button !== 0 || event.isPrimary === false || button.disabled) return;
        event.preventDefault();
        stop();
        pointer = event.pointerId;
        started = Date.now();
        suppressPointerClick = true;
        button.focus();
        if (buy() && pointer !== null) timer = setTimeout(repeat, delay);
    };
    const up = event => { if (event.pointerId === pointer) stop(); };
    const click = event => {
        if (suppressPointerClick && event.detail > 0) { suppressPointerClick = false; return; }
        suppressPointerClick = false;
        buy(); // Keyboard and programmatic activation still purchase once.
    };
    const visibility = () => { if (documentRef.hidden) stop(); };
    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerleave', stop);
    button.addEventListener('blur', stop);
    button.addEventListener('click', click);
    documentRef.addEventListener('pointerup', up);
    documentRef.addEventListener('pointercancel', up);
    documentRef.addEventListener('visibilitychange', visibility);
    windowRef.addEventListener?.('blur', stop);
    return {
        stop,
        destroy() {
            stop();
            button.removeEventListener('pointerdown', down);
            button.removeEventListener('pointerleave', stop);
            button.removeEventListener('blur', stop);
            button.removeEventListener('click', click);
            documentRef.removeEventListener('pointerup', up);
            documentRef.removeEventListener('pointercancel', up);
            documentRef.removeEventListener('visibilitychange', visibility);
            windowRef.removeEventListener?.('blur', stop);
        }
    };
}
