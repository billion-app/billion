ALTER TABLE "debate_post" ADD COLUMN "flags" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "debate_post" SET "flags" = jsonb_build_array("flag" || '{"words": ""}'::jsonb) WHERE "flag" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "debate_post" DROP COLUMN "flag";--> statement-breakpoint
DELETE FROM "debate_draft_check";--> statement-breakpoint
ALTER TABLE "debate_draft_check" DROP CONSTRAINT "debate_draft_check_flag";--> statement-breakpoint
ALTER TABLE "debate_draft_check" DROP COLUMN "fallacy";--> statement-breakpoint
ALTER TABLE "debate_draft_check" DROP COLUMN "line";--> statement-breakpoint
ALTER TABLE "debate_draft_check" ADD COLUMN "problems" jsonb DEFAULT '[]'::jsonb NOT NULL;
