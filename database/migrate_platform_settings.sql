-- Migration: Create platform_settings table for configurable platform values
CREATE TABLE IF NOT EXISTS `platform_settings` (
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` TEXT NOT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default upload limit (100 MB)
INSERT INTO `platform_settings` (`setting_key`, `setting_value`)
VALUES ('max_upload_size_mb', '100')
ON DUPLICATE KEY UPDATE `setting_key` = `setting_key`;
