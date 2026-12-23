ALTER TABLE "debate_post" DROP CONSTRAINT "debate_post_shape";--> statement-breakpoint
ALTER TABLE "debate_post" ADD COLUMN "billion_lens" text;--> statement-breakpoint
CREATE UNIQUE INDEX "debate_post_billion_unique" ON "debate_post" USING btree ("debate_id","billion_lens");--> statement-breakpoint
ALTER TABLE "debate_post" ADD CONSTRAINT "debate_post_shape" CHECK (("debate_post"."kind" = 'argument') = ("debate_post"."parent_id" is null) and num_nonnulls("debate_post"."author_id", "debate_post"."official", "debate_post"."billion_lens") <= 1 and ("debate_post"."author_id" is not null or "debate_post"."official" is not null or "debate_post"."billion_lens" is not null or "debate_post"."removed_at" is not null) and ("debate_post"."billion_lens" is null or "debate_post"."kind" = 'argument'));--> statement-breakpoint
-- Billion's post for each side of every bill debate already open; a debate opened later gets them when it is ensured.
INSERT INTO "debate_post" ("debate_id", "kind", "billion_lens", "side", "body", "created_at")
SELECT "debate"."id", 'argument', "sides"."lens", "sides"."side", '', "debate"."created_at"
FROM "debate"
JOIN "content_lens" ON "content_lens"."content_type" = 'bill' AND "content_lens"."content_id" = "debate"."bill_id"
CROSS JOIN (VALUES ('left', 'yes'), ('right', 'no')) AS "sides" ("lens", "side")
WHERE "debate"."kind" = 'bill'
  AND CASE WHEN jsonb_typeof("content_lens"."lens_data" -> "sides"."lens" -> 'points') = 'array'
    THEN jsonb_array_length("content_lens"."lens_data" -> "sides"."lens" -> 'points') > 0
    ELSE false END
ON CONFLICT DO NOTHING;
