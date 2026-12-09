ALTER TABLE "debate_post" ADD COLUMN "split_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "debate_post" ADD COLUMN "split_attempted_at" timestamp with time zone;