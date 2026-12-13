CREATE TABLE `item_photos` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`content_type` varchar(32) NOT NULL,
	`size_bytes` int unsigned NOT NULL,
	`content` mediumblob NOT NULL,
	`created_by` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_by` varchar(36),
	`updated_at` datetime(3),
	CONSTRAINT `item_photos_id` PRIMARY KEY(`id`),
	CONSTRAINT `item_photos_itemId_unique` UNIQUE(`item_id`)
);
--> statement-breakpoint
ALTER TABLE `item_photos` ADD CONSTRAINT `item_photos_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `item_photos` ADD CONSTRAINT `item_photos_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `item_photos` ADD CONSTRAINT `item_photos_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `item_photos_created_by_idx` ON `item_photos` (`created_by`);--> statement-breakpoint
CREATE INDEX `item_photos_updated_by_idx` ON `item_photos` (`updated_by`);