CREATE TABLE "debate_draft_check" (
	"user_id" text NOT NULL,
	"draft_hash" text NOT NULL,
	"fallacy" text,
	"line" text,
	"move_to_step" integer,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_draft_check_user_id_draft_hash_pk" PRIMARY KEY("user_id","draft_hash"),
	CONSTRAINT "debate_draft_check_flag" CHECK (("debate_draft_check"."fallacy" is null) = ("debate_draft_check"."line" is null))
);
--> statement-breakpoint
ALTER TABLE "debate_draft_check" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_post" ADD COLUMN "flag" jsonb;--> statement-breakpoint
ALTER TABLE "debate_draft_check" ADD CONSTRAINT "debate_draft_check_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;