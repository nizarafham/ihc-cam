ALTER TABLE `clinics` DROP INDEX `clinics_code_unique`;--> statement-breakpoint
ALTER TABLE `purchase_receipts` MODIFY COLUMN `number` varchar(96) NOT NULL;--> statement-breakpoint
ALTER TABLE `stock_requests` MODIFY COLUMN `number` varchar(96) NOT NULL;--> statement-breakpoint
ALTER TABLE `stock_returns` MODIFY COLUMN `number` varchar(96) NOT NULL;--> statement-breakpoint
ALTER TABLE `ihc_encounters` MODIFY COLUMN `number` varchar(96) NOT NULL;--> statement-breakpoint
ALTER TABLE `encounter_letters` MODIFY COLUMN `number` varchar(96) NOT NULL;--> statement-breakpoint
ALTER TABLE `document_counters` MODIFY COLUMN `code` varchar(64) NOT NULL;--> statement-breakpoint
-- Kode klinik diganti ID perusahaannya (D-80). Bagian jenis, tanggal, dan urutan tetap.
UPDATE `ihc_encounters` AS e JOIN `clinics` AS c ON c.`id` = e.`clinic_id`
SET e.`number` = CONCAT(LEFT(e.`number`, 3), c.`company_id`, SUBSTRING(e.`number`, CHAR_LENGTH(c.`code`) + 4))
WHERE e.`number` LIKE CONCAT(LEFT(e.`number`, 3), c.`code`, '-%');--> statement-breakpoint
UPDATE `encounter_letters` AS l
JOIN `ihc_encounters` AS e ON e.`id` = l.`encounter_id`
JOIN `clinics` AS c ON c.`id` = e.`clinic_id`
SET l.`number` = CONCAT(LEFT(l.`number`, 3), c.`company_id`, SUBSTRING(l.`number`, CHAR_LENGTH(c.`code`) + 4))
WHERE l.`number` LIKE CONCAT(LEFT(l.`number`, 3), c.`code`, '-%');--> statement-breakpoint
UPDATE `stock_requests` AS r
JOIN `inventory_locations` AS loc ON loc.`id` = r.`location_id`
JOIN `clinics` AS c ON c.`id` = loc.`clinic_id`
SET r.`number` = CONCAT(LEFT(r.`number`, 3), c.`company_id`, SUBSTRING(r.`number`, CHAR_LENGTH(c.`code`) + 4))
WHERE r.`number` LIKE CONCAT(LEFT(r.`number`, 3), c.`code`, '-%');--> statement-breakpoint
UPDATE `stock_returns` AS r
JOIN `inventory_locations` AS loc ON loc.`id` = r.`location_id`
JOIN `clinics` AS c ON c.`id` = loc.`clinic_id`
SET r.`number` = CONCAT(LEFT(r.`number`, 3), c.`company_id`, SUBSTRING(r.`number`, CHAR_LENGTH(c.`code`) + 4))
WHERE r.`number` LIKE CONCAT(LEFT(r.`number`, 3), c.`code`, '-%');--> statement-breakpoint
-- Penerimaan tetap memakai kode gudang CAM, jadi penghitungnya tidak ikut berubah.
UPDATE `document_counters` AS d JOIN `clinics` AS c ON c.`code` = d.`code`
SET d.`code` = c.`company_id`;--> statement-breakpoint
ALTER TABLE `clinics` DROP COLUMN `code`;