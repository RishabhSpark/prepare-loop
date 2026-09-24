CREATE TABLE `attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`problem_id` text NOT NULL,
	`date` text NOT NULL,
	`result` text NOT NULL,
	`minutes` integer,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `attempts_problem_date_idx` ON `attempts` (`problem_id`,`date`);--> statement-breakpoint
CREATE INDEX `attempts_user_date_idx` ON `attempts` (`user_id`,`date`);--> statement-breakpoint
ALTER TABLE `problems` ADD `unmastered_on` text;--> statement-breakpoint
ALTER TABLE `problems` ADD `unmastered_at` integer;