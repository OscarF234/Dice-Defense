"""Normalize generated transparent masters without changing their artwork."""
from pathlib import Path
from PIL import Image
from io import BytesIO
import hashlib
import json

root = Path(__file__).resolve().parents[1]
dest = root / 'src/casino/assets/core/units/v7'
dest.mkdir(parents=True, exist_ok=True)
stamp = dest / '.sources.json'
hashes = json.loads(stamp.read_text()) if stamp.exists() else {}
for source in sorted((root / 'artwork/core-dice/v7').glob('*.png')):
    output = dest / f'{source.stem}.webp'
    source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
    if output.exists() and output.stat().st_size and hashes.get(source.name) == source_hash:
        continue
    sprite = Image.open(source).convert('RGBA')
    if sprite.getchannel('A').getextrema()[0] != 0:
        raise ValueError(f'Sprite lacks transparent background: {source.name}')
    bounds = sprite.getchannel('A').getbbox()
    if not bounds:
        raise ValueError(f'Empty sprite: {source.name}')
    sprite = sprite.crop(bounds)
    sprite.thumbnail((472, 472), Image.Resampling.LANCZOS)
    result = Image.new('RGBA', (512, 512))
    result.alpha_composite(sprite, ((512-sprite.width)//2, (512-sprite.height)//2))
    encoded = BytesIO()
    result.save(encoded, 'WEBP', quality=92, method=4)
    pending = output.with_suffix('.webp.tmp')
    pending.write_bytes(encoded.getvalue())
    pending.replace(output)
    hashes[source.name] = source_hash
    print(f'{output.name}: {output.stat().st_size} bytes')
stamp.write_text(json.dumps(hashes, indent=2))
