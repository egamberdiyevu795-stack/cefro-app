-- cefro:reviewed: new empty table, unknown to the previous release; its only unique index is on that table (nothing can collide). Additive only: no existing table or column changes.
CREATE TABLE `quick_wins` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`result` text NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`input_tokens` integer,
	`output_tokens` integer,
	`latency_ms` integer,
	`created_at` text NOT NULL,
	FOREIGN KEY (`attempt_id`) REFERENCES `speaking_attempts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quick_wins_attempt_uq` ON `quick_wins` (`attempt_id`);