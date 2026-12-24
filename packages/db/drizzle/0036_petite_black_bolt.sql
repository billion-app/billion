CREATE TABLE "court_feed_entry" (
	"guid" text NOT NULL,
	"entry_type" text NOT NULL,
	"court_code" varchar(10) NOT NULL,
	"case_number" varchar(100) NOT NULL,
	"caption" text NOT NULL,
	"document_url" text,
	"docket_url" text NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "court_feed_entry_guid_entry_type_pk" PRIMARY KEY("guid","entry_type")
);
--> statement-breakpoint
CREATE TABLE "court_watch" (
	"court_code" varchar(10) NOT NULL,
	"case_number" varchar(100) NOT NULL,
	"caption" text NOT NULL,
	"reason" text NOT NULL,
	"added_by" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "court_watch_court_code_case_number_pk" PRIMARY KEY("court_code","case_number")
);
--> statement-breakpoint
ALTER TABLE "court_case" ADD COLUMN "source_kind" varchar(20) DEFAULT 'document' NOT NULL;--> statement-breakpoint
CREATE INDEX "court_feed_entry_case_idx" ON "court_feed_entry" USING btree ("court_code","case_number","published_at");--> statement-breakpoint
CREATE INDEX "court_feed_entry_published_idx" ON "court_feed_entry" USING btree ("published_at");