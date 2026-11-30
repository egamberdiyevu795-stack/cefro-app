ALTER TABLE `users` ADD `retries_granted` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `retries_unlimited` integer DEFAULT false NOT NULL;