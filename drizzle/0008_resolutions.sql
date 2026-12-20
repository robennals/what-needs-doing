CREATE TYPE "public"."resolution_outcome" AS ENUM('added', 'not_added');--> statement-breakpoint
CREATE TABLE "resolutions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"suggestion_id" uuid,
	"comment_id" uuid,
	"outcome" "resolution_outcome" NOT NULL,
	"reply" text NOT NULL,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"resolved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deployment_id" text,
	"published_at" timestamp with time zone,
	"emailed_at" timestamp with time zone,
	CONSTRAINT "resolutions_suggestion_id_unique" UNIQUE("suggestion_id"),
	CONSTRAINT "resolutions_comment_id_unique" UNIQUE("comment_id"),
	CONSTRAINT "resolutions_one_target" CHECK (num_nonnulls("resolutions"."suggestion_id", "resolutions"."comment_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "resolutions" ADD CONSTRAINT "resolutions_suggestion_id_suggestions_id_fk" FOREIGN KEY ("suggestion_id") REFERENCES "public"."suggestions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resolutions" ADD CONSTRAINT "resolutions_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;