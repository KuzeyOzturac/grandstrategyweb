# World Atlas

Read README.md and docs/HISTORICAL_ATLAS.md before changing data or the map UI.

- Keep source boundaries and ownership; do not infer ownership from geometry, names, or former gameplay state.
- Historical snapshots must be sourced and dated. Label fallback source years; never interpolate borders.
- Historical data is GPL-3.0 and must retain its source manifest and license. Contemporary Natural Earth data is public domain.
- Bundle map and Census data for GitHub Pages. The only permitted runtime external requests are HTTPS flag images when details are open; keep image files out of the repo and build.
- GitHub Pages uses `/grandstrategyweb/` as the base path.
- Before shipping, run `npm run check`, `npm run build`, and `npm run test:e2e`. Record actual results in docs/VERIFICATION.md and status in docs/STATUS.md.
