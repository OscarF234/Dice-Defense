"""Asset-only readability sheet; never loaded as a game texture."""
from pathlib import Path
import json
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / 'src/casino/assets/core/manifest.json').read_text())
entries = [d for d in manifest['dice'] if d['status'] == 'illustrated-artifact-v7']
columns = 6
sheet = Image.new('RGB', (720, ((len(entries)+columns-1)//columns)*350+24), '#202e3d')
draw = ImageDraw.Draw(sheet)
for i, entry in enumerate(entries):
    col, row = i%columns, i//columns
    asset = Image.open(root / 'src/casino/assets/core' / entry['file']).convert('RGBA')
    assert asset.size == (512,512)
    bounds = asset.getchannel('A').getbbox()
    assert bounds and min(bounds[:2]) >= 19 and max(bounds[2:]) <= 493, entry['id']
    assert asset.getpixel((0,0))[3] == 0
    for size, top in [(110,28),(64,174),(48,274)]:
        small = asset.resize((size,size), Image.Resampling.LANCZOS)
        x = col*120 + (120-size)//2
        sheet.paste(small,(x,24+row*350+top),small)
    draw.text((col*120+8,24+row*350+145),entry['name'],fill='#f5ead4')
draw.text((8,4),'Base art: 110 / 64 / 48px. Face fade and pips checked in game.',fill='#d3e4f2')
dest = root / 'artwork/core-dice/reviews'
dest.mkdir(parents=True, exist_ok=True)
sheet.save(dest / 'v7-readability.png')
print(f'Validated {len(entries)} transparent single-sprite exports; readability sheet saved.')
