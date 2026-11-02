CREATE TABLE `release_note_items` (
	`id` text PRIMARY KEY NOT NULL,
	`release_id` text NOT NULL,
	`kind` text NOT NULL,
	`text` text NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`release_id`) REFERENCES `release_notes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `release_note_items_release_idx` ON `release_note_items` (`release_id`,`position`);--> statement-breakpoint
CREATE TABLE `release_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`version` text NOT NULL,
	`released_on` text NOT NULL,
	`title` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `release_notes_version_uq` ON `release_notes` (`version`);