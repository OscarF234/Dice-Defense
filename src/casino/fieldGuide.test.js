import test from 'node:test';
import assert from 'node:assert/strict';
import { DICE_LOOKS } from './config.js';
import { ENEMY_ARCHETYPES } from '../game/enemies/archetypes.js';
import { CASINO_ENEMIES } from '../game/enemies/casinoRoster.js';
import { DICE_SPECIALTIES } from './diceDefinitions.js';
import { ENEMY_LORE, DICE_LORE } from './fieldGuideLore.js';
import { TRAIT_STYLES, MECHANICS, diceGuide, enemyGuide, traitBadges, abilityBadges, matchesGuideTraits } from './fieldGuide.js';

test('every enemy has explicit traits, named mechanical abilities and original lore', () => {
    for (const enemy of Object.values(ENEMY_ARCHETYPES)) {
        const guide = enemyGuide(enemy);
        assert.equal(guide.lore, ENEMY_LORE[enemy.id], enemy.id);
        assert.ok(guide.lore.length > 40, enemy.id);
        assert.deepEqual(guide.traits, enemy.traits);
        assert.ok(guide.traits.every(id => TRAIT_STYLES[id]));
        assert.ok(guide.abilities.length);
        for (const a of guide.abilities) {
            assert.ok(a.name.length > 2);
            assert.ok(a.description.length > 10);
            assert.doesNotMatch(a.description, /NaN|undefined/);
        }
    }
    assert.equal(new Set(CASINO_ENEMIES.map(e => enemyGuide(e).lore)).size, 36);
});

test('all 101 active dice show real specialty targets, abilities and unique lore', () => {
    const active = DICE_LOOKS.filter(d => d.id === 'fire' || d.roster);
    assert.equal(active.length, 101);
    for (const die of active) {
        const guide = diceGuide(die);
        assert.equal(guide.lore, DICE_LORE[die.name], die.name);
        assert.deepEqual(guide.traits, DICE_SPECIALTIES[die.heroId]?.traits ?? []);
        assert.ok(guide.abilityIds.length && guide.abilityIds.every(id => MECHANICS[id]), die.name);
        assert.ok(guide.description.length > 15);
    }
    assert.equal(new Set(active.map(d => diceGuide(d).lore)).size, 101);
    assert.deepEqual(diceGuide(active.find(d => d.name === 'Silence')).traits, ['support', 'summoner']);
});

test('multi-trait filters support any and all without dropping secondary classifications', () => {
    const knight = ENEMY_ARCHETYPES.shuffleKnight;
    assert.equal(matchesGuideTraits(knight.traits, ['armored', 'magical'], true), true);
    assert.equal(matchesGuideTraits(knight.traits, ['armored', 'flying'], true), false);
    assert.equal(matchesGuideTraits(knight.traits, ['armored', 'flying']), true);
    assert.equal(matchesGuideTraits(knight.traits, []), true);
    const all = CASINO_ENEMIES.filter(e => matchesGuideTraits(e.traits, ['armored', 'magical'], true));
    assert.deepEqual(all.map(e => e.id), ['shuffleKnight', 'houseKing']);
    const traits = traitBadges(['armored', 'magical', 'armored']);
    assert.equal((traits.match(/class="guide-badge/g) ?? []).length, 2);
    assert.match(traits, /Armored/); assert.match(traits, /Magical/);
    assert.match(abilityBadges(enemyGuide(knight).abilities), /Shuffle/);
});
