CREATE TABLE "debate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"question" text NOT NULL,
	"election_date" text,
	"measure_number" text,
	"crux_id" text,
	"framework" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_anchor" CHECK (("debate"."kind" = 'measure' and "debate"."crux_id" is not null and "debate"."framework" is null) or ("debate"."kind" = 'framework' and "debate"."framework" is not null and "debate"."crux_id" is null))
);
--> statement-breakpoint
ALTER TABLE "debate" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_ai_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"purpose" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_ai_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_mind_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"post_id" uuid NOT NULL,
	"parts" jsonb NOT NULL,
	"note" text,
	"changer_checked" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_mind_change" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"debate_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"author_id" text,
	"official" jsonb,
	"official_node_id" text,
	"parent_id" uuid,
	"step_id" uuid,
	"quote" jsonb,
	"body" text NOT NULL,
	"side" text,
	"source" jsonb,
	"framework" text,
	"resolution" text,
	"resolved_at" timestamp with time zone,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_post_shape" CHECK (("debate_post"."kind" = 'argument') = ("debate_post"."parent_id" is null) and ("debate_post"."author_id" is null) = ("debate_post"."official" is not null))
);
--> statement-breakpoint
ALTER TABLE "debate_post" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"stats" jsonb NOT NULL,
	"check_passed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_profile" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" text NOT NULL,
	"post_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_report" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_review" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reviewer_id" text NOT NULL,
	"post_id" uuid NOT NULL,
	"checks" jsonb NOT NULL,
	"was_challenger" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_review" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_step" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"text" text NOT NULL,
	"linked_debate_id" uuid,
	"reason" text,
	"worded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_step" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "skills_check_attempt" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"bank_version" text NOT NULL,
	"rubric_version" text NOT NULL,
	"mode" text NOT NULL,
	"skill" text,
	"question_ids" jsonb NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"passed" boolean,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "skills_check_attempt" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "skills_check_skill" (
	"user_id" text NOT NULL,
	"skill" text NOT NULL,
	"attempt_id" uuid NOT NULL,
	"passed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skills_check_skill_user_id_skill_pk" PRIMARY KEY("user_id","skill")
);
--> statement-breakpoint
ALTER TABLE "skills_check_skill" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_ai_usage" ADD CONSTRAINT "debate_ai_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_mind_change" ADD CONSTRAINT "debate_mind_change_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_mind_change" ADD CONSTRAINT "debate_mind_change_post_id_debate_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."debate_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_post" ADD CONSTRAINT "debate_post_debate_id_debate_id_fk" FOREIGN KEY ("debate_id") REFERENCES "public"."debate"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_post" ADD CONSTRAINT "debate_post_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_post" ADD CONSTRAINT "debate_post_parent_id_debate_post_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."debate_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_post" ADD CONSTRAINT "debate_post_step_id_debate_step_id_fk" FOREIGN KEY ("step_id") REFERENCES "public"."debate_step"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_profile" ADD CONSTRAINT "debate_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_report" ADD CONSTRAINT "debate_report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_report" ADD CONSTRAINT "debate_report_post_id_debate_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."debate_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_review" ADD CONSTRAINT "debate_review_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_review" ADD CONSTRAINT "debate_review_post_id_debate_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."debate_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_step" ADD CONSTRAINT "debate_step_post_id_debate_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."debate_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_step" ADD CONSTRAINT "debate_step_linked_debate_id_debate_id_fk" FOREIGN KEY ("linked_debate_id") REFERENCES "public"."debate"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skills_check_attempt" ADD CONSTRAINT "skills_check_attempt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skills_check_skill" ADD CONSTRAINT "skills_check_skill_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skills_check_skill" ADD CONSTRAINT "skills_check_skill_attempt_id_skills_check_attempt_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."skills_check_attempt"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "debate_crux_unique" ON "debate" USING btree ("election_date","measure_number","crux_id");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_framework_unique" ON "debate" USING btree ("framework");--> statement-breakpoint
CREATE INDEX "debate_ai_usage_user_idx" ON "debate_ai_usage" USING btree ("user_id","purpose","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_mind_change_unique" ON "debate_mind_change" USING btree ("user_id","post_id");--> statement-breakpoint
CREATE INDEX "debate_mind_change_post_idx" ON "debate_mind_change" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "debate_post_debate_idx" ON "debate_post" USING btree ("debate_id","created_at");--> statement-breakpoint
CREATE INDEX "debate_post_parent_idx" ON "debate_post" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "debate_post_author_idx" ON "debate_post" USING btree ("author_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_post_official_unique" ON "debate_post" USING btree ("debate_id","official_node_id");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_report_unique" ON "debate_report" USING btree ("reporter_id","post_id");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_review_unique" ON "debate_review" USING btree ("reviewer_id","post_id");--> statement-breakpoint
CREATE INDEX "debate_review_post_idx" ON "debate_review" USING btree ("post_id");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_step_position_unique" ON "debate_step" USING btree ("post_id","position");--> statement-breakpoint
CREATE INDEX "skills_check_attempt_user_idx" ON "skills_check_attempt" USING btree ("user_id");