CREATE TABLE IF NOT EXISTS destination_notes (
 id TEXT PRIMARY KEY, place TEXT NOT NULL, es TEXT NOT NULL, en TEXT NOT NULL,
 source_note TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('submitted','published','withdrawn')),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
