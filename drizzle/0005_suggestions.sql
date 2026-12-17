CREATE TYPE "public"."suggestion_kind" AS ENUM('sub_problem', 'organization');--> statement-breakpoint
CREATE TYPE "public"."suggestion_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "suggestions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"problem_id" uuid NOT NULL,
	"kind" "suggestion_kind" NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"body" text NOT NULL,
	"moderation" "comment_moderation" NOT NULL,
	"moderation_reason" text,
	"status" "suggestion_status" DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "suggestions_url_only_for_organizations" CHECK ("suggestions"."kind" = 'organization' or "suggestions"."url" is null)
);
--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "suggestions_problem" ON "suggestions" USING btree ("problem_id");--> statement-breakpoint
CREATE INDEX "suggestions_status" ON "suggestions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "suggestions_author_time" ON "suggestions" USING btree ("author_id","created_at");