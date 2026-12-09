CREATE TABLE `telegram_login_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`browser_hash` text NOT NULL,
	`telegram_id` text,
	`telegram_username` text,
	`first_name` text,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`confirmed_at` text,
	`used_at` text
);
--> statement-breakpoint
CREATE INDEX `telegram_login_requests_created_idx` ON `telegram_login_requests` (`created_at`);