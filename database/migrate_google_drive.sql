-- Add Google Drive support to video_assets
ALTER TABLE `video_assets`
  ADD COLUMN `source_type` ENUM('upload','google_drive') NOT NULL DEFAULT 'upload' AFTER `status`,
  ADD COLUMN `google_drive_file_id` VARCHAR(255) NULL AFTER `source_type`;

-- Allow nullable file_path and stored_filename for Google Drive videos
ALTER TABLE `video_assets`
  MODIFY COLUMN `stored_filename` VARCHAR(255) NULL,
  MODIFY COLUMN `file_path` VARCHAR(500) NULL;
