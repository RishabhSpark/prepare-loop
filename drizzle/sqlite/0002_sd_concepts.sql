CREATE TABLE `sd_concept_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`concept_id` text NOT NULL,
	`date` text NOT NULL,
	`confidence_after` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`concept_id`) REFERENCES `sd_concepts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sd_concept_reviews_user_date_idx` ON `sd_concept_reviews` (`user_id`,`date`);--> statement-breakpoint
CREATE TABLE `sd_concepts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text DEFAULT '' NOT NULL,
	`confidence` integer NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`resource_links` text NOT NULL,
	`last_reviewed_date` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sd_concepts_user_name_uq` ON `sd_concepts` (`user_id`,lower("name"));