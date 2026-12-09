CREATE TABLE "debate_poll_vote" (
	"claim_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"option" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_poll_vote_claim_id_user_id_pk" PRIMARY KEY("claim_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "debate_poll_vote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_claim" ADD COLUMN "attachment" jsonb;--> statement-breakpoint
ALTER TABLE "debate_poll_vote" ADD CONSTRAINT "debate_poll_vote_claim_id_debate_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_poll_vote" ADD CONSTRAINT "debate_poll_vote_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;