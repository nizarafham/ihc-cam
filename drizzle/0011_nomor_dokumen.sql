CREATE TABLE `document_counters` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`prefix` varchar(8) NOT NULL,
	`code` varchar(10) NOT NULL,
	`day` date NOT NULL,
	`last_sequence` int NOT NULL,
	CONSTRAINT `document_counters_id` PRIMARY KEY(`id`),
	CONSTRAINT `document_counters_prefix_code_day_uq` UNIQUE(`prefix`,`code`,`day`)
);
--> statement-breakpoint
ALTER TABLE `clinics` ADD `code` varchar(10);--> statement-breakpoint
-- Klinik lama memakai ID perusahaannya tanpa tanda baca, misalnya CMP-001 menjadi CMP001 (D-79).
UPDATE `clinics` SET `code` = LEFT(UPPER(REGEXP_REPLACE(`company_id`, '[^A-Za-z0-9]', '')), 10);--> statement-breakpoint
ALTER TABLE `clinics` MODIFY `code` varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE `clinics` ADD CONSTRAINT `clinics_code_unique` UNIQUE(`code`);--> statement-breakpoint
-- Dokumen lama dinomori ulang dengan aturan yang sama: tanggal Jakarta (UTC+7, tanpa DST) saat
-- dokumen dibuat, urutan per kode per hari mengikuti urutan id.
ALTER TABLE `ihc_encounters` ADD `number` varchar(40);--> statement-breakpoint
UPDATE `ihc_encounters` AS `target`
JOIN (
	SELECT
		`e`.`id`,
		`c`.`code`,
		DATE(DATE_ADD(`e`.`checked_in_at`, INTERVAL 7 HOUR)) AS `day`,
		ROW_NUMBER() OVER (
			PARTITION BY `c`.`code`, DATE(DATE_ADD(`e`.`checked_in_at`, INTERVAL 7 HOUR))
			ORDER BY `e`.`id`
		) AS `seq`
	FROM `ihc_encounters` AS `e`
	JOIN `clinics` AS `c` ON `c`.`id` = `e`.`clinic_id`
) AS `n` ON `n`.`id` = `target`.`id`
SET `target`.`number` = CONCAT_WS('-', 'KJ', `n`.`code`, DATE_FORMAT(`n`.`day`, '%Y%m%d'), LPAD(`n`.`seq`, GREATEST(4, LENGTH(`n`.`seq`)), '0'));--> statement-breakpoint
ALTER TABLE `ihc_encounters` MODIFY `number` varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE `ihc_encounters` ADD CONSTRAINT `ihc_encounters_number_unique` UNIQUE(`number`);--> statement-breakpoint
ALTER TABLE `encounter_letters` ADD `number` varchar(40);--> statement-breakpoint
UPDATE `encounter_letters` AS `target`
JOIN (
	SELECT
		`l`.`id`,
		IF(`l`.`type` = 'SICK_LEAVE', 'SS', 'SR') AS `prefix`,
		`c`.`code`,
		DATE(DATE_ADD(`l`.`issued_at`, INTERVAL 7 HOUR)) AS `day`,
		ROW_NUMBER() OVER (
			PARTITION BY `l`.`type`, `c`.`code`, DATE(DATE_ADD(`l`.`issued_at`, INTERVAL 7 HOUR))
			ORDER BY `l`.`id`
		) AS `seq`
	FROM `encounter_letters` AS `l`
	JOIN `ihc_encounters` AS `e` ON `e`.`id` = `l`.`encounter_id`
	JOIN `clinics` AS `c` ON `c`.`id` = `e`.`clinic_id`
) AS `n` ON `n`.`id` = `target`.`id`
SET `target`.`number` = CONCAT_WS('-', `n`.`prefix`, `n`.`code`, DATE_FORMAT(`n`.`day`, '%Y%m%d'), LPAD(`n`.`seq`, GREATEST(4, LENGTH(`n`.`seq`)), '0'));--> statement-breakpoint
ALTER TABLE `encounter_letters` MODIFY `number` varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE `encounter_letters` ADD CONSTRAINT `encounter_letters_number_unique` UNIQUE(`number`);--> statement-breakpoint
ALTER TABLE `stock_requests` ADD `number` varchar(40);--> statement-breakpoint
UPDATE `stock_requests` AS `target`
JOIN (
	SELECT
		`r`.`id`,
		`c`.`code`,
		DATE(DATE_ADD(`r`.`requested_at`, INTERVAL 7 HOUR)) AS `day`,
		ROW_NUMBER() OVER (
			PARTITION BY `c`.`code`, DATE(DATE_ADD(`r`.`requested_at`, INTERVAL 7 HOUR))
			ORDER BY `r`.`id`
		) AS `seq`
	FROM `stock_requests` AS `r`
	JOIN `inventory_locations` AS `loc` ON `loc`.`id` = `r`.`location_id`
	JOIN `clinics` AS `c` ON `c`.`id` = `loc`.`clinic_id`
) AS `n` ON `n`.`id` = `target`.`id`
SET `target`.`number` = CONCAT_WS('-', 'PS', `n`.`code`, DATE_FORMAT(`n`.`day`, '%Y%m%d'), LPAD(`n`.`seq`, GREATEST(4, LENGTH(`n`.`seq`)), '0'));--> statement-breakpoint
ALTER TABLE `stock_requests` MODIFY `number` varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE `stock_requests` ADD CONSTRAINT `stock_requests_number_unique` UNIQUE(`number`);--> statement-breakpoint
ALTER TABLE `stock_returns` ADD `number` varchar(40);--> statement-breakpoint
UPDATE `stock_returns` AS `target`
JOIN (
	SELECT
		`r`.`id`,
		`c`.`code`,
		DATE(DATE_ADD(`r`.`sent_at`, INTERVAL 7 HOUR)) AS `day`,
		ROW_NUMBER() OVER (
			PARTITION BY `c`.`code`, DATE(DATE_ADD(`r`.`sent_at`, INTERVAL 7 HOUR))
			ORDER BY `r`.`id`
		) AS `seq`
	FROM `stock_returns` AS `r`
	JOIN `inventory_locations` AS `loc` ON `loc`.`id` = `r`.`location_id`
	JOIN `clinics` AS `c` ON `c`.`id` = `loc`.`clinic_id`
) AS `n` ON `n`.`id` = `target`.`id`
SET `target`.`number` = CONCAT_WS('-', 'RT', `n`.`code`, DATE_FORMAT(`n`.`day`, '%Y%m%d'), LPAD(`n`.`seq`, GREATEST(4, LENGTH(`n`.`seq`)), '0'));--> statement-breakpoint
ALTER TABLE `stock_returns` MODIFY `number` varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE `stock_returns` ADD CONSTRAINT `stock_returns_number_unique` UNIQUE(`number`);--> statement-breakpoint
-- Penerimaan selalu di gudang farmasi CAM, jadi kodenya CAM.
ALTER TABLE `purchase_receipts` ADD `number` varchar(40);--> statement-breakpoint
UPDATE `purchase_receipts` AS `target`
JOIN (
	SELECT
		`p`.`id`,
		DATE(DATE_ADD(`p`.`created_at`, INTERVAL 7 HOUR)) AS `day`,
		ROW_NUMBER() OVER (
			PARTITION BY DATE(DATE_ADD(`p`.`created_at`, INTERVAL 7 HOUR))
			ORDER BY `p`.`id`
		) AS `seq`
	FROM `purchase_receipts` AS `p`
) AS `n` ON `n`.`id` = `target`.`id`
SET `target`.`number` = CONCAT_WS('-', 'PN', 'CAM', DATE_FORMAT(`n`.`day`, '%Y%m%d'), LPAD(`n`.`seq`, GREATEST(4, LENGTH(`n`.`seq`)), '0'));--> statement-breakpoint
ALTER TABLE `purchase_receipts` MODIFY `number` varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE `purchase_receipts` ADD CONSTRAINT `purchase_receipts_number_unique` UNIQUE(`number`);--> statement-breakpoint
-- Penghitung dilanjutkan dari nomor terakhir yang sudah dipakai.
INSERT INTO `document_counters` (`prefix`, `code`, `day`, `last_sequence`)
SELECT
	SUBSTRING_INDEX(`number`, '-', 1),
	SUBSTRING_INDEX(SUBSTRING_INDEX(`number`, '-', 2), '-', -1),
	STR_TO_DATE(SUBSTRING_INDEX(SUBSTRING_INDEX(`number`, '-', 3), '-', -1), '%Y%m%d'),
	MAX(CAST(SUBSTRING_INDEX(`number`, '-', -1) AS UNSIGNED))
FROM (
	SELECT `number` FROM `ihc_encounters`
	UNION ALL SELECT `number` FROM `encounter_letters`
	UNION ALL SELECT `number` FROM `stock_requests`
	UNION ALL SELECT `number` FROM `stock_returns`
	UNION ALL SELECT `number` FROM `purchase_receipts`
) AS `numbers`
GROUP BY 1, 2, 3;
