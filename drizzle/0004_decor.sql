CREATE TABLE `decor_items` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`recipe_id` text,
	`recipe_qty` real,
	`manual_cost` integer,
	`created_at` integer NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "decor_items_kind_fields" CHECK(("decor_items"."kind" = 'recipe' AND "decor_items"."recipe_id" IS NOT NULL AND "decor_items"."recipe_qty" > 0 AND "decor_items"."manual_cost" IS NULL)
        OR ("decor_items"."kind" = 'manual' AND "decor_items"."manual_cost" >= 0 AND "decor_items"."recipe_id" IS NULL AND "decor_items"."recipe_qty" IS NULL))
);
--> statement-breakpoint
CREATE INDEX `decor_items_recipe_idx` ON `decor_items` (`recipe_id`);