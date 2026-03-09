SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- --------------------------------------------------------
-- Seed: roles
-- --------------------------------------------------------
INSERT INTO `roles` (`id`, `name`, `description`) VALUES
(1, 'super_admin', 'Full system access'),
(2, 'admin', 'Administrator with production management'),
(3, 'member', 'Production member with full access'),
(4, 'stakeholder', 'Stakeholder with view and comment access')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `description` = VALUES(`description`);

-- --------------------------------------------------------
-- Seed: default Super Admin user
-- Email: mike@cnerd.us
-- Password: startup
-- Hash: bcrypt hash of 'startup'
-- --------------------------------------------------------
INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `role_id`, `is_email_verified`, `is_admin_approved`, `must_change_password`, `avatar_url`, `created_at`, `updated_at`) VALUES
(1, 'Super Admin', 'mike@cnerd.us', '$2b$10$kcXNSkKnxIKXp/CwtuduDOJ5VxQwCX0kMxpxNDmqScim/7njUQkAG', 1, 1, 1, 1, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `password_hash` = VALUES(`password_hash`), `role_id` = VALUES(`role_id`), `is_email_verified` = VALUES(`is_email_verified`), `is_admin_approved` = VALUES(`is_admin_approved`), `must_change_password` = VALUES(`must_change_password`);

SET FOREIGN_KEY_CHECKS = 1;
