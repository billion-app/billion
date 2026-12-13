CREATE TABLE "debate_mind_change" (
	"claim_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"parts" jsonb NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_mind_change_claim_id_user_id_pk" PRIMARY KEY("claim_id","user_id"),
	CONSTRAINT "debate_mind_change_note" CHECK (char_length("debate_mind_change"."note") <= 280)
);
--> statement-breakpoint
ALTER TABLE "debate_mind_change" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_claim" ADD COLUMN "official_source" varchar(60);--> statement-breakpoint
ALTER TABLE "debate_claim" ADD COLUMN "official_url" text;--> statement-breakpoint
ALTER TABLE "debate_link" ADD COLUMN "target_quote" text;--> statement-breakpoint
ALTER TABLE "debate_proof_request" ADD COLUMN "quote" text;--> statement-breakpoint
ALTER TABLE "debate_proof_request" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "debate_mind_change" ADD CONSTRAINT "debate_mind_change_claim_id_debate_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_mind_change" ADD CONSTRAINT "debate_mind_change_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "debate_mind_change_user_idx" ON "debate_mind_change" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "debate_claim" ADD CONSTRAINT "debate_claim_official" CHECK ("debate_claim"."official_source" is null or ("debate_claim"."author_id" is null and not "debate_claim"."by_billion"));--> statement-breakpoint
ALTER TABLE "debate_link" ADD CONSTRAINT "debate_link_target_quote" CHECK ("debate_link"."target_quote" is null or "debate_link"."to_id" is not null);--> statement-breakpoint
ALTER TABLE "debate_proof_request" ADD CONSTRAINT "debate_proof_request_note" CHECK (char_length("debate_proof_request"."note") <= 280);