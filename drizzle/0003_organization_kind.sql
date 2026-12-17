CREATE TYPE "public"."organization_kind" AS ENUM('nonprofit', 'for_profit', 'funder', 'government');--> statement-breakpoint
-- Existing rows get a placeholder kind; `pnpm seed` then sets each organization's real one.
ALTER TABLE "organizations" ADD COLUMN "kind" "organization_kind" NOT NULL DEFAULT 'nonprofit';--> statement-breakpoint
ALTER TABLE "organizations" ALTER COLUMN "kind" DROP DEFAULT;
