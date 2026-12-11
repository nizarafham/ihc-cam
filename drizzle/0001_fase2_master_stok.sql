CREATE TABLE `inventory_items` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`item_type` varchar(32) NOT NULL,
	`code` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`generic_name` varchar(255),
	`dosage_form` varchar(64),
	`strength` varchar(64),
	`category` varchar(64),
	`base_unit_id` bigint unsigned NOT NULL,
	`requires_batch` boolean NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `inventory_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `inventory_items_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `item_units` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`unit_id` bigint unsigned NOT NULL,
	`factor` int unsigned NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `item_units_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `units` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(32) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `units_id` PRIMARY KEY(`id`),
	CONSTRAINT `units_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `inventory_balances` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`batch_id` bigint unsigned NOT NULL,
	`qty` int NOT NULL DEFAULT 0,
	CONSTRAINT `inventory_balances_id` PRIMARY KEY(`id`),
	CONSTRAINT `inventory_balances_key_uq` UNIQUE(`location_id`,`item_id`,`batch_id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_batches` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`batch_number` varchar(64) NOT NULL,
	`expires_on` date,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `inventory_batches_id` PRIMARY KEY(`id`),
	CONSTRAINT `inventory_batches_item_batch_uq` UNIQUE(`item_id`,`batch_number`)
);
--> statement-breakpoint
CREATE TABLE `inventory_ledger` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`batch_id` bigint unsigned NOT NULL,
	`qty_delta` int NOT NULL,
	`txn_type` varchar(32) NOT NULL,
	`reference_type` varchar(32),
	`reference_id` bigint unsigned,
	`reason` varchar(500),
	`actor_user_id` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `inventory_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_locations` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`kind` varchar(32) NOT NULL,
	`clinic_id` bigint unsigned,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `inventory_locations_id` PRIMARY KEY(`id`),
	CONSTRAINT `inventory_locations_clinicId_unique` UNIQUE(`clinic_id`)
);
--> statement-breakpoint
CREATE TABLE `stock_minimums` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`min_qty` int unsigned NOT NULL,
	CONSTRAINT `stock_minimums_id` PRIMARY KEY(`id`),
	CONSTRAINT `stock_minimums_location_item_uq` UNIQUE(`location_id`,`item_id`)
);
--> statement-breakpoint
CREATE TABLE `purchase_receipt_lines` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`receipt_id` bigint unsigned NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`batch_id` bigint unsigned NOT NULL,
	`item_unit_id` bigint unsigned NOT NULL,
	`unit_factor` int unsigned NOT NULL,
	`qty` int unsigned NOT NULL,
	`qty_base` int unsigned NOT NULL,
	`unit_price` decimal(15,2) NOT NULL,
	CONSTRAINT `purchase_receipt_lines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `purchase_receipts` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`supplier_id` bigint unsigned NOT NULL,
	`invoice_number` varchar(64) NOT NULL,
	`received_on` date NOT NULL,
	`note` varchar(500),
	`created_by` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `purchase_receipts_id` PRIMARY KEY(`id`),
	CONSTRAINT `purchase_receipts_supplier_invoice_uq` UNIQUE(`supplier_id`,`invoice_number`)
);
--> statement-breakpoint
CREATE TABLE `suppliers` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`phone` varchar(32),
	`address` varchar(500),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `suppliers_id` PRIMARY KEY(`id`),
	CONSTRAINT `suppliers_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `stock_request_items` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`request_id` bigint unsigned NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`item_unit_id` bigint unsigned NOT NULL,
	`unit_factor` int unsigned NOT NULL,
	`qty_requested` int unsigned NOT NULL,
	`qty_requested_base` int unsigned NOT NULL,
	`qty_approved_base` int unsigned,
	CONSTRAINT `stock_request_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stock_request_shipments` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`request_item_id` bigint unsigned NOT NULL,
	`batch_id` bigint unsigned NOT NULL,
	`qty_shipped_base` int unsigned NOT NULL,
	`qty_received_base` int unsigned,
	CONSTRAINT `stock_request_shipments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stock_requests` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`status` varchar(32) NOT NULL,
	`note` varchar(500),
	`requested_by` varchar(36) NOT NULL,
	`requested_at` datetime(3) NOT NULL,
	`reviewed_by` varchar(36),
	`reviewed_at` datetime(3),
	`review_reason` varchar(500),
	`shipped_by` varchar(36),
	`shipped_at` datetime(3),
	`ship_reason` varchar(500),
	`received_by` varchar(36),
	`received_at` datetime(3),
	CONSTRAINT `stock_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stock_return_lines` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`return_id` bigint unsigned NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`batch_id` bigint unsigned NOT NULL,
	`qty_sent_base` int unsigned NOT NULL,
	`qty_received_base` int unsigned,
	CONSTRAINT `stock_return_lines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stock_returns` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`location_id` bigint unsigned NOT NULL,
	`status` varchar(32) NOT NULL,
	`reason` varchar(500) NOT NULL,
	`sent_by` varchar(36) NOT NULL,
	`sent_at` datetime(3) NOT NULL,
	`received_by` varchar(36),
	`received_at` datetime(3),
	CONSTRAINT `stock_returns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_base_unit_id_units_id_fk` FOREIGN KEY (`base_unit_id`) REFERENCES `units`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `item_units` ADD CONSTRAINT `item_units_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `item_units` ADD CONSTRAINT `item_units_unit_id_units_id_fk` FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_balances` ADD CONSTRAINT `inventory_balances_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_balances` ADD CONSTRAINT `inventory_balances_location_id_inventory_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_balances` ADD CONSTRAINT `inventory_balances_batch_id_inventory_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_batches` ADD CONSTRAINT `inventory_batches_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_ledger` ADD CONSTRAINT `inventory_ledger_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_ledger` ADD CONSTRAINT `inventory_ledger_location_id_inventory_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_ledger` ADD CONSTRAINT `inventory_ledger_batch_id_inventory_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_ledger` ADD CONSTRAINT `inventory_ledger_actor_user_id_user_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_locations` ADD CONSTRAINT `inventory_locations_clinic_id_clinics_id_fk` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD CONSTRAINT `stock_minimums_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD CONSTRAINT `stock_minimums_location_id_inventory_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `purchase_receipt_lines` ADD CONSTRAINT `purchase_receipt_lines_receipt_id_purchase_receipts_id_fk` FOREIGN KEY (`receipt_id`) REFERENCES `purchase_receipts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `purchase_receipt_lines` ADD CONSTRAINT `purchase_receipt_lines_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `purchase_receipt_lines` ADD CONSTRAINT `purchase_receipt_lines_batch_id_inventory_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `purchase_receipt_lines` ADD CONSTRAINT `purchase_receipt_lines_item_unit_id_item_units_id_fk` FOREIGN KEY (`item_unit_id`) REFERENCES `item_units`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `purchase_receipts` ADD CONSTRAINT `purchase_receipts_supplier_id_suppliers_id_fk` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `purchase_receipts` ADD CONSTRAINT `purchase_receipts_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_request_items` ADD CONSTRAINT `stock_request_items_request_id_stock_requests_id_fk` FOREIGN KEY (`request_id`) REFERENCES `stock_requests`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_request_items` ADD CONSTRAINT `stock_request_items_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_request_items` ADD CONSTRAINT `stock_request_items_item_unit_id_item_units_id_fk` FOREIGN KEY (`item_unit_id`) REFERENCES `item_units`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_request_shipments` ADD CONSTRAINT `stock_request_shipments_batch_id_inventory_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_request_shipments` ADD CONSTRAINT `stock_request_shipments_request_item_fk` FOREIGN KEY (`request_item_id`) REFERENCES `stock_request_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_requests` ADD CONSTRAINT `stock_requests_location_id_inventory_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_requests` ADD CONSTRAINT `stock_requests_requested_by_user_id_fk` FOREIGN KEY (`requested_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_requests` ADD CONSTRAINT `stock_requests_reviewed_by_user_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_requests` ADD CONSTRAINT `stock_requests_shipped_by_user_id_fk` FOREIGN KEY (`shipped_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_requests` ADD CONSTRAINT `stock_requests_received_by_user_id_fk` FOREIGN KEY (`received_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_return_lines` ADD CONSTRAINT `stock_return_lines_return_id_stock_returns_id_fk` FOREIGN KEY (`return_id`) REFERENCES `stock_returns`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_return_lines` ADD CONSTRAINT `stock_return_lines_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_return_lines` ADD CONSTRAINT `stock_return_lines_batch_id_inventory_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_returns` ADD CONSTRAINT `stock_returns_location_id_inventory_locations_id_fk` FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_returns` ADD CONSTRAINT `stock_returns_sent_by_user_id_fk` FOREIGN KEY (`sent_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_returns` ADD CONSTRAINT `stock_returns_received_by_user_id_fk` FOREIGN KEY (`received_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `inventory_items_type_idx` ON `inventory_items` (`item_type`);--> statement-breakpoint
CREATE INDEX `inventory_items_base_unit_idx` ON `inventory_items` (`base_unit_id`);--> statement-breakpoint
CREATE INDEX `item_units_item_idx` ON `item_units` (`item_id`);--> statement-breakpoint
CREATE INDEX `item_units_unit_idx` ON `item_units` (`unit_id`);--> statement-breakpoint
CREATE INDEX `inventory_balances_item_idx` ON `inventory_balances` (`item_id`);--> statement-breakpoint
CREATE INDEX `inventory_balances_batch_idx` ON `inventory_balances` (`batch_id`);--> statement-breakpoint
CREATE INDEX `inventory_ledger_location_item_idx` ON `inventory_ledger` (`location_id`,`item_id`);--> statement-breakpoint
CREATE INDEX `inventory_ledger_item_idx` ON `inventory_ledger` (`item_id`);--> statement-breakpoint
CREATE INDEX `inventory_ledger_batch_idx` ON `inventory_ledger` (`batch_id`);--> statement-breakpoint
CREATE INDEX `inventory_ledger_reference_idx` ON `inventory_ledger` (`reference_type`,`reference_id`);--> statement-breakpoint
CREATE INDEX `inventory_ledger_actor_idx` ON `inventory_ledger` (`actor_user_id`);--> statement-breakpoint
CREATE INDEX `inventory_locations_kind_idx` ON `inventory_locations` (`kind`);--> statement-breakpoint
CREATE INDEX `stock_minimums_item_idx` ON `stock_minimums` (`item_id`);--> statement-breakpoint
CREATE INDEX `purchase_receipt_lines_receipt_idx` ON `purchase_receipt_lines` (`receipt_id`);--> statement-breakpoint
CREATE INDEX `purchase_receipt_lines_item_idx` ON `purchase_receipt_lines` (`item_id`);--> statement-breakpoint
CREATE INDEX `purchase_receipt_lines_batch_idx` ON `purchase_receipt_lines` (`batch_id`);--> statement-breakpoint
CREATE INDEX `purchase_receipt_lines_item_unit_idx` ON `purchase_receipt_lines` (`item_unit_id`);--> statement-breakpoint
CREATE INDEX `purchase_receipts_received_on_idx` ON `purchase_receipts` (`received_on`);--> statement-breakpoint
CREATE INDEX `purchase_receipts_created_by_idx` ON `purchase_receipts` (`created_by`);--> statement-breakpoint
CREATE INDEX `stock_request_items_request_idx` ON `stock_request_items` (`request_id`);--> statement-breakpoint
CREATE INDEX `stock_request_items_item_idx` ON `stock_request_items` (`item_id`);--> statement-breakpoint
CREATE INDEX `stock_request_items_item_unit_idx` ON `stock_request_items` (`item_unit_id`);--> statement-breakpoint
CREATE INDEX `stock_request_shipments_request_item_idx` ON `stock_request_shipments` (`request_item_id`);--> statement-breakpoint
CREATE INDEX `stock_request_shipments_batch_idx` ON `stock_request_shipments` (`batch_id`);--> statement-breakpoint
CREATE INDEX `stock_requests_location_status_idx` ON `stock_requests` (`location_id`,`status`);--> statement-breakpoint
CREATE INDEX `stock_requests_status_idx` ON `stock_requests` (`status`);--> statement-breakpoint
CREATE INDEX `stock_requests_requested_by_idx` ON `stock_requests` (`requested_by`);--> statement-breakpoint
CREATE INDEX `stock_requests_reviewed_by_idx` ON `stock_requests` (`reviewed_by`);--> statement-breakpoint
CREATE INDEX `stock_requests_shipped_by_idx` ON `stock_requests` (`shipped_by`);--> statement-breakpoint
CREATE INDEX `stock_requests_received_by_idx` ON `stock_requests` (`received_by`);--> statement-breakpoint
CREATE INDEX `stock_return_lines_return_idx` ON `stock_return_lines` (`return_id`);--> statement-breakpoint
CREATE INDEX `stock_return_lines_item_idx` ON `stock_return_lines` (`item_id`);--> statement-breakpoint
CREATE INDEX `stock_return_lines_batch_idx` ON `stock_return_lines` (`batch_id`);--> statement-breakpoint
CREATE INDEX `stock_returns_location_status_idx` ON `stock_returns` (`location_id`,`status`);--> statement-breakpoint
CREATE INDEX `stock_returns_status_idx` ON `stock_returns` (`status`);--> statement-breakpoint
CREATE INDEX `stock_returns_sent_by_idx` ON `stock_returns` (`sent_by`);--> statement-breakpoint
CREATE INDEX `stock_returns_received_by_idx` ON `stock_returns` (`received_by`);