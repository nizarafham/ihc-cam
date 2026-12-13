CREATE TABLE `company_item_prices` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`company_id` varchar(64) NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`unit_price` decimal(15,2) NOT NULL,
	`created_by` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `company_item_prices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `patient_transfers` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`patient_id` bigint unsigned NOT NULL,
	`from_company_id` varchar(64) NOT NULL,
	`from_employee_number` varchar(64),
	`from_department` varchar(255),
	`to_company_id` varchar(64) NOT NULL,
	`to_employee_number` varchar(64),
	`to_department` varchar(255),
	`transferred_by` varchar(36) NOT NULL,
	`transferred_at` datetime(3) NOT NULL,
	CONSTRAINT `patient_transfers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `purchase_receipts_supplier_idx` ON `purchase_receipts` (`supplier_id`);--> statement-breakpoint
ALTER TABLE `purchase_receipts` DROP INDEX `purchase_receipts_supplier_invoice_uq`;--> statement-breakpoint
ALTER TABLE `stock_request_shipments` ADD `unit_price` decimal(15,2);--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD `employee_number` varchar(64);--> statement-breakpoint
UPDATE `ihc_encounters` e INNER JOIN `patients` p ON p.`id` = e.`patient_id` SET e.`employee_number` = p.`employee_number`;--> statement-breakpoint
ALTER TABLE `dispensings` ADD `unit_price` decimal(15,2);--> statement-breakpoint
ALTER TABLE `company_item_prices` ADD CONSTRAINT `company_item_prices_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `company_item_prices` ADD CONSTRAINT `company_item_prices_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `patient_transfers` ADD CONSTRAINT `patient_transfers_patient_id_patients_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `patient_transfers` ADD CONSTRAINT `patient_transfers_transferred_by_user_id_fk` FOREIGN KEY (`transferred_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `company_item_prices_company_item_idx` ON `company_item_prices` (`company_id`,`item_id`);--> statement-breakpoint
CREATE INDEX `company_item_prices_item_idx` ON `company_item_prices` (`item_id`);--> statement-breakpoint
CREATE INDEX `company_item_prices_created_by_idx` ON `company_item_prices` (`created_by`);--> statement-breakpoint
CREATE INDEX `patient_transfers_patient_idx` ON `patient_transfers` (`patient_id`);--> statement-breakpoint
CREATE INDEX `patient_transfers_transferred_by_idx` ON `patient_transfers` (`transferred_by`);--> statement-breakpoint
CREATE INDEX `patients_name_birth_date_idx` ON `patients` (`name`,`birth_date`);--> statement-breakpoint
ALTER TABLE `purchase_receipt_lines` DROP COLUMN `unit_price`;--> statement-breakpoint
ALTER TABLE `purchase_receipts` DROP COLUMN `invoice_number`;--> statement-breakpoint
ALTER TABLE `dispensing_batches` DROP COLUMN `purchase_unit_price`;--> statement-breakpoint
ALTER TABLE `dispensing_batches` DROP COLUMN `purchase_unit_factor`;