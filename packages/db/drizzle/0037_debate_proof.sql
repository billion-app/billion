CREATE TABLE "debate_proof_request" (
	"claim_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "debate_proof_request_claim_id_user_id_pk" PRIMARY KEY("claim_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "debate_proof_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debate_link" DROP CONSTRAINT "debate_link_shape";--> statement-breakpoint
ALTER TABLE "debate_proof_request" ADD CONSTRAINT "debate_proof_request_claim_id_debate_claim_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."debate_claim"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_proof_request" ADD CONSTRAINT "debate_proof_request_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debate_link" ADD CONSTRAINT "debate_link_shape" CHECK (("debate_link"."to_id" is null and "debate_link"."relation" in ('yes', 'no') and "debate_link"."aim" is null) or ("debate_link"."to_id" is not null and "debate_link"."to_id" <> "debate_link"."from_id" and (("debate_link"."relation" = 'supports' and "debate_link"."aim" is null) or ("debate_link"."relation" = 'challenges' and "debate_link"."aim" in ('truth', 'step', 'source', 'assumes')))));