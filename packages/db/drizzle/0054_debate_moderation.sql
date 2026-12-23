CREATE TABLE "debate_moderator" (
	"user_id" text PRIMARY KEY NOT NULL,
	"granted_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_moderator" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_post" ADD COLUMN "removed_by" text;--> statement-breakpoint
ALTER TABLE "debate_post" ADD COLUMN "held_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "debate_report" ADD COLUMN "resolved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "debate_report" ADD COLUMN "resolved_by" text;--> statement-breakpoint
ALTER TABLE "debate_report" ADD COLUMN "outcome" text;--> statement-breakpoint
ALTER TABLE "debate_moderator" ADD CONSTRAINT "debate_moderator_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "debate_report_open_idx" ON "debate_report" USING btree ("resolved_at","created_at");--> statement-breakpoint
CREATE INDEX "debate_report_reporter_idx" ON "debate_report" USING btree ("reporter_id","created_at");