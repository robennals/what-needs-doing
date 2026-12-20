DROP INDEX "suggestions_status";--> statement-breakpoint
ALTER TABLE "suggestions" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "suggestions" DROP COLUMN "review_note";--> statement-breakpoint
ALTER TABLE "suggestions" DROP COLUMN "reviewed_at";--> statement-breakpoint
DROP TYPE "public"."suggestion_status";