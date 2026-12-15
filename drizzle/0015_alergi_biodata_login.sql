CREATE TABLE `login_attempts` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`email` varchar(255) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `login_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `patient_transfers` ADD `from_job_title` varchar(255);--> statement-breakpoint
ALTER TABLE `patient_transfers` ADD `from_work_location` varchar(255);--> statement-breakpoint
ALTER TABLE `patient_transfers` ADD `to_job_title` varchar(255);--> statement-breakpoint
ALTER TABLE `patient_transfers` ADD `to_work_location` varchar(255);--> statement-breakpoint
ALTER TABLE `patients` ADD `job_title` varchar(255);--> statement-breakpoint
ALTER TABLE `patients` ADD `work_location` varchar(255);--> statement-breakpoint
ALTER TABLE `patients` ADD `phone` varchar(32);--> statement-breakpoint
ALTER TABLE `patients` ADD `address` varchar(500);--> statement-breakpoint
ALTER TABLE `patients` ADD `allergy_status` varchar(32) DEFAULT 'UNKNOWN' NOT NULL;--> statement-breakpoint
ALTER TABLE `patients` ADD `allergies` varchar(500);--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD `job_title` varchar(255);--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD `work_location` varchar(255);--> statement-breakpoint
ALTER TABLE `nursing_assessments` ADD `allergy_status` varchar(32) DEFAULT 'UNKNOWN' NOT NULL;--> statement-breakpoint
ALTER TABLE `nursing_assessments` ADD `routine_medication` text;--> statement-breakpoint
CREATE INDEX `login_attempts_email_idx` ON `login_attempts` (`email`,`created_at`);--> statement-breakpoint
CREATE INDEX `login_attempts_created_at_idx` ON `login_attempts` (`created_at`);--> statement-breakpoint
CREATE INDEX `inventory_batches_expires_on_idx` ON `inventory_batches` (`expires_on`);