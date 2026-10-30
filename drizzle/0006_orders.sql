CREATE TABLE `order_decor` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`position` integer NOT NULL,
	`decor_id` text,
	`name` text NOT NULL,
	`qty` real NOT NULL,
	`unit_cost` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`decor_id`) REFERENCES `decor_items`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "order_decor_values" CHECK("order_decor"."qty" > 0 AND "order_decor"."unit_cost" >= 0)
);
--> statement-breakpoint
CREATE INDEX `order_decor_order_idx` ON `order_decor` (`order_id`);--> statement-breakpoint
CREATE TABLE `order_line_ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`order_line_id` text NOT NULL,
	`position` integer NOT NULL,
	`ingredient_id` text NOT NULL,
	`qty` real NOT NULL,
	FOREIGN KEY (`order_line_id`) REFERENCES `order_lines`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "order_line_ingredients_qty" CHECK("order_line_ingredients"."qty" >= 0)
);
--> statement-breakpoint
CREATE INDEX `order_line_ingredients_line_idx` ON `order_line_ingredients` (`order_line_id`);--> statement-breakpoint
CREATE TABLE `order_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`position` integer NOT NULL,
	`assortment_item_id` text NOT NULL,
	`name` text NOT NULL,
	`sale_unit` text NOT NULL,
	`unit_weight` real,
	`amount` real NOT NULL,
	`price` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assortment_item_id`) REFERENCES `assortment_items`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "order_lines_amount" CHECK("order_lines"."amount" > 0 AND "order_lines"."price" >= 0)
);
--> statement-breakpoint
CREATE INDEX `order_lines_order_idx` ON `order_lines` (`order_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`client_name` text NOT NULL,
	`client_contact` text DEFAULT '' NOT NULL,
	`due_at` integer NOT NULL,
	`status` text NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`price` integer NOT NULL,
	`prepayment` integer DEFAULT 0 NOT NULL,
	`paid` integer DEFAULT false NOT NULL,
	`packaging_cost` integer DEFAULT 0 NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`direct_cost` integer DEFAULT 0 NOT NULL,
	`direct_frozen` integer DEFAULT false NOT NULL,
	`overhead_share` integer DEFAULT 0 NOT NULL,
	`cost_calculated_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "orders_amounts" CHECK("orders"."price" >= 0 AND "orders"."prepayment" >= 0 AND "orders"."packaging_cost" >= 0)
);
--> statement-breakpoint
CREATE INDEX `orders_due_idx` ON `orders` (`due_at`);