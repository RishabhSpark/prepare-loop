CREATE TABLE `sd_practices` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`problem_name` text NOT NULL,
	`date` text NOT NULL,
	`self_rating` integer NOT NULL,
	`missed` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sd_practices_user_date_idx` ON `sd_practices` (`user_id`,`date`);