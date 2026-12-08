"""Package generated dice masters as individual transparent game sprites.

Only cell cropping, transparent padding and resizing are applied. The game's
registry supplies names, IDs and rarities. Use --partial for the style pilot.
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'artwork/roster-sources/collectible'
OUT = ROOT / 'src/casino/assets/roster'
SHEETS = ['combat-01-10', 'elemental-11-20', 'dragon-21-30',
          'arcane-31-40', 'casino-41-50', 'control-51-60',
          'support-61-70', 'economy-71-80', 'nature-81-90', 'cosmic-91-100']
PILOT = {1: 0, 11: 1, 12: 2, 2: 3, 41: 4, 21: 5, 61: 6, 100: 7}
SIZE, ART_SIZE = 384, 348


def sheet(path):
    image = Image.open(path).convert('RGBA')
    assert image.getchannel('A').getextrema() == (0, 255), f'No true transparency: {path}'
    return image


def extract(image, slot, cols, rows):
    x, y = slot % cols, slot // cols
    bounds = (round(x * image.width / cols), round(y * image.height / rows),
              round((x + 1) * image.width / cols), round((y + 1) * image.height / rows))
    sprite = image.crop(bounds)
    box = sprite.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
    assert box and box[2] - box[0] > 50 and box[3] - box[1] > 50, f'Empty cell: {slot}'
    sprite = sprite.crop(box)
    sprite.thumbnail((ART_SIZE, ART_SIZE), Image.Resampling.LANCZOS)
    tile = Image.new('RGBA', (SIZE, SIZE))
    tile.alpha_composite(sprite, ((SIZE - sprite.width) // 2, (SIZE - sprite.height) // 2))
    return tile, bounds


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--partial', action='store_true')
    parser.add_argument('--starter-only', action='store_true')
    args = parser.parse_args()
    starter_path = SOURCE / 'starter-fire.png'
    if starter_path.exists():
        starter, bounds = extract(sheet(starter_path), 0, 1, 1)
        starter.save(OUT.parent / 'starter-fire.webp', 'WEBP', quality=92, method=4, exact=True)
        if args.starter_only:
            print('Exported Fire starter to match the collectible roster.')
            return
    registry = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import {ROSTER_100} from './src/casino/roster100.js';console.log(JSON.stringify(ROSTER_100))"
    ], cwd=ROOT, text=True, encoding='utf-8'))
    OUT.mkdir(parents=True, exist_ok=True)
    pilot = sheet(SOURCE / 'representatives.png')
    manifest, cache = [], {}
    for die in registry:
        number = die['number']
        filename = SHEETS[(number - 1) // 10] + '.png'
        cell, cols, rows = (number - 1) % 10, 5, 2
        if number in PILOT:
            filename, cell, cols, rows = 'representatives.png', PILOT[number], 4, 2
        path = SOURCE / filename
        if not path.exists() and args.partial:
            continue
        if filename not in cache:
            cache[filename] = pilot if filename == 'representatives.png' else sheet(path)
        tile, bounds = extract(cache[filename], cell, cols, rows)
        output = OUT / f'{number:03}.webp'
        tile.save(output, 'WEBP', quality=92, method=4, exact=True)
        manifest.append({'number': number, 'id': die['id'], 'name': die['name'],
                         'rarity': die['rarity'], 'file': output.name,
                         'source': filename, 'sourceCell': cell, 'sourceBounds': bounds,
                         'width': SIZE, 'height': SIZE,
                         'alphaBounds': tile.getchannel('A').getbbox(),
                         'sha256': hashlib.sha256(output.read_bytes()).hexdigest(),
                         'transparent': True, 'artDirection': 'collectible-toy-v1'})
        if number % 10 == 0:
            print(f'Packed through {number:03}: {die["name"]}', flush=True)
    assert args.partial or len(manifest) == 100
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    contact = Image.new('RGB', (1440, 1580), '#1b1b29')
    draw = ImageDraw.Draw(contact)
    for die in registry:
        number = die['number']
        art = Image.open(OUT / f'{number:03}.webp').convert('RGBA')
        art.thumbnail((124, 124), Image.Resampling.LANCZOS)
        x, y = (number - 1) % 10 * 144, (number - 1) // 10 * 158
        contact.paste(art, (x + (144 - art.width) // 2, y), art)
        draw.text((x + 6, y + 127), f'{number:03} {die["name"]}', fill='white', font=ImageFont.load_default())
    contact.save(ROOT / 'artwork/dice-roster-contact-sheet.png')
    print(f'Exported {len(manifest)} illustrated dice; registry, transparency and mapping validated.')


if __name__ == '__main__':
    main()
