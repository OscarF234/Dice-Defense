const KEY = 'citadel-contact-shadow';

// A shared soft ground shadow gives every painted cutout the same light direction.
export function contactShadow(scene, x, y, width, height, depth, alpha = .65) {
    if (!scene.textures.exists(KEY)) {
        const texture = scene.textures.createCanvas(KEY, 160, 80);
        const context = texture.getContext();
        context.scale(1, .5);
        const shade = context.createRadialGradient(80, 80, 8, 80, 80, 78);
        shade.addColorStop(0, 'rgba(27,34,48,.62)');
        shade.addColorStop(.45, 'rgba(27,34,48,.34)');
        shade.addColorStop(1, 'rgba(27,34,48,0)');
        context.fillStyle = shade; context.fillRect(0, 0, 160, 160);
        texture.refresh();
    }
    return scene.add.image(x + width * .06, y + height * .08, KEY)
        .setDisplaySize(width, height).setDepth(depth).setAlpha(alpha);
}
