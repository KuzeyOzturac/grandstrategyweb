# Verification

2026-11-25 local results:

- `npm run check`: passed.
- `npm run build`: passed.
- `npm run test:e2e`: 1 browser test passed (country search, region selection, ownership display).
- Data audit: 4,596 regions, 4,596 unique IDs, 251 owner codes, and all 177 world country codes represented in the ADM1 source. Seven unnamed source areas are labeled “Unspecified area.”

The browser test does not verify every boundary or geopolitical dispute. Ownership is copied from Natural Earth's ADM1 `adm0_a3` field.

CI adjustment: the original Playwright 1.56.1 installer failed on GitHub's Ubuntu 26.04 runner before running tests. Updated Playwright to 1.65.1; the full local verification passed again.

2026-11-25 zoom fix: `npm run check`, `npm run build`, and `npm run test:e2e` passed locally (2 browser tests). The zoom test checks that Ontario and Shaviyani Atoll remain local shapes when state borders appear. A browser screenshot of the zoomed map was inspected.

Cache follow-up, 2026-11-25: GitHub Pages served the old JSON at its original URL while a cache-busting request returned the corrected file with an exact SHA-256 match. Versioned the state request and reran typecheck, build, and both browser tests successfully.

2026-11-30 historical atlas implementation: `npm run check` and `npm run build` passed. The browser suite passed 8 scenarios: source-year fallback and pan/zoom continuity; country and province details; 2025 ACS full, partial, and no-data coverage; country click, on-demand flag load and failed flag; selection persistence/clearing across snapshots; province click; and phone, tablet, and desktop layouts with chart values. Local screenshots at 390×844, 768×1024, and 1440×960 plus 1914 and 1939 maps were inspected. Historical geometry audit found no polygons with world-height complement fills after filtering degenerate source features. No hosted deployment verification has been performed yet.
