ALTER TABLE `accounts` ADD `lock_reason` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `code_failures` integer DEFAULT 0 NOT NULL;