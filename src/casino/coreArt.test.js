import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CORE_DICE_IDS, PIP_POSITIONS, artPipPositions, skillPips } from './coreRoster.js';
import { DICE_LOOKS, diePortrait } from './config.js';
import { FACE_ART } from './diceFaceArt.js';
import { FINISHED_DICE_ART } from './coreArt.js';
import { ARTIFACT_PRESENTATION as P } from './artifactPresentation.js';

test('all active dice map to distinct validated individual artwork with dynamic skill pips', () => {
    const manifest = JSON.parse(readFileSync(new URL('./assets/core/manifest.json', import.meta.url)));
    const bytes = readFileSync(new URL('./assets/core/shared-body.webp', import.meta.url));
    const rim = readFileSync(new URL('./assets/core/shared-rim.webp', import.meta.url));
    assert.equal(manifest.dice.length, 30); assert.equal(manifest.retired.length, 82);
    assert.equal(Object.keys(FINISHED_DICE_ART).length, CORE_DICE_IDS.size);
    assert.deepEqual(manifest.pendingDiceArt, []);
    assert.equal(new Set(manifest.dice.map(d=>d.sha256)).size, CORE_DICE_IDS.size);
    assert.deepEqual(manifest.missingAssets, []);
    assert.deepEqual(manifest.pendingDiceArt, [...CORE_DICE_IDS].filter(id => !FINISHED_DICE_ART[id]));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.sha256);
    assert.equal(createHash('sha256').update(rim).digest('hex'), manifest.rim.sha256);
    assert.equal(rim.toString('ascii',12,16),'VP8X'); assert.ok(rim[20] & 0x10,'rim keeps its transparent center');
    assert.equal(bytes.toString('ascii',12,16),'VP8X'); assert.ok(bytes[20] & 0x10,'actual WebP alpha flag');
    assert.equal(bytes.readUIntLE(24,3)+1,512);assert.equal(bytes.readUIntLE(27,3)+1,512);
    assert.ok(bytes.length<50000,'one small texture serves the whole collection');
    for(const id of CORE_DICE_IDS) {
        const look=DICE_LOOKS.find(d=>d.heroId===id), entry=manifest.dice.find(d=>d.id===id);
        assert.ok(look.cleanArt);
        const sprite=readFileSync(new URL(look.artUrl));
        assert.equal(createHash('sha256').update(sprite).digest('hex'),entry.sha256);
        assert.equal(sprite.toString('ascii',12,16),'VP8X');assert.ok(sprite[20]&0x10,'individual sprite has real alpha');
        assert.equal(sprite.readUIntLE(24,3)+1,512);assert.equal(sprite.readUIntLE(27,3)+1,512);
        assert.ok(sprite.length<100000,'512px illustrated sprite remains under 100 KB');
        if(FINISHED_DICE_ART[id]) {
            assert.equal(look.texture,`collectible-${id}`); assert.equal(look.faceArt,null);
            assert.ok(look.illustratedArt); assert.ok(entry.file.startsWith('units/'));
        } else {
            assert.equal(look.texture,'core-die-body');
            assert.ok(look.faceArt.url.startsWith('data:image/svg+xml;base64,'));
            const decoded=atob(look.faceArt.url.split(',')[1]);
            assert.ok(decoded.startsWith('<svg') && decoded.includes('clip-path="url(#face)"'));
        }
        for(let stage=1;stage<=6;stage++) {
            const html=diePortrait(look,'',stage);
            assert.ok(html.includes('casino-clean-die'));assert.equal((html.match(/<i style=/g)??[]).length,stage);
            assert.ok(html.includes(`--die-tint:${look.color}`)); assert.equal(PIP_POSITIONS[stage].length,stage);
            assert.ok(html.includes('--die-rim:') && html.includes('shared-rim.webp'));
            assert.equal(html.includes('casino-die-feature'),!look.illustratedArt);
            assert.equal(html.includes('casino-die-veil'),!!look.illustratedArt);
            assert.equal(html.includes('<span class="casino-die-tint">'),!look.illustratedArt,'finished sprites are not overpainted with an old tint mask');
        }
    }
    assert.equal(new Set(manifest.dice.map(d=>d.tint)).size,30);
    assert.equal(new Set(Object.values(FACE_ART).map(face=>face.url)).size,30);
});

test('classic pips overlay the softened face and ordinary levels never add pips', () => {
    for(let stage=1;stage<=6;stage++) {
        const points=artPipPositions(stage);
        assert.equal(points.length,stage);
        assert.deepEqual(points,PIP_POSITIONS[stage].map(([x,y])=>[x*P.pipGap,P.faceCenterY-.5+y*P.pipGap]));
        assert.equal(new Set(points.map(([x,y])=>`${x},${y}`)).size,stage);
        for(const level of [1,50,1000]) assert.equal(skillPips({definition:{id:'roster-dart'},level,diceSkills:{tier:stage-1}}),stage);
    }
});
