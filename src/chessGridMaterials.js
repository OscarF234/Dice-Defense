export const LOCKED_MARBLE_KEY = 'citadel-marble-floor-muted';
// A locked black tile becomes medium gray (~120/255), while the unlocked
// surface stays near-black (~16/255). Flatten highlights into a dull finish.
export const LOCKED_MARBLE_FILTER = 'grayscale(1) contrast(0.22) brightness(1.15)';

// Bake the locked-state material once, preserving the surface and reflections in
// exactly the same position. No per-tile filters or per-frame texture work.
export function lockedMarbleTexture(scene, source) {
    if (scene.textures.exists(LOCKED_MARBLE_KEY)) return scene.textures.get(LOCKED_MARBLE_KEY);
    const texture = scene.textures.createCanvas(LOCKED_MARBLE_KEY, source.width, source.height);
    const context = texture.getContext();
    context.save();
    context.filter = LOCKED_MARBLE_FILTER;
    context.drawImage(source, 0, 0);
    context.restore();
    texture.refresh();
    return texture;
}
