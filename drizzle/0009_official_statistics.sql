-- Separate verified public facts from fictional observations. Local opt-in only.
CREATE TABLE official_tourism_observations (
 id TEXT PRIMARY KEY, metric TEXT NOT NULL CHECK(metric='visa-applications'),
 period TEXT NOT NULL, region TEXT NOT NULL CHECK(region='national'), value INTEGER NOT NULL,
 denominator REAL, coverage REAL,
 source TEXT NOT NULL, definition TEXT NOT NULL, source_class TEXT NOT NULL DEFAULT 'official',
 synthetic INTEGER NOT NULL DEFAULT 0 CHECK(synthetic=0), state TEXT NOT NULL DEFAULT 'submitted',
 created_by TEXT NOT NULL, checked_by TEXT, version INTEGER NOT NULL DEFAULT 1,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(metric,period,region,source,synthetic)
);
