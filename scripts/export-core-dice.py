"""Prepare the generated master and a matching rim tint mask for the game."""
from pathlib import Path
from PIL import Image, ImageChops

root = Path(__file__).resolve().parent.parent
master = Image.open(root / 'artwork/core-dice/shared-body.png').convert('RGBA')
bounds = master.getchannel('A').getbbox()
sprite = master.crop(bounds)
sprite.thumbnail((484, 484), Image.Resampling.LANCZOS)
canvas = Image.new('RGBA', (512, 512))
canvas.alpha_composite(sprite, ((512 - sprite.width) // 2, (512 - sprite.height) // 2))

# Extract the connected blank white face from the generated artwork. Keeping
# this separate lets the game tint the illustrated rim while retaining its
# original shading and the white face. This is not a replacement drawing.
face = Image.new('L', canvas.size)
source = canvas.load()
visited = set()
pending = [(256, 256)]
while pending:
    x, y = pending.pop()
    if (x, y) in visited or not (0 <= x < 512 and 0 <= y < 512):
        continue
    visited.add((x, y))
    r, g, b, a = source[x, y]
    if a < 250 or min(r, g, b) < 232:
        continue
    face.putpixel((x, y), 255)
    pending.extend(((x-1, y), (x+1, y), (x, y-1), (x, y+1)))
rim = canvas.copy()
rim.putalpha(ImageChops.subtract(canvas.getchannel('A'), face))
assert rim.getpixel((256, 256))[3] == 0, 'The center must stay white under tinting'
assert face.getbbox() is not None, 'Generated master must have a connected white face'
target = root / 'src/casino/assets/core'
canvas.save(target / 'shared-body.webp', quality=92, method=6)
rim.save(target / 'shared-rim.webp', quality=92, method=6)
print('Exported illustrated body and rim, 512px RGBA')
