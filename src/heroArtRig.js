import { selectTarget } from './game/combat/targeting.js';

// Art-only rig: split the existing illustrated poses into body, head and cape.
// Combat, pathing and target priority stay in the simulation.
export const HERO_RIG = Object.freeze({ width: 612, height: 642, footX: 306, footY: 570, displayHeight: 98 });

const HEADS = [
    { pivot: { x: 315, y: 247 }, outline: [[150, 0], [445, 0], [445, 174], [378, 174], [365, 188], [365, 226], [352, 232], [352, 251], [285, 251], [277, 226], [260, 213], [240, 217], [218, 211], [202, 226], [190, 216], [166, 219], [156, 194]] },
    { pivot: { x: 303, y: 270 }, outline: [[140, 0], [420, 0], [420, 192], [367, 194], [352, 208], [352, 249], [337, 255], [337, 276], [270, 276], [262, 249], [246, 235], [224, 239], [203, 235], [181, 247], [167, 238], [148, 239], [140, 214]] },
    { pivot: { x: 315, y: 242 }, outline: [[140, 0], [430, 0], [430, 170], [369, 168], [362, 181], [365, 220], [350, 225], [350, 247], [281, 247], [273, 220], [254, 209], [233, 211], [210, 207], [181, 223], [167, 209], [145, 212], [140, 186]] },
    { pivot: { x: 308, y: 243 }, outline: [[140, 0], [435, 0], [435, 169], [368, 174], [355, 184], [356, 221], [343, 226], [343, 249], [278, 249], [270, 220], [251, 210], [233, 214], [213, 210], [187, 226], [173, 214], [152, 218], [145, 193]] }
];
// The idle cape is behind the arm and brooch, with its own shoulder pivot.
const CAPE = {
    pivot: { x: 380, y: 251 },
    outline: [[357, 181], [450, 175], [507, 231], [508, 510], [397, 510], [397, 451], [425, 434], [437, 402], [435, 366], [429, 346], [416, 330], [412, 301], [386, 283], [385, 269], [392, 251], [383, 241], [357, 239]]
};

export function selectHeroTarget(hero, enemies) {
    return selectTarget(hero, enemies, hero.stats().range);
}

export function idlePose(seconds, id, reducedMotion = false) {
    const phase = seconds * Math.PI * 2 / 3.2 + id * 1.71;
    const breath = Math.sin(phase), wind = Math.sin(phase * .77 + .8);
    const amount = reducedMotion ? .45 : 1;
    return {
        scaleX: 1 - breath * .006 * amount,
        scaleY: 1 + breath * .016 * amount,
        lift: (breath + 1) * .55 * amount,
        cape: wind * .045 * amount,
        capeWidth: 1 + wind * .025 * amount,
        nod: Math.sin(phase * .5) * .014 * amount
    };
}

export function headTracking(hero, target, previous, dt) {
    const facingRight = target ? target.x >= hero.x : previous.facingRight;
    let desired = 0;
    if (target) {
        const pitch = Math.atan2(target.y - (hero.y - 42), Math.abs(target.x - hero.x) + 85);
        desired = Math.max(-.21, Math.min(.21, pitch)) * (facingRight ? 1 : -1);
    }
    return {
        facingRight,
        angle: previous.angle + (desired - previous.angle) * (1 - Math.exp(-Math.max(0, dt) * 9))
    };
}

function polygon(context, points) {
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.closePath();
    context.fill();
}

export function createHeroRigTextures(scene, sourceKey) {
    const source = scene.textures.get(sourceKey).getSourceImage();
    const { width, height } = HERO_RIG;
    const make = (key, frame, paint) => {
        if (scene.textures.exists(key)) return key;
        const texture = scene.textures.createCanvas(key, width, height);
        const context = texture.getContext();
        context.drawImage(source, frame % 2 * width, Math.floor(frame / 2) * height, width, height, 0, 0, width, height);
        paint(context);
        texture.refresh();
        return key;
    };
    const bodies = [], heads = [];
    for (let frame = 0; frame < 4; frame++) {
        bodies.push(make(`hyperion-rig-body-${frame}`, frame, context => {
            context.globalCompositeOperation = 'destination-out';
            polygon(context, HEADS[frame].outline);
            if (frame === 0) polygon(context, CAPE.outline);
            // Continue the illustrated shoulder beneath hair that moves away.
            // This reuses armor pixels, so head motion cannot expose a green gap.
            context.globalCompositeOperation = 'destination-over';
            const shoulder = [
                [210, 243, 36, 17, 200, 210, 65, 48],
                [194, 263, 40, 16, 177, 234, 74, 47],
                [240, 244, 40, 14, 191, 206, 87, 49],
                [211, 239, 39, 16, 190, 207, 77, 49]
            ][frame];
            const [sx, sy, sw, sh, x, y, w, h] = shoulder;
            context.save();
            context.beginPath();
            context.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
            context.clip();
            context.drawImage(source, frame % 2 * width + sx, Math.floor(frame / 2) * height + sy, sw, sh, x, y, w, h);
            context.restore();
            context.globalCompositeOperation = 'source-over';
        }));
        heads.push(make(`hyperion-rig-head-${frame}`, frame, context => {
            context.globalCompositeOperation = 'destination-in';
            polygon(context, HEADS[frame].outline);
            context.globalCompositeOperation = 'source-over';
        }));
    }
    const cape = make('hyperion-rig-idle-cape', 0, context => {
        context.globalCompositeOperation = 'destination-in';
        polygon(context, CAPE.outline);
        context.globalCompositeOperation = 'destination-out';
        polygon(context, HEADS[0].outline);
        context.globalCompositeOperation = 'source-over';
    });
    return { bodies, heads, cape };
}

function attachedPoint(body, pivot) {
    const x = (pivot.x - HERO_RIG.footX) * body.displayWidth / HERO_RIG.width * (body.flipX ? -1 : 1);
    const y = (pivot.y - HERO_RIG.footY) * body.displayHeight / HERO_RIG.height;
    const c = Math.cos(body.rotation), s = Math.sin(body.rotation);
    return { x: body.x + x * c - y * s, y: body.y + x * s + y * c };
}

export function renderHeroRig(scene, hero, body, frame, idle, tracking) {
    const textures = scene.heroRigTextures;
    let rig = scene.heroArtRigs.get(hero.id);
    if (!rig) {
        rig = {
            head: scene.add.image(hero.x, hero.y, textures.heads[frame]).setDepth(11.2),
            cape: scene.add.image(hero.x, hero.y, textures.cape).setDepth(10.8)
        };
        scene.heroArtRigs.set(hero.id, rig);
    }
    body.setTexture(textures.bodies[frame]);
    const pivot = HEADS[frame].pivot, neck = attachedPoint(body, pivot);
    const headFlip = !tracking.facingRight;
    rig.head.setTexture(textures.heads[frame])
        .setOrigin(headFlip ? 1 - pivot.x / HERO_RIG.width : pivot.x / HERO_RIG.width, pivot.y / HERO_RIG.height)
        .setFlipX(headFlip).setDisplaySize(body.displayWidth, body.displayHeight)
        .setPosition(neck.x, neck.y)
        .setRotation(body.rotation + tracking.angle + idle.nod);
    rig.cape.setVisible(frame === 0);
    if (frame === 0) {
        const shoulder = attachedPoint(body, CAPE.pivot);
        rig.cape.setOrigin(body.flipX ? 1 - CAPE.pivot.x / HERO_RIG.width : CAPE.pivot.x / HERO_RIG.width, CAPE.pivot.y / HERO_RIG.height)
            .setFlipX(body.flipX).setDisplaySize(body.displayWidth * idle.capeWidth, body.displayHeight)
            .setPosition(shoulder.x, shoulder.y)
            .setRotation(body.rotation + idle.cape * (body.flipX ? -1 : 1));
    }
}
