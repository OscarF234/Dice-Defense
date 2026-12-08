export const KILL_AUDIO = Object.freeze({
    key: 'enemy-kill-explosion', url: 'assets/gta-san-andreas-explosion-sfx.mp3',
    volume: .16, voices: 4
});
export const HIT_AUDIO = Object.freeze({
    key: 'enemy-hit-pop', url: 'assets/comedy_pop_finger_in_mouth_001.mp3',
    volume: .20, voices: 4
});
export const BGM_AUDIO = Object.freeze({
    key: 'casino-background-music', url: 'assets/randomComposition03(good).wav', volume: .24
});

function createVoicePool(scene, config) {
    let voices = scene.cache.audio.exists(config.key)
        ? Array.from({ length: config.voices }, () => scene.sound.add(config.key, { volume: config.volume })) : [];
    let next = 0;
    return {
        play() {
            if (!scene.sfxEnabled || !voices.length || scene.sound.locked || scene.sound.mute) return;
            const voice = voices.find(sound => !sound.isPlaying) ?? voices[next++ % voices.length];
            if (voice.isPlaying) voice.stop();
            const variation = config === KILL_AUDIO ? .9 + Math.random() * .2 : 1;
            voice.setVolume(config.volume * variation);
            voice.play();
        },
        destroy() { for (const voice of voices) voice.destroy(); voices = []; }
    };
}

export function createBackgroundMusic(scene) {
    if (!scene.cache.audio.exists(BGM_AUDIO.key)) return { setEnabled() {}, destroy() {} };
    const track = scene.sound.add(BGM_AUDIO.key, { volume: scene.bgmEnabled ? BGM_AUDIO.volume : 0, loop: true });
    let started = false;
    const start = () => {
        if (started || !scene.bgmEnabled || scene.sound.locked) return;
        started = track.play();
    };
    if (scene.sound.locked) scene.sound.once('unlocked', start);
    else start();
    return {
        setEnabled(enabled) {
            track.setVolume(enabled ? BGM_AUDIO.volume : 0);
            if (enabled) start();
        },
        destroy() { scene.sound.off('unlocked', start); track.destroy(); }
    };
}

export function createCombatAudio(scene) {
    const hit = createVoicePool(scene, HIT_AUDIO);
    const kill = createVoicePool(scene, KILL_AUDIO);
    return {
        playHit: () => hit.play(),
        playKill: () => kill.play(),
        destroy() { hit.destroy(); kill.destroy(); }
    };
}
