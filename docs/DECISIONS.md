# Decisions

2026-11-30: Use historical-basemaps GPL-3.0 snapshots as discrete historical geometry. Pin the source commit and include its license and per-file checksums. Skip degenerate source features rather than fill missing history with present boundaries. Reuse stable country IDs when names match the current atlas.

2026-11-30: Use U.S. Census 2025 ACS 1-year detailed tables for contemporary U.S. states, DC, and Puerto Rico. Match source FIPS codes to Natural Earth ADM1 IDs. Keep published labels, period, and units; suppress incomplete pie charts. Load contemporary MIT-licensed flag images from flagcdn.io only in the open details panel. Historical flags remain absent pending individual verification.
