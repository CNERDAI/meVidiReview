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

SET FOREIGN_KEY_CHECKS = 1;
