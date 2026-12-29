<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../backend/config/env.php';
require_once __DIR__ . '/../backend/config/database.php';

try {
    $pdo = Database::getConnection();
    echo "Connected.\n";

    $stmt = $pdo->query("SHOW COLUMNS FROM `video_assets` LIKE 'source_type'");
    if ($stmt->rowCount() === 0) {
        $pdo->exec("
            ALTER TABLE `video_assets`
              ADD COLUMN `source_type` ENUM('upload','google_drive') NOT NULL DEFAULT 'upload' AFTER `status`,
              ADD COLUMN `google_drive_file_id` VARCHAR(255) NULL AFTER `source_type`
        ");
        echo "Added source_type and google_drive_file_id columns.\n";
    } else {
        echo "Columns already exist, skipping.\n";
    }

    $pdo->exec("
        ALTER TABLE `video_assets`
          MODIFY COLUMN `stored_filename` VARCHAR(255) NULL,
          MODIFY COLUMN `file_path` VARCHAR(500) NULL
    ");
    echo "Made stored_filename and file_path nullable.\n";

    echo "Migration complete!\n";
} catch (PDOException $e) {
    fwrite(STDERR, "Google Drive migration failed. Check the database configuration and schema.\n");
    exit(1);
}
