import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ROSTER_100 } from './roster100.js';
import { DICE_LOOKS, diePortrait } from './config.js';
import { ROSTER_CATALOG } from './diceDefinitions.js';
import { collectibleLook, collectiblePose } from './diceArtStyle.js';

test('all 100 illustrated assets match registry IDs, source cells and shipped bytes', () => {
    const manifest = JSON.parse(readFileSync(new URL('./assets/roster/manifest.json', import.meta.url)));
    assert.equal(manifest.length, 100);
    assert.equal(new Set(manifest.map(entry => entry.sha256)).size, 100, 'Every die has its own illustration');
    let total = 0;
    for (const die of ROSTER_100) {
        const entry = manifest.find(asset => asset.id === die.id);
        assert.equal(entry?.number, die.number);
        assert.equal(entry.name, die.name); assert.equal(entry.rarity, die.rarity);
        assert.equal(entry.artDirection, 'collectible-toy-v1');
        assert.equal(entry.width, 384); assert.equal(entry.height, 384);
        assert.equal(entry.transparent, true);
        const [left, top, right, bottom] = entry.alphaBounds;
        assert.ok(left >= 16 && top >= 16 && right <= 368 && bottom <= 368, `${die.name} has clean transparent padding`);
        assert.ok(right - left > 220 && bottom - top > 220, `${die.name} fills its sprite`);
        const path = new URL(`./assets/roster/${entry.file}`, import.meta.url);
        const bytes = readFileSync(path); total += bytes.length;
        assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
        assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256);
        assert.ok(statSync(new URL(`../../artwork/roster-sources/collectible/${entry.source}`, import.meta.url)).size > 100000);
    }
    assert.ok(total < 6 * 1024 * 1024, 'The full 100-die collection stays below 6 MiB');
});

test('battlefield, Gallery, draw and selection portraits share the same individual art URLs', () => {
    for (const die of ROSTER_100) {
        const look = DICE_LOOKS.find(entry => entry.heroId === die.id);
        const catalog = ROSTER_CATALOG.find(entry => entry.id === die.id);
        assert.equal(look.artUrl, catalog.art.url);
        assert.ok(diePortrait(look).includes(look.artUrl));
        assert.equal(look.texture, look.illustratedArt ? `collectible-${die.id}` : look.cleanArt ? 'core-die-body' : `roster-die-${die.number}`);
        assert.ok(look.cleanArt || look.artUrl.endsWith(`/${String(die.number).padStart(3, '0')}.webp`));
    }
});

test('unit motion differs by identity and reduced motion freezes all decorative poses', () => {
    const styles = ROSTER_100.map(collectibleLook);
    assert.ok(new Set(styles.map(style => style.artMotion)).size >= 6);
    const cannon = styles[1], frost = styles[11], dragon = styles[20];
    assert.equal(cannon.artMotion, 'recoil'); assert.equal(frost.artEffect, 'ice');
    assert.equal(dragon.artEffect, 'dragon');
    assert.notDeepEqual(collectiblePose(500, 1, .8, false, cannon.artMotion), collectiblePose(500, 1, .8, false, frost.artMotion));
    for (const { artMotion } of styles) {
        assert.deepEqual(collectiblePose(0, 1, .8, true, artMotion), collectiblePose(1500, 1, 0, true, artMotion));
    }
});
