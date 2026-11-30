# World Atlas

A navigable world map with a 1900–2026 year slider, country and territory details, and contemporary state/province details. Historical maps use actual source snapshots with explicit fallback labels; no boundaries are interpolated. Contemporary U.S. states and Puerto Rico have 2025 ACS demographic profiles.

## Run and verify

```sh
npm ci
npm run dev
npm run check
npm run build
npm run test:e2e
```

The deployed site uses the `/grandstrategyweb/` base path. Data preparation scripts require Python and Shapely and fetch source files only at preparation time. The site serves bundled geometry and Census records; contemporary flag images load from a remote HTTPS URL only when details are opened.

See [data coverage and licenses](docs/HISTORICAL_ATLAS.md) for snapshot dates, geography, topics, provenance, and gaps. Historical map data is GPL-3.0 with its license included alongside the files. Natural Earth is public domain; current flags are remote MIT-licensed images. The app code is MIT-licensed. Map boundaries are approximate and do not express a position on disputed sovereignty.
