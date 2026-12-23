CREATE TABLE "court_news_lead" (
	"url" text PRIMARY KEY NOT NULL,
	"headline" text NOT NULL,
	"outlet" text NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"also_reported_by" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"parties" jsonb NOT NULL,
	"topic" text NOT NULL,
	"model_version" varchar(100) NOT NULL,
	"status" varchar(20) DEFAULT 'unmatched' NOT NULL,
	"declined_cases" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"matched_court_code" varchar(10),
	"matched_case_number" varchar(100),
	"matched_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "court_news_lead_matched_has_case" CHECK (("court_news_lead"."status" = 'matched') = ("court_news_lead"."matched_court_code" is not null)
        and ("court_news_lead"."status" = 'matched') = ("court_news_lead"."matched_case_number" is not null)
        and ("court_news_lead"."status" = 'matched') = ("court_news_lead"."matched_at" is not null))
);
--> statement-breakpoint
CREATE INDEX "court_news_lead_status_idx" ON "court_news_lead" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "court_news_lead_matched_case_idx" ON "court_news_lead" USING btree ("matched_court_code","matched_case_number");