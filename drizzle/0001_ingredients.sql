CREATE TABLE `ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`unit` text NOT NULL,
	`package_size` real NOT NULL,
	`package_price` integer NOT NULL,
	`price_updated_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`archived_at` integer
);
