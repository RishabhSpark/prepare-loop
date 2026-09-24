CREATE TABLE `interview_checklist_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`interview_id` text NOT NULL,
	`text` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`interview_id`) REFERENCES `interviews`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `interview_checklist_interview_idx` ON `interview_checklist_items` (`interview_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `interview_patterns` (
	`interview_id` text NOT NULL,
	`pattern_id` text NOT NULL,
	PRIMARY KEY(`interview_id`, `pattern_id`),
	FOREIGN KEY (`interview_id`) REFERENCES `interviews`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`pattern_id`) REFERENCES `patterns`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `interviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`application_id` text NOT NULL,
	`round_type` text NOT NULL,
	`scheduled_date` text NOT NULL,
	`scheduled_time` text,
	`duration_minutes` integer,
	`outcome` text DEFAULT 'pending' NOT NULL,
	`feedback_notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `interviews_user_date_idx` ON `interviews` (`user_id`,`scheduled_date`);--> statement-breakpoint
CREATE INDEX `interviews_application_idx` ON `interviews` (`application_id`);