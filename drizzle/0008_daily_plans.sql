CREATE TABLE `daily_plan_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`kind` text NOT NULL,
	`ref_id` text,
	`title` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`suggestions` text NOT NULL,
	`est_minutes` integer NOT NULL,
	`priority` integer NOT NULL,
	`sort_order` integer NOT NULL,
	`is_overflow` integer DEFAULT false NOT NULL,
	`carried_over` integer DEFAULT false NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`completed_at` integer,
	`actual_minutes` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plan_id`) REFERENCES `daily_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `daily_plan_items_plan_idx` ON `daily_plan_items` (`plan_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `daily_plan_items_user_status_idx` ON `daily_plan_items` (`user_id`,`status`);--> statement-breakpoint
CREATE TABLE `daily_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`budget_minutes` integer NOT NULL,
	`generated_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `daily_plans_user_date_uq` ON `daily_plans` (`user_id`,`date`);