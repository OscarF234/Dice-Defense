import test from 'node:test';
import assert from 'node:assert/strict';
import { holdUpgrade } from './holdUpgrade.js';

const pointerEvent = (type, pointerId = 1) => Object.assign(new Event(type, { cancelable: true }),
    { button: 0, isPrimary: true, pointerId, detail: 1 });

test('holding buys repeatedly, release stops, and the release click does not buy twice', async () => {
    const button = new EventTarget(), documentRef = new EventTarget(), windowRef = new EventTarget();
    button.disabled = false; button.focus = () => {};
    let bought = 0, refreshed = 0;
    const hold = holdUpgrade(button, () => { bought++; return true; }, {
        delay: 20, interval: 18, minInterval: 12, rampDuration: 100,
        onPurchased: () => { refreshed++; }, documentRef, windowRef
    });
    button.dispatchEvent(pointerEvent('pointerdown'));
    assert.equal(bought, 1);
    await new Promise(resolve => setTimeout(resolve, 85));
    documentRef.dispatchEvent(pointerEvent('pointerup'));
    const releasedAt = bought;
    assert.ok(releasedAt >= 3);
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.equal(bought, releasedAt);
    button.dispatchEvent(pointerEvent('click'));
    assert.equal(bought, releasedAt);
    button.dispatchEvent(new Event('click')); // Keyboard activation.
    assert.equal(bought, releasedAt + 1);
    assert.equal(refreshed, bought);
    hold.destroy();
});

test('purchase failure and visibility stop repeat purchases', async () => {
    const button = new EventTarget(), documentRef = new EventTarget(), windowRef = new EventTarget();
    button.disabled = false; button.focus = () => {};
    let attempts = 0;
    const hold = holdUpgrade(button, () => ++attempts < 3, {
        delay: 15, interval: 15, minInterval: 15, documentRef, windowRef
    });
    button.dispatchEvent(pointerEvent('pointerdown'));
    await new Promise(resolve => setTimeout(resolve, 75));
    assert.equal(attempts, 3);
    documentRef.hidden = true;
    documentRef.dispatchEvent(new Event('visibilitychange'));
    await new Promise(resolve => setTimeout(resolve, 35));
    assert.equal(attempts, 3);
    hold.destroy();
});
