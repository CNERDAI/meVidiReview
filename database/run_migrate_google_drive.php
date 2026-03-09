<?php
$host = '82.197.82.82';
$db   = 'u760413517_mevidireview';
$user = 'u760413517_mevidireview';
$pass = 'mikromevidireview0ZAQ!';

try {
    $pdo = new PDO("mysql:host={$host};dbname={$db};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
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
    echo "Error: " . $e->getMessage() . "\n";
    exit(1);
}
