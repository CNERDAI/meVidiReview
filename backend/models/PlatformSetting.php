<?php
require_once __DIR__ . '/../config/database.php';

class PlatformSetting {

    public static function get(string $key, string $default = ''): string {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT setting_value FROM platform_settings WHERE setting_key = ?');
        $stmt->execute([$key]);
        $row = $stmt->fetch(\PDO::FETCH_ASSOC);
        return $row ? $row['setting_value'] : $default;
    }

    public static function set(string $key, string $value): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'INSERT INTO platform_settings (setting_key, setting_value) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        $stmt->execute([$key, $value]);
    }

    public static function getAll(): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->query('SELECT setting_key, setting_value, updated_at FROM platform_settings ORDER BY setting_key');
        $rows = $stmt->fetchAll(\PDO::FETCH_ASSOC);
        $result = [];
        foreach ($rows as $row) {
            $result[$row['setting_key']] = $row['setting_value'];
        }
        return $result;
    }

    public static function getMaxUploadSizeMB(): int {
        $val = self::get('max_upload_size_mb', '100');
        return max(1, (int) $val);
    }

    public static function getMaxUploadSizeBytes(): int {
        return self::getMaxUploadSizeMB() * 1024 * 1024;
    }
}
