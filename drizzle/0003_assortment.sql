CREATE TABLE `assortment_items` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`recipe_id` text NOT NULL,
	`sale_unit` text NOT NULL,
	`unit_weight` real,
	`default_price` integer NOT NULL,
	`created_at` integer NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "assortment_items_piece_weight" CHECK("assortment_items"."sale_unit" <> 'pcs' OR "assortment_items"."unit_weight" > 0)
);
--> statement-breakpoint
CREATE INDEX `assortment_items_recipe_idx` ON `assortment_items` (`recipe_id`);