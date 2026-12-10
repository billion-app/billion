CREATE TABLE "puzzle_play" (
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"puzzle_id" text NOT NULL,
	"wrong" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"solved" boolean,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "puzzle_play_user_id_date_pk" PRIMARY KEY("user_id","date")
);
--> statement-breakpoint
ALTER TABLE "puzzle_play" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "puzzle_play" ADD CONSTRAINT "puzzle_play_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;