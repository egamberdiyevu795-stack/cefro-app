CREATE TABLE `purchase_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`reason` text,
	`via_site` integer DEFAULT false NOT NULL,
	`via_telegram` integer DEFAULT false NOT NULL,
	`telegram_chat_id` text,
	`telegram_username` text,
	`telegram_name` text,
	`taps` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`approved_at` text,
	`approved_by` text
);
--> statement-breakpoint
CREATE INDEX `purchase_requests_user_idx` ON `purchase_requests` (`user_id`);--> statement-breakpoint
CREATE INDEX `purchase_requests_updated_idx` ON `purchase_requests` (`updated_at`);