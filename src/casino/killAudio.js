export const KILL_AUDIO = Object.freeze({
    key: 'enemy-kill-explosion', url: 'assets/gta-san-andreas-explosion-sfx.mp3',
    volume: .16, voices: 4
});

// Reuse a small voice pool so group kills sound responsive without allocating
// a new sound for every monster or leaving a backlog of delayed effects.
export function createKillAudio(scene) {
    let voices = scene.cache.audio.exists(KILL_AUDIO.key)
        ? Array.from({ length: KILL_AUDIO.voices }, () => scene.sound.add(KILL_AUDIO.key, { volume: KILL_AUDIO.volume })) : [];
    let next = 0;
    return {
        play() {
            if (!voices.length || scene.sound.locked || scene.sound.mute) return;
            const voice = voices.find(sound => !sound.isPlaying) ?? voices[next++ % voices.length];
            if (voice.isPlaying) voice.stop();
            voice.play();
        },
        destroy() { for (const voice of voices) voice.destroy(); voices = []; }
    };
}
