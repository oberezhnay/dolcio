CREATE TABLE `order_packaging` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`position` integer NOT NULL,
	`packaging_id` text NOT NULL,
	`name` text NOT NULL,
	`qty` real NOT NULL,
	`unit_cost` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`packaging_id`) REFERENCES `packaging_items`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "order_packaging_values" CHECK("order_packaging"."qty" > 0 AND "order_packaging"."unit_cost" >= 0)
);
--> statement-breakpoint
CREATE INDEX `order_packaging_order_idx` ON `order_packaging` (`order_id`);--> statement-breakpoint
CREATE INDEX `order_packaging_packaging_idx` ON `order_packaging` (`packaging_id`);--> statement-breakpoint
CREATE TABLE `packaging_items` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`unit_cost` integer NOT NULL,
	`stock_qty` integer,
	`created_at` integer NOT NULL,
	`archived_at` integer,
	CONSTRAINT "packaging_items_values" CHECK("packaging_items"."unit_cost" >= 0 AND ("packaging_items"."stock_qty" IS NULL OR "packaging_items"."stock_qty" >= 0))
);
--> statement-breakpoint
ALTER TABLE `ingredients` ADD `stock_qty` real;