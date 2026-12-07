# Mythbound character art direction

Hyperion is the reference design for playable gods. The actual Cosmic Corporation v2 product PNGs at `C:/dev/IdleEmpire/IdleEmpire/art/source/products-v2/` were inspected before generation: `apple.png`, `golden-apple.png`, `action-figure.png`, and `crystal-dragon-fruit.png`. Its `art/PRODUCT_ART_SPEC.md` and `art/product-art-prompt-guidance-v2.json` describe the collection's shared art rules. The apple and golden apple supplied the contour and gold material reference; the action figure supplied the simplified fantasy silhouette. Cosmic's product collection does not contain a Hyperion character reference, so the human proportions are an adaptation of that observed style.

## Shared visual rules

- **Silhouette:** one strong outer contour and a few large interior shapes. Crown, armor symbol, cape, and hand pose should remain legible at 64 px. Give each god a distinct head shape, emblem, and one silhouette feature.
- **Proportions:** portraits show roughly waist-up; battlefield sprites show the whole figure with feet together near bottom center. Faces and shoulders are intentionally larger than realistic proportion so they survive downscaling.
- **Perspective:** slightly elevated three-quarter view for sprites, showing the top planes of headgear, shoulders, and boots. Portraits use a compatible three-quarter angle.
- **Contour:** consistent dark-navy outer line, about 10 px at a 1024 px source; thinner divisions inside. Avoid black sticker borders or fragmented sketch lines.
- **Shading and light:** 2–4 deliberate tones per material; one broad lower-right shadow, an upper-left light plane, and no more than one small strong highlight on each major material. Keep the background genuinely transparent. Ambient lighting, attack effects, and shadows belong in Phaser.
- **Detail:** broad armor plates and one large chest symbol. No tiny filigree, mesh texture, random sparks, excessive shine, or photorealistic material rendering. Saturation is vibrant with a restrained supporting palette.
- **Scale:** store high-resolution RGBA originals in `public/assets/heroes/<hero-id>/portrait.png` and `sprite.png`. Register paths, texture key, battlefield display height, and foot offset in `src/game/art/heroArt.js`. Hyperion's sprite displays at 90 world pixels tall; check new gods on all eight altars and at the smallest supported dock size.

## Hyperion design lock

Beardless tan adult face, swept ivory hair, seven-point golden solar crown, ivory and gold armor with one large sun badge, orange-red cape, gold boots, and a small orb held near one hand. The portrait and battlefield sprite share this design. The portrait emphasizes expression and breastplate; the sprite shortens lower-body proportions and exposes armor top planes for the game camera.

## Image generation prompts

The built-in imagegen tool was used with transparent output. The portrait used the Cosmic `apple.png`, `golden-apple.png`, and `action-figure.png` as style references. Its prompt was:

> Create Hyperion, the Greek Titan of heavenly light, as a polished 2D semi-flat cartoon character illustration in Cosmic Corporation's product art language. Waist-up three-quarter portrait, centered radiant seven-point solar crown, commanding calm beardless tan adult face, swept-back ivory-white hair, broad gold and ivory mythic cuirass with one large sun disk, orange-red cape, and one hand holding a small contained golden orb. Moderate consistent dark-navy outer contour; thinner interior lines; 2–4 clear tones per material; broad lower-right cel shadow and small upper-left ivory highlight. Warm yellow, amber, orange, and cream with deep warm shadows. Readable at 64 px, transparent RGBA, no card, ground, scenery, text, particles, photorealism, micro-detail, or glossy gradients.

The battlefield sprite was derived from that portrait, then refined with this final prompt using the previous sprite as an identity and style reference:

> Re-illustrate the same Hyperion from a clearly elevated three-quarter game camera about 35 degrees above the floor, looking down toward his face and shoulders; show the top surfaces of shoulder armor, crown, and boots. Preserve the beardless tan face, ivory hair, seven-spike sun crown, ivory-gold armor and chest sun badge, gold boots, orange-red cape, and tiny orb in his raised hand. Shorten the visible legs slightly for game perspective; show full body with boots together at bottom center for altar anchoring. Keep the crown and chest symbol readable at 80 px. Use Cosmic Corporation's consistent dark-navy contours, broad cel shading, upper-left controlled highlight and lower-right shadow. No painterly textures, 3D, micro-detail, floor, pedestal, frame, external halo, or particles. Genuine RGBA transparency.

Generate a new god's portrait from the same Cosmic references and this style lock, then derive its battlefield sprite from that approved portrait. Review both at full resolution and at in-game sizes before replacing the placeholder.
