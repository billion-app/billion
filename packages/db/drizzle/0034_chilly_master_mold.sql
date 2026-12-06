ALTER TABLE "bill" ADD COLUMN "headline" text;--> statement-breakpoint
ALTER TABLE "bill" ADD COLUMN "headline_content_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "bill" ADD CONSTRAINT "bill_headline_max_80_chars" CHECK ("bill"."headline" is null or char_length("bill"."headline") <= 80);