CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`language` text,
	`currency` text DEFAULT 'RON' NOT NULL,
	`theme` text DEFAULT 'system' NOT NULL,
	`default_distribution` text DEFAULT 'by_weight' NOT NULL
);
