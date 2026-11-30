# Timeline and data coverage

## Boundaries

| Displayed source years | Source and date | License | Coverage and gaps |
| --- | --- | --- | --- |
| 1900, 1914, 1920, 1930, 1938, 1945, 1960, 1994, 2000, 2010 | [historical-basemaps](https://github.com/aourednik/historical-basemaps), pinned at `4b5039e50d8d2464b065bd76ad6086cd4597108d` | GPL-3.0; full license in `public/data/history/LICENSE` | Global country, empire, colony, and territory polygons. Each file is a year snapshot; the source does not provide an exact day. See `public/data/history/manifest.json` for source URL, SHA-256, feature count, and omitted degenerate features by year. |
| 2026 atlas edition | [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 110m ADM0 and 10m ADM1, retrieved 2026-10-16 | Public domain | 177 countries in the overview and 4,596 first-level regions. The source is contemporary, not a precise 2026-01-01 political snapshot. |

The historical geometry was simplified by 0.05 degrees and oriented for D3 Geo. Near-zero-area source features were excluded because they render as the complement of the world. The manifest names each exclusion. The source calls its maps a work in progress; borders and polity labels can be incomplete or disputed. The atlas neither interpolates boundaries nor fills historical gaps with contemporary shapes. Historical snapshots have no matching ADM1 layer, so subdivision borders are hidden. In particular, 1939 shows the 1938 source snapshot; 1991 shows 1960; 2025 shows 2010. The chosen year and actual source year are always visible.

The GPL permits redistribution on GitHub Pages when the license and source are supplied. The generated historical files remain under GPL-3.0. App code and Natural Earth data retain their separate licenses.

## Flags

Contemporary flags are remote HTTPS SVG images from [flagcdn.io](https://flagcdn.io/docs/), which documents direct image URLs and credits its MIT-licensed flag-icons source. URLs are derived from Natural Earth's ISO A2 codes and stored in `flags-2026.json`; no flag image bytes are committed or bundled. Only the open details panel loads an image. Historical flags have not been individually verified, so historical details show the polity name without a flag. Missing or failed images also leave the name visible. Current flag assignments reflect the contemporary source and can differ for disputed territories.

## Demographics

The atlas uses [2025 ACS 1-year detailed tables](https://www2.census.gov/programs-surveys/acs/summary_file/2025/table-based-SF/data/1YRData/) and [official table labels](https://api.census.gov/data/2025/acs/acs1.html), gathered from public Census files. The survey period is 2025, not 2026. `scripts/prepare_demographics.py` maps Census state GEO_IDs to Natural Earth ADM1 IDs through their source FIPS codes, then ships a static 149 KB JSON file. No Census API key or runtime request is needed. Census data is U.S. federal public data; the UI includes the Census API non-endorsement notice because its metadata was used. See the [Census API terms](https://www.census.gov/data/developers/about/terms-of-service.html).

The data covers the 50 U.S. states, District of Columbia, and Puerto Rico for the 2026 map. Topics, when present, are: population, sex, published age bands and median age, households and families, birthplace and nativity, race, Hispanic or Latino origin, selected home languages, selected multiple-response ancestries, educational attainment, employment, household income, poverty, housing tenure, median owner-occupied value, and median gross rent. Puerto Rico has a subset of the tables and therefore a partial profile. No census profile is attached to historical snapshots or other countries. The ACS does not provide religion in these tables; none is inferred from ancestry, language, or race. Age-band totals sum the male and female counts in the same published B01001 category; no age-band boundaries are interpolated. Immigration flow and religion are not available in these selected tables.

Pie charts use only complete mutually exclusive sets. Bars show selected or overlapping categories with exact counts and clear universe notes. Figures keep published units. The topic list is filtered by available numeric values, and no matching record displays “Demographic data unavailable.”
