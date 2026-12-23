CREATE TABLE "skills_check_lesson" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"skill" text NOT NULL,
	"option_id" text NOT NULL,
	"refilled" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "skills_check_lesson" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "skills_check_lesson" ADD CONSTRAINT "skills_check_lesson_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "skills_check_lesson_user_idx" ON "skills_check_lesson" USING btree ("user_id","created_at");