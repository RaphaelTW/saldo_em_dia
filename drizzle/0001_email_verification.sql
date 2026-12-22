ALTER TABLE `accounts` ADD `email` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `email_verified_at` integer;--> statement-breakpoint
ALTER TABLE `accounts` ADD `email_challenge` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `email_expires` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `accounts` ADD `email_sent` integer DEFAULT 0 NOT NULL;