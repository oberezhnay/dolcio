CREATE TABLE `overhead_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`position` integer NOT NULL,
	`name` text NOT NULL,
	`amount` integer NOT NULL,
	FOREIGN KEY (`month`) REFERENCES `overhead_months`(`month`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "overhead_lines_amount" CHECK("overhead_lines"."amount" >= 0)
);
--> statement-breakpoint
CREATE INDEX `overhead_lines_month_idx` ON `overhead_lines` (`month`);--> statement-breakpoint
CREATE TABLE `overhead_months` (
	`month` text PRIMARY KEY NOT NULL,
	`distribution` text NOT NULL,
	`percent_bp` integer,
	`fixed_amount` integer,
	`closed_at` integer,
	`updated_at` integer NOT NULL,
	CONSTRAINT "overhead_months_mode_fields" CHECK(("overhead_months"."distribution" <> 'percent' OR "overhead_months"."percent_bp" >= 0)
        AND ("overhead_months"."distribution" <> 'fixed_per_order' OR "overhead_months"."fixed_amount" >= 0))
);
