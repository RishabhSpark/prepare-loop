CREATE TABLE `accounts` (
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`provider` text NOT NULL,
	`provider_account_id` text NOT NULL,
	`refresh_token` text,
	`access_token` text,
	`expires_at` integer,
	`token_type` text,
	`scope` text,
	`id_token` text,
	`session_state` text,
	PRIMARY KEY(`provider`, `provider_account_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `patterns` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer NOT NULL,
	`study_status` text DEFAULT 'not_started' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `patterns_user_name_uq` ON `patterns` (`user_id`,lower("name"));--> statement-breakpoint
CREATE INDEX `patterns_user_order_idx` ON `patterns` (`user_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `problem_patterns` (
	`problem_id` text NOT NULL,
	`pattern_id` text NOT NULL,
	PRIMARY KEY(`problem_id`, `pattern_id`),
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`pattern_id`) REFERENCES `patterns`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `problem_patterns_pattern_idx` ON `problem_patterns` (`pattern_id`);--> statement-breakpoint
CREATE TABLE `problems` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`difficulty` text NOT NULL,
	`status` text DEFAULT 'backlog' NOT NULL,
	`key_idea_notes` text DEFAULT '' NOT NULL,
	`next_review_date` text,
	`interval_step` integer DEFAULT -1 NOT NULL,
	`consecutive_clean` integer DEFAULT 0 NOT NULL,
	`last_interval_days` integer,
	`mastered_at` text,
	`backlog_priority` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `problems_user_status_review_idx` ON `problems` (`user_id`,`status`,`next_review_date`);--> statement-breakpoint
CREATE INDEX `problems_user_created_idx` ON `problems` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`session_token` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`time_zone` text NOT NULL,
	`target_date` text,
	`minutes_by_weekday` text NOT NULL,
	`daily_new_problem_goal` integer NOT NULL,
	`revision_ladder` text NOT NULL,
	`hints_interval_days` integer NOT NULL,
	`failed_interval_days` integer NOT NULL,
	`mastery_clean_streak` integer NOT NULL,
	`mastery_min_interval_days` integer NOT NULL,
	`mastered_maintenance_days` integer,
	`task_durations` text NOT NULL,
	`interview_prep_window_days` integer NOT NULL,
	`sd_gap_days` integer NOT NULL,
	`gmail_lookback_days` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text,
	`email` text,
	`email_verified` integer,
	`image` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `verification_tokens` (
	`identifier` text NOT NULL,
	`token` text NOT NULL,
	`expires` integer NOT NULL,
	PRIMARY KEY(`identifier`, `token`)
);
