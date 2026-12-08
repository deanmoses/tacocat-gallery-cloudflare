ALTER TABLE `item` ADD `share_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `item_share_id` ON `item` (`share_id`);