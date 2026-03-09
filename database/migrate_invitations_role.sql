-- Add 'admin' to the invitations role ENUM
ALTER TABLE `invitations`
  MODIFY COLUMN `role` ENUM('admin','member','stakeholder') NOT NULL;
