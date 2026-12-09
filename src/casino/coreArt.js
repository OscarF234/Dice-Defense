import { CORE_DICE_IDS } from './coreRoster.js';
// Individual illustrated sprites. Shared assets remain available for legacy presentation.
export const SHARED_DIE_ART = new URL('./assets/core/shared-body.webp', import.meta.url).href;
export const SHARED_DIE_RIM = new URL('./assets/core/shared-rim.webp', import.meta.url).href;
export const CORE_ART = Object.fromEntries([...CORE_DICE_IDS].map(id => [id, SHARED_DIE_ART]));
export const FINISHED_DICE_ART = {
    'hyperion': new URL('./assets/core/units/v7/fire.webp', import.meta.url).href,
    'roster-dart': new URL('./assets/core/units/v7/dart.webp', import.meta.url).href,
    'roster-cannon': new URL('./assets/core/units/v7/cannon.webp', import.meta.url).href,
    'roster-sniper': new URL('./assets/core/units/v7/sniper.webp', import.meta.url).href,
    'roster-gatling': new URL('./assets/core/units/v7/gatling.webp', import.meta.url).href,
    'roster-piercing': new URL('./assets/core/units/v7/piercing.webp', import.meta.url).href,
    'roster-ricochet': new URL('./assets/core/units/v7/ricochet.webp', import.meta.url).href,
    'roster-mortar': new URL('./assets/core/units/v7/mortar.webp', import.meta.url).href,
    'roster-executioner': new URL('./assets/core/units/v7/executioner.webp', import.meta.url).href,
    'roster-frost': new URL('./assets/core/units/v7/frost.webp', import.meta.url).href,
    'roster-lightning': new URL('./assets/core/units/v7/lightning.webp', import.meta.url).href,
    'roster-venom': new URL('./assets/core/units/v7/venom.webp', import.meta.url).href,
    'roster-acid': new URL('./assets/core/units/v7/acid.webp', import.meta.url).href,
    'roster-gale': new URL('./assets/core/units/v7/gale.webp', import.meta.url).href,
    'roster-gravity': new URL('./assets/core/units/v7/gravity.webp', import.meta.url).href,
    'roster-time': new URL('./assets/core/units/v7/time.webp', import.meta.url).href,
    'roster-silence': new URL('./assets/core/units/v7/silence.webp', import.meta.url).href,
    'roster-beacon': new URL('./assets/core/units/v7/beacon.webp', import.meta.url).href,
    'roster-dispel': new URL('./assets/core/units/v7/dispel.webp', import.meta.url).href,
    'roster-warden': new URL('./assets/core/units/v7/warden.webp', import.meta.url).href,
    'roster-haste': new URL('./assets/core/units/v7/haste.webp', import.meta.url).href,
    'roster-scope': new URL('./assets/core/units/v7/scope.webp', import.meta.url).href,
    'roster-amplifier': new URL('./assets/core/units/v7/amplifier.webp', import.meta.url).href,
    'roster-catalyst': new URL('./assets/core/units/v7/catalyst.webp', import.meta.url).href,
    'roster-conductor': new URL('./assets/core/units/v7/conductor.webp', import.meta.url).href,
    'roster-oracle': new URL('./assets/core/units/v7/oracle.webp', import.meta.url).href,
    'roster-mint': new URL('./assets/core/units/v7/mint.webp', import.meta.url).href,
    'roster-bounty': new URL('./assets/core/units/v7/bounty.webp', import.meta.url).href,
    'roster-loaded': new URL('./assets/core/units/v7/loaded.webp', import.meta.url).href,
    'roster-battery': new URL('./assets/core/units/v7/battery.webp', import.meta.url).href,
};
Object.assign(CORE_ART, FINISHED_DICE_ART);

export const CORE_DIE_COLORS = Object.fromEntries([...CORE_DICE_IDS].map((id, index) => [id, [
    '#ff784a','#36c7df','#e55c73','#87d65c','#9765e7','#35c9a6','#f078c3','#568de9','#ffb45c',
    '#76e2ff','#f1d15b','#b3d95a','#da72b0','#a3b8ed','#b98be4','#3bc6d6','#c6a1eb','#f6cc8a',
    '#70cee7','#d9b458','#4ed5a9','#aba5ed','#f08089','#a0d766','#f4ae57','#5fc4b8','#dc72ae',
    '#64be8b','#f48565','#a58bf3'
][index]]));
