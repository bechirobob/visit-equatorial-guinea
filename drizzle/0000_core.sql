CREATE TABLE IF NOT EXISTS offers (
id TEXT PRIMARY KEY, operator TEXT NOT NULL, place TEXT NOT NULL, es TEXT NOT NULL, en TEXT NOT NULL, detail_es TEXT NOT NULL, detail_en TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('draft','submitted','verified','published','withdrawn')), updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS enquiries (
id TEXT PRIMARY KEY, nonce TEXT NOT NULL UNIQUE, offer TEXT NOT NULL REFERENCES offers(id), operator TEXT NOT NULL, topic TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('received','answered','declined')), response TEXT, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS trips (
owner TEXT PRIMARY KEY, itinerary TEXT NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS desk (
id TEXT PRIMARY KEY, category TEXT NOT NULL, place TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS audit (
id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
