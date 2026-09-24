CREATE TABLE `list_follows` (
	`user_id` text NOT NULL,
	`list_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `list_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`list_id`) REFERENCES `problem_lists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `list_follows_list_idx` ON `list_follows` (`list_id`);--> statement-breakpoint
CREATE TABLE `problem_list_items` (
	`id` text PRIMARY KEY NOT NULL,
	`list_id` text NOT NULL,
	`position` integer NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`difficulty` text NOT NULL,
	`topic` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `problem_lists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `problem_list_items_list_position_idx` ON `problem_list_items` (`list_id`,`position`);--> statement-breakpoint
CREATE TABLE `problem_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`system_key` text,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`visibility` text DEFAULT 'private' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `problem_lists_system_key_uq` ON `problem_lists` (`system_key`);--> statement-breakpoint
CREATE INDEX `problem_lists_user_idx` ON `problem_lists` (`user_id`);--> statement-breakpoint
CREATE INDEX `problem_lists_visibility_idx` ON `problem_lists` (`visibility`);