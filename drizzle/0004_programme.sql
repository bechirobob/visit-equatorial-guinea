-- Programme content, cases and aggregate observations; no live accounts or personal data.
CREATE TABLE programme_records (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, region TEXT NOT NULL,
 es TEXT NOT NULL, en TEXT NOT NULL, body_es TEXT NOT NULL, body_en TEXT NOT NULL,
 source_url TEXT NOT NULL, reviewed_on TEXT NOT NULL, expires_on TEXT NOT NULL,
 payload TEXT NOT NULL DEFAULT '{}', state TEXT NOT NULL DEFAULT 'draft',
 created_by TEXT NOT NULL, checked_by TEXT, version INTEGER NOT NULL DEFAULT 1,
 updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX programme_catalogue ON programme_records(kind,state,expires_on);
--> statement-breakpoint
CREATE TABLE programme_history (
 id TEXT PRIMARY KEY, record_id TEXT NOT NULL, version INTEGER NOT NULL,
 snapshot TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE service_cases (
 id TEXT PRIMARY KEY, nonce TEXT NOT NULL, owner TEXT NOT NULL,
 kind TEXT NOT NULL, region TEXT NOT NULL, record_id TEXT,
 brief TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '{}',
 state TEXT NOT NULL DEFAULT 'received', assigned_to TEXT,
 resolution TEXT, version INTEGER NOT NULL DEFAULT 1,
 synthetic INTEGER NOT NULL DEFAULT 1 CHECK(synthetic=1),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(owner,nonce)
);
--> statement-breakpoint
CREATE TABLE case_events (
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL, actor TEXT NOT NULL,
 action TEXT NOT NULL, note TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE tourism_observations (
 id TEXT PRIMARY KEY, metric TEXT NOT NULL, period TEXT NOT NULL, region TEXT NOT NULL,
 value REAL NOT NULL, denominator REAL, coverage REAL NOT NULL,
 source TEXT NOT NULL, definition TEXT NOT NULL, source_class TEXT NOT NULL,
 synthetic INTEGER NOT NULL CHECK(synthetic=1), state TEXT NOT NULL DEFAULT 'submitted',
 created_by TEXT NOT NULL, checked_by TEXT, version INTEGER NOT NULL DEFAULT 1,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(metric,period,region,source,synthetic)
);
--> statement-breakpoint
CREATE TABLE request_windows (subject TEXT NOT NULL, bucket INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(subject,bucket));
