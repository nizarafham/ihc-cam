ALTER TABLE `clinics` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `clinics` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `clinics` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `user_roles` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `user_roles` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `inventory_items` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `inventory_items` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `inventory_items` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `item_units` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `item_units` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `item_units` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `units` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `units` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `units` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `inventory_locations` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD `created_at` datetime(3);--> statement-breakpoint
-- Baris lama diisi waktu migrasi; NOT NULL dipasang setelahnya supaya ALTER tidak gagal di tabel berisi.
UPDATE `stock_minimums` SET `created_at` = UTC_TIMESTAMP(3);--> statement-breakpoint
ALTER TABLE `stock_minimums` MODIFY `created_at` datetime(3) NOT NULL;--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `suppliers` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `suppliers` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `suppliers` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `patients` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `patients` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `nursing_assessments` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `nursing_assessments` ADD `created_at` datetime(3);--> statement-breakpoint
-- Pengisi pertama baris lama tidak tersimpan di baris; dipakai pengubah terakhir (riwayat lengkap ada di audit_logs).
UPDATE `nursing_assessments` SET `created_by` = `updated_by`, `created_at` = `updated_at`;--> statement-breakpoint
ALTER TABLE `nursing_assessments` MODIFY `created_by` varchar(36) NOT NULL;--> statement-breakpoint
ALTER TABLE `nursing_assessments` MODIFY `created_at` datetime(3) NOT NULL;--> statement-breakpoint
ALTER TABLE `soap_notes` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `soap_notes` ADD `created_at` datetime(3);--> statement-breakpoint
UPDATE `soap_notes` SET `created_by` = `updated_by`, `created_at` = `updated_at`;--> statement-breakpoint
ALTER TABLE `soap_notes` MODIFY `created_by` varchar(36) NOT NULL;--> statement-breakpoint
ALTER TABLE `soap_notes` MODIFY `created_at` datetime(3) NOT NULL;--> statement-breakpoint
ALTER TABLE `procedures` ADD `created_by` varchar(36);--> statement-breakpoint
ALTER TABLE `procedures` ADD `updated_by` varchar(36);--> statement-breakpoint
ALTER TABLE `procedures` ADD `updated_at` datetime(3);--> statement-breakpoint
ALTER TABLE `clinics` ADD CONSTRAINT `clinics_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `clinics` ADD CONSTRAINT `clinics_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `item_units` ADD CONSTRAINT `item_units_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `item_units` ADD CONSTRAINT `item_units_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `units` ADD CONSTRAINT `units_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `units` ADD CONSTRAINT `units_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_locations` ADD CONSTRAINT `inventory_locations_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD CONSTRAINT `stock_minimums_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stock_minimums` ADD CONSTRAINT `stock_minimums_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `suppliers` ADD CONSTRAINT `suppliers_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `suppliers` ADD CONSTRAINT `suppliers_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `patients` ADD CONSTRAINT `patients_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD CONSTRAINT `ihc_encounters_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `nursing_assessments` ADD CONSTRAINT `nursing_assessments_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `soap_notes` ADD CONSTRAINT `soap_notes_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `procedures` ADD CONSTRAINT `procedures_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `procedures` ADD CONSTRAINT `procedures_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `clinics_created_by_idx` ON `clinics` (`created_by`);--> statement-breakpoint
CREATE INDEX `clinics_updated_by_idx` ON `clinics` (`updated_by`);--> statement-breakpoint
CREATE INDEX `user_roles_updated_by_idx` ON `user_roles` (`updated_by`);--> statement-breakpoint
CREATE INDEX `inventory_items_created_by_idx` ON `inventory_items` (`created_by`);--> statement-breakpoint
CREATE INDEX `inventory_items_updated_by_idx` ON `inventory_items` (`updated_by`);--> statement-breakpoint
CREATE INDEX `item_units_created_by_idx` ON `item_units` (`created_by`);--> statement-breakpoint
CREATE INDEX `item_units_updated_by_idx` ON `item_units` (`updated_by`);--> statement-breakpoint
CREATE INDEX `units_created_by_idx` ON `units` (`created_by`);--> statement-breakpoint
CREATE INDEX `units_updated_by_idx` ON `units` (`updated_by`);--> statement-breakpoint
CREATE INDEX `inventory_locations_created_by_idx` ON `inventory_locations` (`created_by`);--> statement-breakpoint
CREATE INDEX `stock_minimums_created_by_idx` ON `stock_minimums` (`created_by`);--> statement-breakpoint
CREATE INDEX `stock_minimums_updated_by_idx` ON `stock_minimums` (`updated_by`);--> statement-breakpoint
CREATE INDEX `suppliers_created_by_idx` ON `suppliers` (`created_by`);--> statement-breakpoint
CREATE INDEX `suppliers_updated_by_idx` ON `suppliers` (`updated_by`);--> statement-breakpoint
CREATE INDEX `patients_updated_by_idx` ON `patients` (`updated_by`);--> statement-breakpoint
CREATE INDEX `ihc_encounters_updated_by_idx` ON `ihc_encounters` (`updated_by`);--> statement-breakpoint
CREATE INDEX `nursing_assessments_created_by_idx` ON `nursing_assessments` (`created_by`);--> statement-breakpoint
CREATE INDEX `soap_notes_created_by_idx` ON `soap_notes` (`created_by`);--> statement-breakpoint
CREATE INDEX `procedures_created_by_idx` ON `procedures` (`created_by`);--> statement-breakpoint
CREATE INDEX `procedures_updated_by_idx` ON `procedures` (`updated_by`);