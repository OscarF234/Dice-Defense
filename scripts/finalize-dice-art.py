"""Wire only validated, individual exports for the current active registry."""
from pathlib import Path
import json
import re

root = Path(__file__).resolve().parents[1]
guide = root / 'artwork/core-dice/v7/style.json'
style = json.loads(guide.read_text(encoding='utf-8'))
style['composition']['pips'] = 'Dynamic classic 1-6 face arrangements over a softened central emblem. Ordinary levels stay separate.'
style['presentation'] = {
    'configuration': 'src/casino/artifactPresentation.js',
    'faceTreatment': 'Shared pale radial veil fades the emblem while leaving the generated ornamental frame vivid.',
    'pipLayout': 'Classic one-to-six arrangements over the face, in the die color with contrasting rims.',
    'userRevision': 'Approved generated artwork; requested more faded middles and dots on top.',
    'promptHistory': 'Original prompts reserved a bottom rail; runtime presentation supersedes that initial pip placement.'
}
guide.write_text(json.dumps(style, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

roster = (root / 'src/casino/coreRoster.js').read_text(encoding='utf-8')
names = ['fire'] + re.findall(r"'([^']+)'", roster.split('export const CORE_DICE_NAMES = [',1)[1].split('];',1)[0])
rows = []
for name in names:
    slug = name.lower().replace(' ', '-')
    asset = root / f'src/casino/assets/core/units/v7/{slug}.webp'
    source = root / f'artwork/core-dice/v7/{slug}.png'
    if not asset.exists() or not source.exists():
        raise ValueError(f'Artwork missing: {slug}; run export after generation completes')
    key = 'hyperion' if slug == 'fire' else f'roster-{slug}'
    rows.append(f"    '{key}': new URL('./assets/core/units/v7/{slug}.webp', import.meta.url).href,")
target = root / 'src/casino/coreArt.js'
code = target.read_text(encoding='utf-8')
code = re.sub(r'export const FINISHED_DICE_ART = \{.*?\n\};',
    'export const FINISHED_DICE_ART = {\n'+'\n'.join(rows)+'\n};', code, flags=re.S)
target.write_text(code, encoding='utf-8')
print(f'Wired {len(rows)} original illustrated dice without changing registry IDs.')
