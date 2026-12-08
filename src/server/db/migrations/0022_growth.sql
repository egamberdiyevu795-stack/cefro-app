-- cefro:reviewed: two new empty tables and their unique indexes (nothing can collide); six additive users columns (nullable, or NOT NULL with a DEFAULT) that the previous release never reads or writes; users_ref_code_uq is a unique index over a column that is NULL for every existing row (NULLs do not collide).
CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`rating` integer NOT NULL,
	`comment` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `feedback_user_kind_uq` ON `feedback` (`user_id`,`kind`);--> statement-breakpoint
CREATE INDEX `feedback_created_idx` ON `feedback` (`created_at`);--> statement-breakpoint
CREATE TABLE `share_links` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`utm_source` text NOT NULL,
	`utm_medium` text NOT NULL,
	`utm_campaign` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `share_links_slug_uq` ON `share_links` (`slug`);--> statement-breakpoint
ALTER TABLE `users` ADD `referred_by_user_id` text;--> statement-breakpoint
ALTER TABLE `users` ADD `signup_link_id` text;--> statement-breakpoint
ALTER TABLE `users` ADD `signup_utm` text;--> statement-breakpoint
ALTER TABLE `users` ADD `first_scored_at` text;--> statement-breakpoint
ALTER TABLE `users` ADD `ref_code` text;--> statement-breakpoint
ALTER TABLE `users` ADD `invite_rewards_granted` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `users_ref_code_uq` ON `users` (`ref_code`);