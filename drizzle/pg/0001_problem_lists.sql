CREATE TABLE "list_follows" (
	"user_id" text NOT NULL,
	"list_id" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "list_follows_user_id_list_id_pk" PRIMARY KEY("user_id","list_id")
);
--> statement-breakpoint
CREATE TABLE "problem_list_items" (
	"id" text PRIMARY KEY NOT NULL,
	"list_id" text NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"difficulty" text NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "problem_lists" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"system_key" text,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"visibility" text DEFAULT 'private' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "list_follows" ADD CONSTRAINT "list_follows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_follows" ADD CONSTRAINT "list_follows_list_id_problem_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."problem_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_list_items" ADD CONSTRAINT "problem_list_items_list_id_problem_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."problem_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_lists" ADD CONSTRAINT "problem_lists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "list_follows_list_idx" ON "list_follows" USING btree ("list_id");--> statement-breakpoint
CREATE INDEX "problem_list_items_list_position_idx" ON "problem_list_items" USING btree ("list_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "problem_lists_system_key_uq" ON "problem_lists" USING btree ("system_key");--> statement-breakpoint
CREATE INDEX "problem_lists_user_idx" ON "problem_lists" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "problem_lists_visibility_idx" ON "problem_lists" USING btree ("visibility");