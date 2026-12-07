"""Regenerate the four new casino dice in a transparent 2x2 PNG atlas."""
from pathlib import Path
from PIL import Image, ImageDraw

S = 2
CELL = 440
NAVY = (8, 13, 49, 255)
LOOKS = [((11, 208, 202), (8, 145, 170)), ((255, 184, 69), (233, 105, 51)),
         ((164, 113, 252), (96, 62, 218)), ((252, 87, 137), (199, 45, 100))]


def box(values):
    return tuple(round(v * S) for v in values)


def point(x, y):
    return (round(x * S), round(y * S))


def card(colors):
    img = Image.new('RGBA', (CELL * S, CELL * S))
    mask = Image.new('L', img.size)
    ImageDraw.Draw(mask).rounded_rectangle(box((31, 30, 409, 409)), radius=76 * S, fill=255)
    fill = Image.new('RGBA', img.size)
    fd = ImageDraw.Draw(fill)
    for y in range(30 * S, 411 * S):
        t = (y / S - 30) / 380
        color = tuple(round(a * (1 - t) + b * t) for a, b in zip(*colors)) + (255,)
        fd.line((0, y, CELL * S, y), fill=color)
    img.paste(fill, (0, 0), mask)
    d = ImageDraw.Draw(img, 'RGBA')
    d.rounded_rectangle(box((31, 30, 409, 409)), radius=76 * S, outline=NAVY, width=14 * S)
    d.arc(box((56, 51, 185, 165)), 181, 275, fill=(255, 255, 255, 180), width=11 * S)
    for x, y in ((101, 100), (339, 100), (101, 343), (339, 343)):
        d.ellipse(box((x - 20, y - 20, x + 20, y + 20)), fill=(255, 247, 221, 245))
    return img


def symbol(img, index):
    d = ImageDraw.Draw(img, 'RGBA')
    white = (255, 250, 238, 255)
    if index == 0:
        d.arc(box((137, 156, 303, 323)), 0, 180, fill=white, width=37 * S)
        for x in (137, 303):
            d.line([point(x, 147), point(x, 240)], fill=white, width=37 * S)
            d.rounded_rectangle(box((x - 23, 136, x + 23, 169)), radius=8 * S, fill=(255, 103, 107, 255))
        d.ellipse(box((200, 257, 240, 297)), fill=(213, 251, 255, 255))
    elif index == 1:
        d.polygon([point(220, 115), point(335, 218), point(220, 327), point(105, 218)], fill=(255, 247, 214, 255))
        d.line([point(220, 116), point(188, 207), point(243, 215), point(194, 327)], fill=(128, 73, 57, 255), width=10 * S, joint='curve')
        d.line([point(188, 207), point(118, 200)], fill=(128, 73, 57, 255), width=8 * S)
        d.line([point(243, 215), point(324, 222)], fill=(128, 73, 57, 255), width=8 * S)
    elif index == 2:
        for radius, width in ((106, 20), (70, 17)):
            d.ellipse(box((220 - radius, 220 - radius, 220 + radius, 220 + radius)), outline=white, width=width * S)
        d.polygon([point(201, 178), point(264, 220), point(201, 262)], fill=(131, 244, 255, 255))
    else:
        colors = [(255, 232, 112, 255), (105, 246, 217, 255), (255, 244, 239, 255), (94, 152, 253, 255)]
        for part, color in enumerate(colors):
            d.pieslice(box((112, 112, 328, 328)), -90 + part * 90, part * 90, fill=color)
        d.ellipse(box((112, 112, 328, 328)), outline=NAVY, width=13 * S)
        d.ellipse(box((195, 195, 245, 245)), fill=NAVY)
        d.polygon([point(207, 175), point(273, 210), point(207, 245)], fill=white)


atlas = Image.new('RGBA', (CELL * S * 2, CELL * S * 2))
for i, colors in enumerate(LOOKS):
    face = card(colors)
    symbol(face, i)
    atlas.alpha_composite(face, ((i % 2) * CELL * S, (i // 2) * CELL * S))
atlas = atlas.resize((CELL * 2, CELL * 2), Image.Resampling.LANCZOS)
destination = Path(__file__).with_name('assets') / 'dice-extra-atlas.png'
atlas.save(destination, optimize=True)
print(destination)
