-- Additive migration. No live staff accounts are created.
CREATE TABLE staff_members (
 subject TEXT PRIMARY KEY, display_name TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('provider','reviewer','editor','director','desk','regional','finance','coordinator','campaigns','admin')),
 operator_id TEXT, region TEXT CHECK(region IN ('bioko','mainland','islands')),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 CHECK(role != 'provider' OR operator_id IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE review_sessions (
 token_hash TEXT PRIMARY KEY, owner TEXT NOT NULL, persona TEXT NOT NULL,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE offers ADD COLUMN created_by TEXT;
--> statement-breakpoint
ALTER TABLE offers ADD COLUMN verified_by TEXT;
--> statement-breakpoint
ALTER TABLE destination_notes ADD COLUMN created_by TEXT;
