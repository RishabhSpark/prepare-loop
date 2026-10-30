DROP TABLE "email_messages" CASCADE;--> statement-breakpoint
DROP TABLE "email_suggestions" CASCADE;--> statement-breakpoint
DROP TABLE "gmail_connections" CASCADE;--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "gmail_lookback_days";