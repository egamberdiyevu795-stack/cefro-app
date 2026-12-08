-- cefro:reviewed: three additive nullable users columns that the previous release never reads or writes; users_telegram_id_uq is a unique index over a column that is NULL for every existing row (NULLs do not collide).
ALTER TABLE `users` ADD `telegram_id` text;--> statement-breakpoint
ALTER TABLE `users` ADD `telegram_username` text;--> statement-breakpoint
ALTER TABLE `users` ADD `telegram_linked_at` text;--> statement-breakpoint
CREATE UNIQUE INDEX `users_telegram_id_uq` ON `users` (`telegram_id`);