CREATE TABLE "effort_estimates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"problem_id" uuid NOT NULL,
	"usd_per_year" bigint,
	"people" integer,
	"year" integer NOT NULL,
	"justification" text NOT NULL,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "item_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "effort_has_a_figure" CHECK ("effort_estimates"."usd_per_year" is not null or "effort_estimates"."people" is not null),
	CONSTRAINT "effort_figures_positive" CHECK (coalesce("effort_estimates"."usd_per_year", 1) > 0 and coalesce("effort_estimates"."people", 1) > 0)
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"summary" text NOT NULL,
	"status" "item_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizations_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "problem_organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"problem_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"note" text NOT NULL,
	"status" "item_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "problem_organizations_pair" UNIQUE("problem_id","organization_id")
);
--> statement-breakpoint
ALTER TABLE "effort_estimates" ADD CONSTRAINT "effort_estimates_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_organizations" ADD CONSTRAINT "problem_organizations_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_organizations" ADD CONSTRAINT "problem_organizations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;