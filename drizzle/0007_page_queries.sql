ALTER TABLE "problems" ADD COLUMN "color_key" text;--> statement-breakpoint
CREATE INDEX "effort_estimates_problem_time" ON "effort_estimates" USING btree ("problem_id","created_at");--> statement-breakpoint
CREATE INDEX "links_child" ON "links" USING btree ("child_id");--> statement-breakpoint
CREATE INDEX "priority_scores_link_time" ON "priority_scores" USING btree ("link_id","created_at");--> statement-breakpoint
CREATE INDEX "problem_organizations_organization" ON "problem_organizations" USING btree ("organization_id");