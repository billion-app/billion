CREATE TABLE "floor_passage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chamber" varchar(10) NOT NULL,
	"congress" integer NOT NULL,
	"bill_type" varchar(12) NOT NULL,
	"bill_number" integer NOT NULL,
	"legislative_day" date NOT NULL,
	"result" varchar(8) NOT NULL,
	"action_text" text NOT NULL,
	"action_date" date NOT NULL,
	"source_url" text NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"record_text" jsonb,
	"record_searched_at" timestamp with time zone,
	"bill_id" uuid,
	"checks" integer DEFAULT 0 NOT NULL,
	"next_check_at" timestamp with time zone,
	"last_outcome" text,
	"handed_off_at" timestamp with time zone,
	CONSTRAINT "floor_passage_event_key" UNIQUE("chamber","congress","bill_type","bill_number","legislative_day","result")
);
--> statement-breakpoint
ALTER TABLE "floor_passage" ADD CONSTRAINT "floor_passage_bill_id_bill_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bill"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "floor_passage_due_idx" ON "floor_passage" USING btree ("handed_off_at","next_check_at");--> statement-breakpoint
CREATE INDEX "floor_passage_bill_idx" ON "floor_passage" USING btree ("bill_id");