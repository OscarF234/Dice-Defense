import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CORE_DICE_IDS, conversionTarget } from '../src/casino/coreRoster.js';
import { CORE_ART, CORE_DIE_COLORS, FINISHED_DICE_ART } from '../src/casino/coreArt.js';
import { FACE_ART } from '../src/casino/diceFaceArt.js';
import { PLAYABLE_HEROES } from '../src/scrollProgression.js';

const bytes = readFileSync(new URL('../src/casino/assets/core/shared-body.webp', import.meta.url));
const rim = readFileSync(new URL('../src/casino/assets/core/shared-rim.webp', import.meta.url));
const sha256 = createHash('sha256').update(bytes).digest('hex');
const repo = fileURLToPath(new URL('../', import.meta.url));
const registry = new Map(PLAYABLE_HEROES.map(d => [d.id, d]));
const designs = new Map(JSON.parse(readFileSync(new URL('../artwork/core-dice/v7/remaining-designs.json', import.meta.url))).designs.map(([id, rarity, description]) => [`roster-${id}`, description]));
const manifest = {
    artDirection: 'illustrated-artifact-v7', generatedWith: 'built-in image_gen.imagegen; individual transparent sprites',
    phase: Object.keys(FINISHED_DICE_ART).length === CORE_DICE_IDS.size ? 'complete active roster' : 'six representatives integrated; full-roster rollout awaiting battlefield validation',
    sourceDirectory: 'artwork/core-dice/v7', exportDirectory: 'src/casino/assets/core/units/v7',
    promptSet: 'artwork/core-dice/v7/prompts.json', styleGuide: 'artwork/core-dice/v7/style.json',
    presentation: 'src/casino/artifactPresentation.js',
    pendingDiceArt: [...CORE_DICE_IDS].filter(id => !FINISHED_DICE_ART[id]),
    sharedMaster: 'artwork/core-dice/shared-body.png', exportedFile: 'src/casino/assets/core/shared-body.webp',
    width: 512, height: 512, transparent: true, bytes: bytes.length, sha256,
    rim: { file: 'shared-rim.webp', bytes: rim.length, sha256: createHash('sha256').update(rim).digest('hex'), purpose: 'Tint the rim without coloring the white face' },
    texture: 'core-die-body', frame: null, missingAssets: [],
    dice: [...CORE_DICE_IDS].map(id => ({ id, name: id === 'hyperion' ? 'Fire Die' : registry.get(id).name,
        rarity: registry.get(id)?.rarity ?? 'Starter', tint: CORE_DIE_COLORS[id],
        faceFeature: FINISHED_DICE_ART[id] ? designs.get(id) ?? `${id === 'hyperion' ? 'Fire' : registry.get(id).name}: large themed emblem and illustrated ornamental frame` : FACE_ART[id].name,
        faceSource: FINISHED_DICE_ART[id] ? 'individual raster artwork' : 'src/casino/diceFaceArt.js',
        file: relative(fileURLToPath(new URL('../src/casino/assets/core/', import.meta.url)), fileURLToPath(CORE_ART[id])).replaceAll('\\','/'),
        sha256: createHash('sha256').update(readFileSync(new URL(CORE_ART[id]))).digest('hex'),
        source: FINISHED_DICE_ART[id] ? `artwork/core-dice/v7/${id === 'hyperion' ? 'fire' : id.replace('roster-','')}.png` : null,
        bytes: readFileSync(new URL(CORE_ART[id])).length,
        status: FINISHED_DICE_ART[id] ? 'illustrated-artifact-v7' : 'previous artwork; redesign pending',
        texture: FINISHED_DICE_ART[id] ? `collectible-${id}` : 'core-die-body', pips: 'runtime 1–6; skill stages only' })),
    retired: PLAYABLE_HEROES.filter(d => !CORE_DICE_IDS.has(d.id)).map(d => ({ id: d.id, name: d.name,
        convertsTo: conversionTarget(d.id), originalArt: relative(repo, fileURLToPath(d.art.url ?? d.portrait)).replaceAll('\\','/'), frame: d.art.frame ?? null }))
};
writeFileSync(new URL('../src/casino/assets/core/manifest.json', import.meta.url), JSON.stringify(manifest, null, 2));
console.log(`Validated ${manifest.dice.length} active IDs; ${Object.keys(FINISHED_DICE_ART).length} revised sprites; ${manifest.pendingDiceArt.length} redesigns pending; ${manifest.retired.length} archived IDs.`);
