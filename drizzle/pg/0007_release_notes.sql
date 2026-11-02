CREATE TABLE "release_note_items" (
	"id" text PRIMARY KEY NOT NULL,
	"release_id" text NOT NULL,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "release_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"version" text NOT NULL,
	"released_on" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "release_note_items" ADD CONSTRAINT "release_note_items_release_id_release_notes_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."release_notes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "release_note_items_release_idx" ON "release_note_items" USING btree ("release_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "release_notes_version_uq" ON "release_notes" USING btree ("version");