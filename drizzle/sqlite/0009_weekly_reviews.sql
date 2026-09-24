CREATE TABLE `weekly_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`week_start_date` text NOT NULL,
	`went_well` text DEFAULT '' NOT NULL,
	`to_improve` text DEFAULT '' NOT NULL,
	`next_week_focus` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_reviews_user_week_uq` ON `weekly_reviews` (`user_id`,`week_start_date`);