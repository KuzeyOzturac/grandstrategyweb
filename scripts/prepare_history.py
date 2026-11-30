"""Build historical world snapshots from pinned historical-basemaps GeoJSON.

Requires shapely. Historical data is GPL-3.0; see public/data/history/LICENSE.
"""
import hashlib
import json
import re
import urllib.request
from pathlib import Path
from shapely.geometry import shape, mapping
from shapely import orient_polygons

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/data/history'
OUT.mkdir(parents=True, exist_ok=True)
COMMIT = '4b5039e50d8d2464b065bd76ad6086cd4597108d'
YEARS = [1900, 1914, 1920, 1930, 1938, 1945, 1960, 1994, 2000, 2010]
BASE = f'https://raw.githubusercontent.com/aourednik/historical-basemaps/{COMMIT}'
current = json.loads((ROOT / 'public/data/world.json').read_text())['features']
current_names = {re.sub(r'[^a-z0-9]+', '', f['properties']['name'].lower()): f['id'] for f in current}
current_names.update({'unitedstates': 'USA', 'unitedkingdom': 'GBR', 'russia': 'RUS', 'iran': 'IRN'})

def round_coords(value):
    if isinstance(value, (float, int)):
        return round(value, 6)
    return [round_coords(part) for part in value]

manifest = []
for year in YEARS:
    url = f'{BASE}/geojson/world_{year}.geojson'
    raw = urllib.request.urlopen(url).read()
    source = json.loads(raw)['features']
    features = []
    seen = {}
    skipped = []
    for feature in source:
        props = feature['properties']
        name = (props.get('NAME') or props.get('ABBREVN') or 'Unnamed territory').strip()
        key = re.sub(r'[^a-z0-9]+', '', name.lower())
        stable_id = current_names.get(key, f'hist:{key}')
        geometry = orient_polygons(shape(feature['geometry']).simplify(.05, preserve_topology=True), exterior_cw=True)
        # Some source features are near-zero-area lines (not usable borders).
        if geometry.is_empty or geometry.area < 1e-6:
            skipped.append(name)
            continue
        seen[stable_id] = seen.get(stable_id, 0) + 1
        if seen[stable_id] > 1:
            stable_id += f':{seen[stable_id]}'
        features.append({'type': 'Feature', 'id': stable_id,
                         'properties': {'name': name, 'subject': props.get('SUBJECTO'), 'partOf': props.get('PARTOF')},
                         'geometry': {'type': geometry.geom_type, 'coordinates': round_coords(mapping(geometry)['coordinates'])}})
    output = OUT / f'{year}.json'
    output.write_text(json.dumps({'type': 'FeatureCollection', 'features': features}, ensure_ascii=False, separators=(',', ':')))
    manifest.append({'year': year, 'label': f'{year} source snapshot (day unspecified)', 'file': f'history/{year}.json',
                     'source': url, 'sourceSha256': hashlib.sha256(raw).hexdigest(),
                     'features': len(features), 'skippedDegenerate': skipped, 'license': 'GPL-3.0'})
    print(year, len(features), output.stat().st_size)
(OUT / 'manifest.json').write_text(json.dumps({'provider': 'historical-basemaps', 'retrieved': '2026-11-30', 'commit': COMMIT,
    'license': 'GPL-3.0', 'licenseUrl': f'{BASE}/LICENSE', 'snapshots': manifest}, indent=2))
(OUT / 'LICENSE').write_bytes(urllib.request.urlopen(f'{BASE}/LICENSE').read())
