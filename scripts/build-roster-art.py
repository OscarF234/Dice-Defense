"""Cut the flat cartoon dice sheets into optimized individual WebP sprites.

The source sheets are in artwork/roster-sources/flat.
Requires Pillow: python -m pip install Pillow
"""

from pathlib import Path
import sys

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "artwork" / "roster-sources" / "flat"
OUTPUT = ROOT / "src" / "casino" / "assets" / "roster"
OUTPUT.mkdir(parents=True, exist_ok=True)

SHEETS = [
    ("combat-01-10.png", 1, 5, 2),
    ("elemental-11-20.png", 11, 5, 2),
    ("dragon-21-30.png", 21, 5, 2),
    ("arcane-31-40.png", 31, 5, 2),
    ("casino-41-50.png", 41, 5, 2),
    ("control-51-60.png", 51, 5, 2),
    ("support-61-70.png", 61, 5, 2),
    ("economy-71-80.png", 71, 5, 2),
    ("nature-81-90.png", 81, 5, 2),
    ("cosmic-91-100.png", 91, 5, 2),
]


def save_sprite(number, image, stretch=False):
    image = image.convert("RGBA")
    image = (image.resize((320, 320), Image.Resampling.LANCZOS) if stretch
             else ImageOps.contain(image, (320, 320), Image.Resampling.LANCZOS))
    square = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
    square.alpha_composite(image, ((320 - image.width) // 2, (320 - image.height) // 2))
    square.save(OUTPUT / f"{number:03}.webp", "WEBP", quality=88, method=6)


for name, first, columns, rows in SHEETS:
    if len(sys.argv) > 1 and sys.argv[1] not in name:
        continue
    with Image.open(SOURCES / name) as source:
        for index in range(columns * rows):
            number = first + index
            x, y = index % columns, index // columns
            # The elemental sheet rendered with a narrower canvas and uneven
            # column widths. Its visible tile borders provide the crop edges.
            elemental = name.startswith("elemental")
            bounds = ([0, 418, 756, 1083, 1419, source.width] if y == 0
                      else [0, 387, 723, 1060, 1407, source.width]) if elemental else None
            left = (bounds[x] if elemental else round(x * source.width / columns)) + 2
            top = round(y * source.height / rows) + 2
            right = (bounds[x + 1] if elemental else round((x + 1) * source.width / columns)) - 2
            bottom = round((y + 1) * source.height / rows) - 2
            save_sprite(number, source.crop((left, top, right, bottom)), elemental)

# The new Flame die uses stacked flames so it remains distinct from the
# original single-flame starter die.
with Image.open(SOURCES / "flame-11.png") as source:
    save_sprite(11, source)

sprites = list(OUTPUT.glob("[0-9][0-9][0-9].webp"))
assert len(sprites) == 100, f"Expected 100 sprites, found {len(sprites)}"
print(f"Exported {len(sprites)} dice sprites ({sum(p.stat().st_size for p in sprites) / 1048576:.1f} MiB)")
