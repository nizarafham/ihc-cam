CREATE TABLE `patients` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`company_id` varchar(64) NOT NULL,
	`employee_number` varchar(64),
	`name` varchar(255) NOT NULL,
	`birth_date` date NOT NULL,
	`sex` varchar(16) NOT NULL,
	`department` varchar(255),
	`email` varchar(255),
	`created_by` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `patients_id` PRIMARY KEY(`id`),
	CONSTRAINT `patients_company_employee_uq` UNIQUE(`company_id`,`employee_number`)
);
--> statement-breakpoint
CREATE TABLE `diagnoses` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`kind` varchar(16) NOT NULL,
	`icd10_code` varchar(8) NOT NULL,
	`name` varchar(255) NOT NULL,
	CONSTRAINT `diagnoses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `encounter_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`from_status` varchar(32),
	`to_status` varchar(32) NOT NULL,
	`actor_user_id` varchar(36) NOT NULL,
	`note` text,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `encounter_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `encounter_notes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`kind` varchar(16) NOT NULL,
	`text` text NOT NULL,
	`reason` varchar(500),
	`author_user_id` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `encounter_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fitness_status_changes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`patient_id` bigint unsigned NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`mcu_encounter_id` varchar(64),
	`status_before` varchar(32) NOT NULL,
	`status_after` varchar(32) NOT NULL,
	`reason` text NOT NULL,
	`decided_by` varchar(36) NOT NULL,
	`decided_at` datetime(3) NOT NULL,
	CONSTRAINT `fitness_status_changes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `follow_up_records` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`due_on` date NOT NULL,
	`status` varchar(32) NOT NULL,
	`visit_encounter_id` bigint unsigned,
	`closed_by` varchar(36),
	`closed_at` datetime(3),
	`close_reason` varchar(500),
	CONSTRAINT `follow_up_records_id` PRIMARY KEY(`id`),
	CONSTRAINT `follow_up_records_encounter_uq` UNIQUE(`encounter_id`),
	CONSTRAINT `follow_up_records_visit_uq` UNIQUE(`visit_encounter_id`)
);
--> statement-breakpoint
CREATE TABLE `icd10_codes` (
	`code` varchar(8) NOT NULL,
	`name` varchar(255) NOT NULL,
	CONSTRAINT `icd10_codes_code` PRIMARY KEY(`code`)
);
--> statement-breakpoint
CREATE TABLE `ihc_encounters` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`patient_id` bigint unsigned NOT NULL,
	`clinic_id` bigint unsigned NOT NULL,
	`company_id` varchar(64) NOT NULL,
	`department` varchar(255),
	`status` varchar(32) NOT NULL,
	`is_work_accident` boolean NOT NULL DEFAULT false,
	`doctor_id` varchar(36),
	`checked_in_by` varchar(36) NOT NULL,
	`checked_in_at` datetime(3) NOT NULL,
	`outcome` varchar(32),
	`closing_note` text,
	`ended_by` varchar(36),
	`ended_at` datetime(3),
	CONSTRAINT `ihc_encounters_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `nursing_assessments` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`triage` varchar(16) NOT NULL,
	`chief_complaint` text NOT NULL,
	`history` text,
	`allergies` text,
	`work_risk` text,
	`systolic` int unsigned,
	`diastolic` int unsigned,
	`pulse` int unsigned,
	`respiratory_rate` int unsigned,
	`temperature` decimal(4,1),
	`oxygen_saturation` int unsigned,
	`weight_kg` decimal(5,1),
	`height_cm` decimal(5,1),
	`updated_by` varchar(36) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `nursing_assessments_id` PRIMARY KEY(`id`),
	CONSTRAINT `nursing_assessments_encounterId_unique` UNIQUE(`encounter_id`)
);
--> statement-breakpoint
CREATE TABLE `soap_notes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`subjective` text NOT NULL,
	`objective` text NOT NULL,
	`assessment` text NOT NULL,
	`plan` text NOT NULL,
	`work_relatedness` varchar(32) NOT NULL,
	`updated_by` varchar(36) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `soap_notes_id` PRIMARY KEY(`id`),
	CONSTRAINT `soap_notes_encounterId_unique` UNIQUE(`encounter_id`)
);
--> statement-breakpoint
CREATE TABLE `dispensing_batches` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`dispensing_id` bigint unsigned NOT NULL,
	`batch_id` bigint unsigned NOT NULL,
	`qty_base` int unsigned NOT NULL,
	`purchase_unit_price` decimal(15,2),
	`purchase_unit_factor` int unsigned,
	CONSTRAINT `dispensing_batches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dispensings` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`item_id` bigint unsigned NOT NULL,
	`item_unit_id` bigint unsigned NOT NULL,
	`unit_factor` int unsigned NOT NULL,
	`qty` int unsigned NOT NULL,
	`instructions` varchar(500),
	`given_by` varchar(36) NOT NULL,
	`given_at` datetime(3) NOT NULL,
	`cancelled_by` varchar(36),
	`cancelled_at` datetime(3),
	`cancel_reason` varchar(500),
	CONSTRAINT `dispensings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `encounter_letters` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`encounter_id` bigint unsigned NOT NULL,
	`type` varchar(32) NOT NULL,
	`content` json NOT NULL,
	`issued_by` varchar(36) NOT NULL,
	`issued_at` datetime(3) NOT NULL,
	`voided_by` varchar(36),
	`voided_at` datetime(3),
	`void_reason` varchar(500),
	CONSTRAINT `encounter_letters_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `patients` ADD CONSTRAINT `patients_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `diagnoses` ADD CONSTRAINT `diagnoses_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_events` ADD CONSTRAINT `encounter_events_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_events` ADD CONSTRAINT `encounter_events_actor_user_id_user_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_notes` ADD CONSTRAINT `encounter_notes_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_notes` ADD CONSTRAINT `encounter_notes_author_user_id_user_id_fk` FOREIGN KEY (`author_user_id`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fitness_status_changes` ADD CONSTRAINT `fitness_status_changes_patient_id_patients_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fitness_status_changes` ADD CONSTRAINT `fitness_status_changes_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `fitness_status_changes` ADD CONSTRAINT `fitness_status_changes_decided_by_user_id_fk` FOREIGN KEY (`decided_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follow_up_records` ADD CONSTRAINT `follow_up_records_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follow_up_records` ADD CONSTRAINT `follow_up_records_visit_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`visit_encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follow_up_records` ADD CONSTRAINT `follow_up_records_closed_by_user_id_fk` FOREIGN KEY (`closed_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD CONSTRAINT `ihc_encounters_patient_id_patients_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD CONSTRAINT `ihc_encounters_clinic_id_clinics_id_fk` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD CONSTRAINT `ihc_encounters_doctor_id_user_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD CONSTRAINT `ihc_encounters_checked_in_by_user_id_fk` FOREIGN KEY (`checked_in_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD CONSTRAINT `ihc_encounters_ended_by_user_id_fk` FOREIGN KEY (`ended_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nursing_assessments` ADD CONSTRAINT `nursing_assessments_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nursing_assessments` ADD CONSTRAINT `nursing_assessments_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `soap_notes` ADD CONSTRAINT `soap_notes_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `soap_notes` ADD CONSTRAINT `soap_notes_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dispensing_batches` ADD CONSTRAINT `dispensing_batches_dispensing_id_dispensings_id_fk` FOREIGN KEY (`dispensing_id`) REFERENCES `dispensings`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dispensing_batches` ADD CONSTRAINT `dispensing_batches_batch_id_inventory_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dispensings` ADD CONSTRAINT `dispensings_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dispensings` ADD CONSTRAINT `dispensings_item_id_inventory_items_id_fk` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dispensings` ADD CONSTRAINT `dispensings_item_unit_id_item_units_id_fk` FOREIGN KEY (`item_unit_id`) REFERENCES `item_units`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dispensings` ADD CONSTRAINT `dispensings_given_by_user_id_fk` FOREIGN KEY (`given_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `dispensings` ADD CONSTRAINT `dispensings_cancelled_by_user_id_fk` FOREIGN KEY (`cancelled_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_letters` ADD CONSTRAINT `encounter_letters_encounter_id_ihc_encounters_id_fk` FOREIGN KEY (`encounter_id`) REFERENCES `ihc_encounters`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_letters` ADD CONSTRAINT `encounter_letters_issued_by_user_id_fk` FOREIGN KEY (`issued_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `encounter_letters` ADD CONSTRAINT `encounter_letters_voided_by_user_id_fk` FOREIGN KEY (`voided_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `patients_company_name_idx` ON `patients` (`company_id`,`name`);--> statement-breakpoint
CREATE INDEX `patients_created_by_idx` ON `patients` (`created_by`);--> statement-breakpoint
CREATE INDEX `diagnoses_encounter_idx` ON `diagnoses` (`encounter_id`);--> statement-breakpoint
CREATE INDEX `encounter_events_encounter_idx` ON `encounter_events` (`encounter_id`);--> statement-breakpoint
CREATE INDEX `encounter_events_actor_idx` ON `encounter_events` (`actor_user_id`);--> statement-breakpoint
CREATE INDEX `encounter_notes_encounter_idx` ON `encounter_notes` (`encounter_id`);--> statement-breakpoint
CREATE INDEX `encounter_notes_author_idx` ON `encounter_notes` (`author_user_id`);--> statement-breakpoint
CREATE INDEX `fitness_status_changes_patient_idx` ON `fitness_status_changes` (`patient_id`);--> statement-breakpoint
CREATE INDEX `fitness_status_changes_encounter_idx` ON `fitness_status_changes` (`encounter_id`);--> statement-breakpoint
CREATE INDEX `fitness_status_changes_decided_by_idx` ON `fitness_status_changes` (`decided_by`);--> statement-breakpoint
CREATE INDEX `follow_up_records_status_due_idx` ON `follow_up_records` (`status`,`due_on`);--> statement-breakpoint
CREATE INDEX `follow_up_records_closed_by_idx` ON `follow_up_records` (`closed_by`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_company_status_idx` ON `ihc_encounters` (`company_id`,`status`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_company_checked_in_idx` ON `ihc_encounters` (`company_id`,`checked_in_at`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_patient_idx` ON `ihc_encounters` (`patient_id`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_clinic_idx` ON `ihc_encounters` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_doctor_idx` ON `ihc_encounters` (`doctor_id`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_checked_in_by_idx` ON `ihc_encounters` (`checked_in_by`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_ended_by_idx` ON `ihc_encounters` (`ended_by`);--> statement-breakpoint
CREATE INDEX `nursing_assessments_updated_by_idx` ON `nursing_assessments` (`updated_by`);--> statement-breakpoint
CREATE INDEX `soap_notes_updated_by_idx` ON `soap_notes` (`updated_by`);--> statement-breakpoint
CREATE INDEX `dispensing_batches_dispensing_idx` ON `dispensing_batches` (`dispensing_id`);--> statement-breakpoint
CREATE INDEX `dispensing_batches_batch_idx` ON `dispensing_batches` (`batch_id`);--> statement-breakpoint
CREATE INDEX `dispensings_encounter_idx` ON `dispensings` (`encounter_id`);--> statement-breakpoint
CREATE INDEX `dispensings_item_idx` ON `dispensings` (`item_id`);--> statement-breakpoint
CREATE INDEX `dispensings_item_unit_idx` ON `dispensings` (`item_unit_id`);--> statement-breakpoint
CREATE INDEX `dispensings_given_by_idx` ON `dispensings` (`given_by`);--> statement-breakpoint
CREATE INDEX `dispensings_cancelled_by_idx` ON `dispensings` (`cancelled_by`);--> statement-breakpoint
CREATE INDEX `encounter_letters_encounter_idx` ON `encounter_letters` (`encounter_id`);--> statement-breakpoint
CREATE INDEX `encounter_letters_issued_by_idx` ON `encounter_letters` (`issued_by`);--> statement-breakpoint
CREATE INDEX `encounter_letters_voided_by_idx` ON `encounter_letters` (`voided_by`);