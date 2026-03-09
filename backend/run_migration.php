<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';

header('Content-Type: application/json');

if (($_GET['key'] ?? '') !== 'mevidi_setup_2024_temp') {
    http_response_code(403);
    echo json_encode(['error' => 'Forbidden']);
    exit;
}

try {
    $db = Database::getConnection();

    $migration = $_GET['migration'] ?? 'comment_images';

    if ($migration === 'comment_images') {
        $db->exec('ALTER TABLE comments ADD COLUMN image_path VARCHAR(500) NULL AFTER body');
    } elseif ($migration === 'google_drive') {
        $db->exec("
            ALTER TABLE `video_assets`
              ADD COLUMN `source_type` ENUM('upload','google_drive') NOT NULL DEFAULT 'upload' AFTER `status`,
              ADD COLUMN `google_drive_file_id` VARCHAR(255) NULL AFTER `source_type`
        ");
        $db->exec("
            ALTER TABLE `video_assets`
              MODIFY COLUMN `stored_filename` VARCHAR(255) NULL,
              MODIFY COLUMN `file_path` VARCHAR(500) NULL
        ");
    } else {
        echo json_encode(['error' => 'Unknown migration']);
        exit;
    }

    echo json_encode(['success' => true, 'message' => "Migration '{$migration}' complete"]);
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
