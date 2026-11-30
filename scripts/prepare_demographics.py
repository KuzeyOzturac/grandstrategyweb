"""Build 2025 ACS state profiles from public table-based summary files.

Uses state GEO_IDs and official Census variable labels. No API key or runtime API calls.
"""
import csv
import json
import urllib.request
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/data/demographics-2025.json'
ADMIN = ROOT.parent / 'admin1.geojson'
if not ADMIN.exists():
 ADMIN.write_bytes(urllib.request.urlopen('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson').read())
BASE = 'https://www2.census.gov/programs-surveys/acs/summary_file/2025/table-based-SF/data/1YRData'
META = 'https://api.census.gov/data/2025/acs/acs1/groups'
TABLES = {
 'B01003': [1], 'B01002': [1], 'B01001': list(range(1, 50)),
 'B11001': [1,2,7,8], 'B05002': [1,2,13,14,21],
 'B16001': [1,2,3,6,9,12,15,18,24,27],
 'B02001': [1,2,3,4,5,6,7,8], 'B03002': [1,2,12],
 'B15003': [1,15,16,17,18,19,20,21,22,23],
 'B23025': [1,2,4,5,6,7], 'B19013': [1],
 'B17001': [1,2,17,31], 'B25001': [1], 'B25003': [1,2,3],
 'B25077': [1], 'B25064': [1], 'B04006': [1,5,36,42,49,51,61],
}

def var(table, number): return f'{table}_{number:03d}E'
def col(table, number): return f'{table}_E{number:03d}'

source = json.loads(ADMIN.read_text())['features']
regions = {}
for feature in source:
 p = feature['properties']; code = p.get('fips') or ''
 if p.get('adm0_a3') == 'USA' and code.startswith('US') and code[2:].isdigit():
  regions[code[2:]] = p['adm1_code']
regions['72'] = 'PRI-5260'
records = {region: {} for region in regions.values()}
labels = {}
def download(url):
 for attempt in range(5):
  try:
   return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'WorldAtlas/1.0'}), timeout=30).read()
  except Exception:
   if attempt == 4: raise
   time.sleep(2 * (attempt + 1))

for table, numbers in TABLES.items():
 url = f'{BASE}/acsdt1y2025-{table.lower()}.dat'
 rows = list(csv.DictReader(download(url).decode().splitlines(), delimiter='|'))
 metadata = json.loads(download(f'{META}/{table}.json'))['variables']
 for number in numbers:
  key = var(table, number)
  labels[key] = metadata[key]['label'].removeprefix('Estimate!!')
 for row in rows:
  geoid = row['GEO_ID']
  if not geoid.startswith('0400000US'): continue
  region = regions.get(geoid.removeprefix('0400000US'))
  if not region: continue
  for number in numbers:
   raw = row.get(col(table, number), '')
   if raw and raw not in ('-555555555', '-666666666', '-888888888', '-999999999', 'null'):
    try: records[region][var(table, number)] = float(raw) if '.' in raw else int(raw)
    except ValueError: pass
 print(table, len(rows))

for region in records.values():
 for number in range(3, 26):
  male, female = region.get(var('B01001', number)), region.get(var('B01001', number + 24))
  if male is not None and female is not None:
   region[f'AGE_{number:03d}'] = male + female
   labels[f'AGE_{number:03d}'] = labels[var('B01001', number)].split('!!')[-1]

TOPICS = [
 {'id':'sex','title':'Sex','kind':'pie','universe':'Total population','items':['B01001_002E','B01001_026E']},
 {'id':'age','title':'Age','kind':'bar','universe':'Total population; each published age band sums male and female ACS cells','items':[f'AGE_{n:03d}' for n in range(3,26)],'extra':['B01002_001E']},
 {'id':'households','title':'Households and families','kind':'pie','universe':'Total households','items':['B11001_002E','B11001_007E'], 'extra':['B11001_001E','B11001_008E']},
 {'id':'nativity','title':'Birthplace and immigration','kind':'pie','universe':'Total population','items':['B05002_002E','B05002_013E'], 'extra':['B05002_014E','B05002_021E']},
 {'id':'race','title':'Race','kind':'pie','universe':'Total population; race alone categories and two or more races','items':['B02001_002E','B02001_003E','B02001_004E','B02001_005E','B02001_006E','B02001_007E','B02001_008E']},
 {'id':'ethnicity','title':'Hispanic or Latino origin','kind':'pie','universe':'Total population; any race','items':['B03002_002E','B03002_012E']},
 {'id':'language','title':'Language spoken at home','kind':'bar','universe':'Population 5 years and over; selected languages, not exhaustive','items':['B16001_002E','B16001_003E','B16001_006E','B16001_009E','B16001_012E','B16001_015E','B16001_018E','B16001_024E','B16001_027E']},
 {'id':'ancestry','title':'Ancestry','kind':'bar','universe':'Total population; selected multiple-response ancestry categories, not additive','items':['B04006_005E','B04006_036E','B04006_042E','B04006_049E','B04006_051E','B04006_061E']},
 {'id':'education','title':'Educational attainment','kind':'bar','universe':'Population 25 years and over; selected categories, not exhaustive','items':['B15003_015E','B15003_016E','B15003_017E','B15003_018E','B15003_019E','B15003_020E','B15003_021E','B15003_022E','B15003_023E']},
 {'id':'employment','title':'Employment','kind':'bar','universe':'Population 16 years and over; categories have different denominators','items':['B23025_002E','B23025_004E','B23025_005E','B23025_006E','B23025_007E']},
 {'id':'income','title':'Income and poverty','kind':'figures','universe':'Median household income in 2025 inflation-adjusted dollars; poverty count is people with status determined','items':['B19013_001E','B17001_002E','B17001_001E']},
 {'id':'housing','title':'Housing','kind':'pie','universe':'Occupied housing units','items':['B25003_002E','B25003_003E'],'extra':['B25001_001E','B25077_001E','B25064_001E']},
]

OUT.write_text(json.dumps({'year':2025, 'retrieved':'2026-11-30', 'source':BASE, 'license':'U.S. federal government public data',
 'notice':'This product uses the Census Bureau Data API metadata but is not endorsed or certified by the Census Bureau.',
 'labels':labels, 'topics':TOPICS, 'regions':records}, ensure_ascii=False, separators=(',',':')))
print('records',sum(bool(v) for v in records.values()),'bytes',OUT.stat().st_size)
