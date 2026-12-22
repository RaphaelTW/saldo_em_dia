CREATE TABLE `accounts` (
	`owner` text PRIMARY KEY NOT NULL,
	`password` text NOT NULL,
	`backup` text NOT NULL,
	`failures` integer DEFAULT 0 NOT NULL,
	`blocked` integer DEFAULT 0 NOT NULL,
	`generation` integer DEFAULT 1 NOT NULL,
	`channel` text,
	`challenge` text,
	`expires` integer DEFAULT 0 NOT NULL,
	`sent` integer DEFAULT 0 NOT NULL,
	`authenticator` text,
	`last_step` integer DEFAULT 0 NOT NULL,
	`pending` text,
	`pending_until` integer DEFAULT 0 NOT NULL,
	`ledger` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`generation` integer NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `accounts`(`owner`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `by_owner` ON `sessions` (`owner`,`expires`);