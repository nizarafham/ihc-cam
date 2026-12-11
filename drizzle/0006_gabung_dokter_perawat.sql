-- Role Dokter IHC dan Perawat IHC digabung menjadi satu (D-69).
INSERT INTO `user_roles` (`user_id`, `role`, `is_active`, `created_by`, `created_at`)
SELECT `user_id`, 'CLINIC_STAFF', MAX(`is_active`), MIN(`created_by`), MIN(`created_at`)
FROM `user_roles`
WHERE `role` IN ('DOCTOR', 'NURSE')
GROUP BY `user_id`;
--> statement-breakpoint
-- Scope dari role yang sudah dicabut tidak ikut dipindahkan.
INSERT INTO `user_role_scopes` (`user_role_id`, `company_id`)
SELECT DISTINCT `merged`.`id`, `old_scopes`.`company_id`
FROM `user_role_scopes` `old_scopes`
INNER JOIN `user_roles` `old_roles` ON `old_roles`.`id` = `old_scopes`.`user_role_id`
INNER JOIN `user_roles` `merged` ON `merged`.`user_id` = `old_roles`.`user_id` AND `merged`.`role` = 'CLINIC_STAFF'
WHERE `old_roles`.`role` IN ('DOCTOR', 'NURSE') AND `old_roles`.`is_active` = true;
--> statement-breakpoint
DELETE `old_scopes` FROM `user_role_scopes` `old_scopes`
INNER JOIN `user_roles` `old_roles` ON `old_roles`.`id` = `old_scopes`.`user_role_id`
WHERE `old_roles`.`role` IN ('DOCTOR', 'NURSE');
--> statement-breakpoint
DELETE FROM `user_roles` WHERE `role` IN ('DOCTOR', 'NURSE');
