CREATE TABLE "debate_block" (
	"blocker_id" text NOT NULL,
	"blocked_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_block_blocker_id_blocked_id_pk" PRIMARY KEY("blocker_id","blocked_id")
);
--> statement-breakpoint
ALTER TABLE "debate_block" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_suspension" (
	"user_id" text PRIMARY KEY NOT NULL,
	"suspended_by" text NOT NULL,
	"post_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_suspension" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_block" ADD CONSTRAINT "debate_block_blocker_id_user_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_block" ADD CONSTRAINT "debate_block_blocked_id_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_suspension" ADD CONSTRAINT "debate_suspension_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_suspension" ADD CONSTRAINT "debate_suspension_post_id_debate_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."debate_post"("id") ON DELETE set null ON UPDATE no action;