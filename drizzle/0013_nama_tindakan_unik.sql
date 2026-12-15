-- Nama tindakan dibuat unik. Nama yang sudah dobel diberi akhiran kodenya, kecuali baris pertama,
-- supaya tetap bisa dibedakan dan dicari. Pengelompokan ikut collation kolom, sama seperti index unik.
UPDATE `procedures` AS p
JOIN (
	SELECT `id`, ROW_NUMBER() OVER (PARTITION BY `name` ORDER BY `id`) AS `nth` FROM `procedures`
) AS d ON d.`id` = p.`id`
SET p.`name` = CONCAT(LEFT(p.`name`, 220), ' (', p.`code`, ')')
WHERE d.`nth` > 1;--> statement-breakpoint
ALTER TABLE `procedures` ADD CONSTRAINT `procedures_name_unique` UNIQUE(`name`);
