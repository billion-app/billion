CREATE TABLE "debate_position" (
	"post_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"holds" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_position_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "debate_position" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_profile" ADD COLUMN "mascot" varchar(16);--> statement-breakpoint
ALTER TABLE "debate_position" ADD CONSTRAINT "debate_position_post_id_debate_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."debate_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_position" ADD CONSTRAINT "debate_position_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "debate_position_user_idx" ON "debate_position" USING btree ("user_id");