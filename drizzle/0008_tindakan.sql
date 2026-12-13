CREATE TABLE `company_procedure_prices` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`company_id` varchar(64) NOT NULL,
	`procedure_id` bigint unsigned NOT NULL,
	`unit_price` decimal(15,2) NOT NULL,
	`created_by` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `company_procedure_prices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `encounter_procedures` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`procedure_id` bigint unsigned NOT NULL,
	`qty` int unsigned NOT NULL,
	`unit_price` decimal(15,2),
	`note` varchar(500),
	`performed_by` varchar(36) NOT NULL,
	`performed_at` datetime(3) NOT NULL,
	`cancelled_by` varchar(36),
	`cancelled_at` datetime(3),
	`cancel_reason` varchar(500),
	CONSTRAINT `encounter_procedures_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `procedures` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`code` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `procedures_id` PRIMARY KEY(`id`),
	CONSTRAINT `procedures_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `company_procedure_prices` ADD CONSTRAINT `company_procedure_prices_procedure_id_procedures_id_fk` FOREIGN KEY (`procedure_id`) REFERENCES `procedures`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `company_procedure_prices` ADD CONSTRAINT `company_procedure_prices_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_procedures` ADD CONSTRAINT `encounter_procedures_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_procedures` ADD CONSTRAINT `encounter_procedures_procedure_id_procedures_id_fk` FOREIGN KEY (`procedure_id`) REFERENCES `procedures`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_procedures` ADD CONSTRAINT `encounter_procedures_performed_by_user_id_fk` FOREIGN KEY (`performed_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_procedures` ADD CONSTRAINT `encounter_procedures_cancelled_by_user_id_fk` FOREIGN KEY (`cancelled_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `company_procedure_prices_company_procedure_idx` ON `company_procedure_prices` (`company_id`,`procedure_id`);--> statement-breakpoint
CREATE INDEX `company_procedure_prices_procedure_idx` ON `company_procedure_prices` (`procedure_id`);--> statement-breakpoint
CREATE INDEX `company_procedure_prices_created_by_idx` ON `company_procedure_prices` (`created_by`);--> statement-breakpoint
CREATE INDEX `encounter_procedures_encounter_idx` ON `encounter_procedures` (`encounter_id`);--> statement-breakpoint
CREATE INDEX `encounter_procedures_procedure_idx` ON `encounter_procedures` (`procedure_id`);--> statement-breakpoint
CREATE INDEX `encounter_procedures_performed_by_idx` ON `encounter_procedures` (`performed_by`);--> statement-breakpoint
CREATE INDEX `encounter_procedures_cancelled_by_idx` ON `encounter_procedures` (`cancelled_by`);