"""Package the three illustrated 4x3 source sheets as transparent game sprites.

Run without arguments to rebuild from artwork/enemy-sources. Optional three
source paths copy newly generated sheets into that directory before packing.
Only crops, padding, and image resizing are applied; generated alpha is retained.
"""
import argparse
import json
import shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / 'artwork' / 'enemy-sources'
OUTPUT = ROOT / 'src' / 'casino' / 'assets' / 'enemies'
IDS = '''chipling rushToken cardSwarm ironChip barrierDie regrowthSlime wingedJoker splitterDie
stunImp timeThief hexWitch grandJester glitchGremlin silencePhantom fogSprite shuffleKnight
jammerGolem nullifier mirrorPhantom corruptionWisp darkMedic shieldCroupier ringmaster royalGuardian
reanimator cardMagician ghostCard aceAssassin chaosOrb fortuneBeast madJester pitBoss
queenSpades rouletteTitan fortuneDragon houseKing'''.split()
NAMES = ['01-basic', '02-disruptors', '03-advanced-bosses']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sources', nargs='*', type=Path)
    args = parser.parse_args()
    if args.sources and len(args.sources) != 3:
        parser.error('Provide exactly three source sheets, or none.')
    SOURCES.mkdir(parents=True, exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, source in zip(NAMES, args.sources):
        shutil.copyfile(source, SOURCES / f'{name}.png')
    manifest = []
    for group, name in enumerate(NAMES):
        sheet = Image.open(SOURCES / f'{name}.png').convert('RGBA')
        assert sheet.getchannel('A').getextrema() == (0, 255), 'Source must retain real transparency'
        for slot in range(12):
            col, row = slot % 4, slot // 4
            bounds = (round(col * sheet.width / 4), round(row * sheet.height / 3),
                      round((col + 1) * sheet.width / 4), round((row + 1) * sheet.height / 3))
            sprite = sheet.crop(bounds)
            # Trim empty outside space, then reserve a consistent transparent margin.
            box = sprite.getchannel('A').point(lambda value: 255 if value > 12 else 0).getbbox()
            if box:
                sprite = sprite.crop(box)
            sprite.thumbnail((344, 344), Image.Resampling.LANCZOS)
            tile = Image.new('RGBA', (384, 384))
            tile.alpha_composite(sprite, ((384 - sprite.width) // 2, (384 - sprite.height) // 2))
            enemy_id = IDS[group * 12 + slot]
            tile.save(OUTPUT / f'{enemy_id}.webp', 'WEBP', quality=90, method=3)
            manifest.append({'id': enemy_id, 'source': f'{name}.png', 'cell': slot,
                             'width': 384, 'height': 384, 'transparent': True})
    (OUTPUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(f'Packed {len(manifest)} transparent illustrated enemies into {OUTPUT}')


if __name__ == '__main__':
    main()
