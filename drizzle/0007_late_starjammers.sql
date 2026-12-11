CREATE TABLE `user_devices` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`device_hash` text NOT NULL,
	`user_agent` text,
	`trusted_until` text,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`last_seen_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_devices_user_device_idx` ON `user_devices` (`user_id`,`device_hash`);--> statement-breakpoint
ALTER TABLE `credentials` ADD `kind` text DEFAULT 'passkey' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `sms_2fa_enabled` integer DEFAULT false;