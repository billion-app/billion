CREATE TABLE "bill_analysis_cache" (
	"key" varchar(64) PRIMARY KEY NOT NULL,
	"kind" varchar(8) NOT NULL,
	"output" jsonb NOT NULL,
	"model_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_text_section" (
	"version_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"key" text NOT NULL,
	"kind" varchar(16) NOT NULL,
	"path" jsonb NOT NULL,
	"enum" text,
	"heading" text,
	"locator" text NOT NULL,
	"text" text NOT NULL,
	"text_hash" varchar(64) NOT NULL,
	"anchors" jsonb NOT NULL,
	CONSTRAINT "bill_text_section_version_id_ordinal_pk" PRIMARY KEY("version_id","ordinal"),
	CONSTRAINT "bill_text_section_versionId_key_unique" UNIQUE("version_id","key")
);
--> statement-breakpoint
CREATE TABLE "bill_text_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bill_id" uuid NOT NULL,
	"code" varchar(16) NOT NULL,
	"label" text NOT NULL,
	"version_date" date,
	"url" text NOT NULL,
	"structure" varchar(8) NOT NULL,
	"text_hash" varchar(64) NOT NULL,
	"section_count" integer NOT NULL,
	"char_count" integer NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bill_text_version_billId_code_unique" UNIQUE("bill_id","code")
);
--> statement-breakpoint
ALTER TABLE "bill" drop column "search_vector";--> statement-breakpoint
ALTER TABLE "bill" ADD COLUMN "search_vector" "tsvector" GENERATED ALWAYS AS ((
        setweight(to_tsvector('english', coalesce(bill_number, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(sponsor, '')), 'B') ||
        setweight(to_tsvector('english', left(coalesce(summary, '') || ' ' || coalesce(description, ''), 250000)), 'B') ||
        setweight(to_tsvector('english', left(coalesce(full_text, ''), 250000)), 'C')
      )) STORED;--> statement-breakpoint
CREATE INDEX "bill_search_vector_idx" ON "bill" USING gin ("search_vector");--> statement-breakpoint
ALTER TABLE "bill" ADD COLUMN "text_version_id" uuid;--> statement-breakpoint
ALTER TABLE "bill_text_section" ADD CONSTRAINT "bill_text_section_version_id_bill_text_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."bill_text_version"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bill_text_version" ADD CONSTRAINT "bill_text_version_bill_id_bill_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bill"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bill" ADD CONSTRAINT "bill_text_version_id_bill_text_version_id_fk" FOREIGN KEY ("text_version_id") REFERENCES "public"."bill_text_version"("id") ON DELETE set null ON UPDATE no action;