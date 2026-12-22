ALTER TABLE "court_watch" ADD COLUMN "scout_added_at" timestamp with time zone;--> statement-breakpoint
UPDATE "court_watch" SET "scout_added_at" = "created_at" WHERE "added_by" = 'scout';
