-- Shared plans contain destinations/day numbers only. Aggregate rehearsal events have no visitor identifier.
CREATE TABLE shared_trips(id TEXT PRIMARY KEY,owner TEXT NOT NULL,itinerary TEXT NOT NULL,expires TEXT NOT NULL,revoked INTEGER NOT NULL DEFAULT 0,synthetic INTEGER NOT NULL CHECK(synthetic=1),created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE campaign_counts(day TEXT NOT NULL,campaign TEXT NOT NULL,source TEXT NOT NULL,landing TEXT NOT NULL,place TEXT NOT NULL,stage TEXT NOT NULL,synthetic INTEGER NOT NULL CHECK(synthetic=1),n INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,campaign,source,landing,place,stage));
--> statement-breakpoint
CREATE TABLE campaign_outcomes(id TEXT PRIMARY KEY,campaign TEXT NOT NULL,region TEXT NOT NULL,period TEXT NOT NULL,measure TEXT NOT NULL,value REAL NOT NULL,evidence TEXT NOT NULL,method TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'submitted',created_by TEXT NOT NULL,checked_by TEXT,version INTEGER NOT NULL DEFAULT 1,synthetic INTEGER NOT NULL CHECK(synthetic=1),created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE learning_attempts(id TEXT PRIMARY KEY,owner TEXT NOT NULL,module TEXT NOT NULL,score INTEGER NOT NULL,total INTEGER NOT NULL,synthetic INTEGER NOT NULL CHECK(synthetic=1),created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
