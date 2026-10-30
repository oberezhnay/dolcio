CREATE TABLE `recipe_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`recipe_id` text NOT NULL,
	`position` integer NOT NULL,
	`ingredient_id` text,
	`sub_recipe_id` text,
	`qty` real NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sub_recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "recipe_lines_one_ref" CHECK(("recipe_lines"."ingredient_id" IS NULL) <> ("recipe_lines"."sub_recipe_id" IS NULL))
);
--> statement-breakpoint
CREATE INDEX `recipe_lines_recipe_idx` ON `recipe_lines` (`recipe_id`);--> statement-breakpoint
CREATE INDEX `recipe_lines_ingredient_idx` ON `recipe_lines` (`ingredient_id`);--> statement-breakpoint
CREATE INDEX `recipe_lines_sub_recipe_idx` ON `recipe_lines` (`sub_recipe_id`);--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`yield_qty` real NOT NULL,
	`yield_unit` text NOT NULL,
	`created_at` integer NOT NULL,
	`archived_at` integer
);
