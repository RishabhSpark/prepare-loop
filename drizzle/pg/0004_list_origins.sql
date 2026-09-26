CREATE TABLE "problem_list_origins" (
	"problem_id" text NOT NULL,
	"list_id" text NOT NULL,
	CONSTRAINT "problem_list_origins_problem_id_list_id_pk" PRIMARY KEY("problem_id","list_id")
);
--> statement-breakpoint
ALTER TABLE "problem_list_origins" ADD CONSTRAINT "problem_list_origins_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_list_origins" ADD CONSTRAINT "problem_list_origins_list_id_problem_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."problem_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "problem_list_origins_list_idx" ON "problem_list_origins" USING btree ("list_id");--> statement-breakpoint
-- Backfill: problems from the old DSA preset importer match the built-in lists. Tag them
-- for users who already follow a list, so unfollowed lists stop feeding the daily plan.
INSERT INTO "problem_list_origins" ("problem_id", "list_id")
SELECT DISTINCT p."id", l."id"
FROM "problems" p
JOIN "problem_list_items" i ON lower(trim(i."title")) = lower(trim(p."title"))
JOIN "problem_lists" l ON l."id" = i."list_id" AND l."system_key" IS NOT NULL
WHERE EXISTS (SELECT 1 FROM "list_follows" f WHERE f."user_id" = p."user_id")
ON CONFLICT DO NOTHING;
