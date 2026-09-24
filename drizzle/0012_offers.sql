CREATE TABLE `offers` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`application_id` text NOT NULL,
	`currency` text NOT NULL,
	`base` integer NOT NULL,
	`bonus` integer DEFAULT 0 NOT NULL,
	`equity_total` integer DEFAULT 0 NOT NULL,
	`equity_vesting_years` integer DEFAULT 0 NOT NULL,
	`sign_on` integer DEFAULT 0 NOT NULL,
	`other_notes` text DEFAULT '' NOT NULL,
	`deadline_date` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `offers_application_uq` ON `offers` (`application_id`);