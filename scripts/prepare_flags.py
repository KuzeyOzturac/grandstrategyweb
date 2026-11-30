"""Map Natural Earth ADM0 IDs to current MIT-licensed flagcdn.io image URLs."""
import json
import urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT.parent/'current-world-source.geojson'
if not SOURCE.exists():
 SOURCE.write_bytes(urllib.request.urlopen('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson').read())
source=json.loads(SOURCE.read_text())['features']
flags={}
for feature in source:
 p=feature['properties']; code=(p.get('ISO_A2') or '').lower()
 if len(code)==2 and code.isalpha() and code!='-99':
  flags[p['ADM0_A3']]=f'https://flagcdn.io/flags/4x3/{code}.svg'
(ROOT/'public/data/flags-2026.json').write_text(json.dumps(flags,sort_keys=True,indent=2))
print(len(flags))
