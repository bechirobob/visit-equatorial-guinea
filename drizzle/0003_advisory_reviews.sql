ALTER TABLE destination_notes ADD COLUMN kind TEXT NOT NULL DEFAULT 'note' CHECK(kind IN ('note','advisory'));
--> statement-breakpoint
ALTER TABLE destination_notes ADD COLUMN source_url TEXT;
--> statement-breakpoint
ALTER TABLE destination_notes ADD COLUMN reviewed_on TEXT;
--> statement-breakpoint
ALTER TABLE destination_notes ADD COLUMN expires_on TEXT;
