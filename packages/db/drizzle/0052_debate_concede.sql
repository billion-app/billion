ALTER TABLE "debate_post" ADD COLUMN "conceded_checked" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "debate_post" SET "resolution" = 'conceded' WHERE "resolution" = 'accepted';
--> statement-breakpoint
-- Asking for proof no longer has a one-tap answer. Unproven requests settle
-- rather than return to someone's Your turn.
UPDATE "debate_post" SET "resolution" = 'closed' WHERE "resolution" = 'no_proof';
