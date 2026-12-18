CREATE TABLE "debate_answer" (
	"bill_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"answer" varchar(6) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_answer_bill_id_user_id_pk" PRIMARY KEY("bill_id","user_id"),
	CONSTRAINT "debate_answer_value" CHECK ("debate_answer"."answer" in ('yes', 'no', 'unsure'))
);
--> statement-breakpoint
ALTER TABLE "debate_answer" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"blocker_id" text NOT NULL,
	"blocked_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_block_pair" UNIQUE("blocker_id","blocked_id")
);
--> statement-breakpoint
ALTER TABLE "debate_block" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_claim" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" varchar(10) NOT NULL,
	"body" text NOT NULL,
	"author_id" text,
	"origin_bill_id" uuid,
	"quote" text,
	"source_url" text,
	"quote_checked" boolean DEFAULT false NOT NULL,
	"attachment" jsonb,
	"by_billion" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"withdrawn_at" timestamp with time zone,
	"withdrawn_for_id" uuid,
	"deleted_at" timestamp with time zone,
	"hidden_at" timestamp with time zone,
	CONSTRAINT "debate_claim_kind" CHECK ("debate_claim"."kind" in ('point', 'belief')),
	CONSTRAINT "debate_claim_length" CHECK (char_length("debate_claim"."body") <= 280)
);
--> statement-breakpoint
ALTER TABLE "debate_claim" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_explanation" (
	"user_id" text NOT NULL,
	"clash_key" varchar(160) NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_explanation_user_id_clash_key_pk" PRIMARY KEY("user_id","clash_key"),
	CONSTRAINT "debate_explanation_length" CHECK (char_length("debate_explanation"."body") <= 280)
);
--> statement-breakpoint
ALTER TABLE "debate_explanation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bill_id" uuid NOT NULL,
	"from_id" uuid NOT NULL,
	"to_id" uuid,
	"relation" varchar(12) NOT NULL,
	"aim" varchar(8),
	"author_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_link_shape" CHECK (("debate_link"."to_id" is null and "debate_link"."relation" in ('yes', 'no') and "debate_link"."aim" is null) or ("debate_link"."to_id" is not null and "debate_link"."to_id" <> "debate_link"."from_id" and (("debate_link"."relation" in ('supports', 'condition') and "debate_link"."aim" is null) or ("debate_link"."relation" = 'challenges' and "debate_link"."aim" in ('truth', 'step', 'source', 'assumes')))))
);
--> statement-breakpoint
ALTER TABLE "debate_link" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_poll_vote" (
	"claim_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"option" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_poll_vote_claim_id_user_id_pk" PRIMARY KEY("claim_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "debate_poll_vote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_position" (
	"claim_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"holds" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_position_claim_id_user_id_pk" PRIMARY KEY("claim_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "debate_position" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"display_name" varchar(48) NOT NULL,
	"mascot" varchar(16),
	"rules_accepted_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "debate_profile" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_proof_request" (
	"claim_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_proof_request_claim_id_user_id_pk" PRIMARY KEY("claim_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "debate_proof_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "debate_report" (
	"claim_id" uuid NOT NULL,
	"reporter_id" text NOT NULL,
	"reason" varchar(10) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_report_claim_id_reporter_id_pk" PRIMARY KEY("claim_id","reporter_id")
);
--> statement-breakpoint
ALTER TABLE "debate_report" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_answer" ADD CONSTRAINT "debate_answer_bill_id_bill_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bill"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_answer" ADD CONSTRAINT "debate_answer_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_block" ADD CONSTRAINT "debate_block_blocker_id_user_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_block" ADD CONSTRAINT "debate_block_blocked_id_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_claim" ADD CONSTRAINT "debate_claim_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_claim" ADD CONSTRAINT "debate_claim_origin_bill_id_bill_id_fk" FOREIGN KEY ("origin_bill_id") REFERENCES "public"."bill"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_claim" ADD CONSTRAINT "debate_claim_withdrawn_for_id_debate_claim_id_fk" FOREIGN KEY ("withdrawn_for_id") REFERENCES "public"."debate_claim"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_explanation" ADD CONSTRAINT "debate_explanation_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_link" ADD CONSTRAINT "debate_link_bill_id_bill_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bill"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_link" ADD CONSTRAINT "debate_link_from_id_debate_claim_id_fk" FOREIGN KEY ("from_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_link" ADD CONSTRAINT "debate_link_to_id_debate_claim_id_fk" FOREIGN KEY ("to_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_link" ADD CONSTRAINT "debate_link_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_poll_vote" ADD CONSTRAINT "debate_poll_vote_claim_id_debate_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_poll_vote" ADD CONSTRAINT "debate_poll_vote_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_position" ADD CONSTRAINT "debate_position_claim_id_debate_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_position" ADD CONSTRAINT "debate_position_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_profile" ADD CONSTRAINT "debate_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_proof_request" ADD CONSTRAINT "debate_proof_request_claim_id_debate_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_proof_request" ADD CONSTRAINT "debate_proof_request_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_report" ADD CONSTRAINT "debate_report_claim_id_debate_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_report" ADD CONSTRAINT "debate_report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "debate_answer_user_idx" ON "debate_answer" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "debate_block_blocked_idx" ON "debate_block" USING btree ("blocked_id");--> statement-breakpoint
CREATE INDEX "debate_claim_author_idx" ON "debate_claim" USING btree ("author_id","created_at");--> statement-breakpoint
CREATE INDEX "debate_claim_kind_idx" ON "debate_claim" USING btree ("kind","created_at");--> statement-breakpoint
CREATE INDEX "debate_link_bill_idx" ON "debate_link" USING btree ("bill_id");--> statement-breakpoint
CREATE INDEX "debate_link_from_idx" ON "debate_link" USING btree ("from_id");--> statement-breakpoint
CREATE INDEX "debate_link_to_idx" ON "debate_link" USING btree ("to_id");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_link_question_idx" ON "debate_link" USING btree ("bill_id","from_id") WHERE "debate_link"."to_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "debate_link_pair_idx" ON "debate_link" USING btree ("bill_id","from_id","to_id") WHERE "debate_link"."to_id" is not null;--> statement-breakpoint
CREATE INDEX "debate_position_user_idx" ON "debate_position" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "debate_profile_name_idx" ON "debate_profile" USING btree (lower("display_name"));--> statement-breakpoint
CREATE INDEX "debate_report_reporter_idx" ON "debate_report" USING btree ("reporter_id");