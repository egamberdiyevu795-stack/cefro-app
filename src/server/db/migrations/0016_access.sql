CREATE TABLE `access_grants` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`granted_by` text NOT NULL,
	`change` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `access_grants_user_idx` ON `access_grants` (`user_id`);--> statement-breakpoint
CREATE INDEX `access_grants_created_idx` ON `access_grants` (`created_at`);--> statement-breakpoint
CREATE TABLE `app_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_by` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `users` ADD `mocks_granted` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `mocks_unlimited` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `practice_per_day` integer;--> statement-breakpoint
ALTER TABLE `users` ADD `practice_unlimited` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `access_manager` integer DEFAULT false NOT NULL;