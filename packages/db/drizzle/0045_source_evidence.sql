CREATE TABLE "debate_screenshot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"content_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_screenshot" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_source_snapshot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url" text NOT NULL,
	"final_url" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text NOT NULL,
	"reason" text,
	"http_status" integer,
	"content_type" text,
	"content_hash" text,
	"text" text,
	CONSTRAINT "debate_source_snapshot_shape" CHECK (("debate_source_snapshot"."status" = 'read') = ("debate_source_snapshot"."text" is not null and "debate_source_snapshot"."content_hash" is not null))
);
--> statement-breakpoint
ALTER TABLE "debate_source_snapshot" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_screenshot" ADD CONSTRAINT "debate_screenshot_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "debate_screenshot_owner_idx" ON "debate_screenshot" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_source_snapshot_content_unique" ON "debate_source_snapshot" USING btree ("url","content_hash");