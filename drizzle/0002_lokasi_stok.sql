-- Lokasi stok (D-41): satu gudang farmasi CAM, dan satu lokasi untuk setiap klinik yang sudah ada.
-- Klinik baru mendapat lokasinya dari service inventory saat klinik dibuat.
INSERT INTO `inventory_locations` (`kind`, `clinic_id`, `created_at`) VALUES ('CAM_WAREHOUSE', NULL, UTC_TIMESTAMP(3));
--> statement-breakpoint
INSERT INTO `inventory_locations` (`kind`, `clinic_id`, `created_at`) SELECT 'CLINIC', `id`, UTC_TIMESTAMP(3) FROM `clinics`;
