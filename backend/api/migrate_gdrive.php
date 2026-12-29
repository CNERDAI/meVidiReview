<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';

header('Content-Type: application/json');
try {
    $pdo = Database::getConnection();
    $pdo->exec("
        ALTER TABLE `video_assets`
          ADD COLUMN `source_type` ENUM('upload','google_drive') NOT NULL DEFAULT 'upload' AFTER `status`,
          ADD COLUMN `google_drive_file_id` VARCHAR(255) NULL AFTER `source_type`
    ");
    $pdo->exec("
        ALTER TABLE `video_assets`
          MODIFY COLUMN `stored_filename` VARCHAR(255) NULL,
          MODIFY COLUMN `file_path` VARCHAR(500) NULL
    ");
    echo json_encode(['success' => true, 'message' => 'Migration complete']);
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
