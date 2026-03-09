<?php
require_once __DIR__ . '/../config/database.php';

class VideoAsset {
    public static function findById(int $id): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT v.*, u.name AS uploader_name
            FROM video_assets v
            LEFT JOIN users u ON v.uploaded_by = u.id
            WHERE v.id = ?
        ');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function create(
        int $productionId,
        string $originalFilename,
        string $storedFilename,
        string $filePath,
        string $mimeType,
        int $fileSize,
        int $uploadedBy
    ): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO video_assets (production_id, original_filename, stored_filename, file_path, mime_type, file_size, uploaded_by, source_type)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([$productionId, $originalFilename, $storedFilename, $filePath, $mimeType, $fileSize, $uploadedBy, 'upload']);
        return (int) $pdo->lastInsertId();
    }

    public static function createGoogleDrive(
        int $productionId,
        string $originalFilename,
        string $googleDriveFileId,
        string $mimeType,
        int $fileSize,
        int $uploadedBy
    ): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO video_assets (production_id, original_filename, mime_type, file_size, uploaded_by, source_type, google_drive_file_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([$productionId, $originalFilename, $mimeType, $fileSize, $uploadedBy, 'google_drive', $googleDriveFileId]);
        return (int) $pdo->lastInsertId();
    }

    public static function update(int $id, array $data): void {
        $allowed = ['thumbnail_path', 'duration_seconds', 'status'];
        $updates = [];
        $params = [];
        foreach ($data as $key => $value) {
            if (in_array($key, $allowed)) {
                $updates[] = "{$key} = ?";
                $params[] = $value;
            }
        }
        if (empty($updates)) {
            return;
        }
        $params[] = $id;
        $pdo = Database::getConnection();
        $sql = 'UPDATE video_assets SET ' . implode(', ', $updates) . ' WHERE id = ?';
        $pdo->prepare($sql)->execute($params);
    }

    public static function delete(int $id): void {
        self::update($id, ['status' => 'deleted']);
    }

    public static function permanentDelete(int $id): int {
        $pdo = Database::getConnection();
        $pdo->prepare('DELETE FROM comments WHERE video_asset_id = ?')->execute([$id]);
        $stmt = $pdo->prepare('DELETE FROM video_assets WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->rowCount();
    }

    public static function getByProduction(int $productionId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT v.*, u.name AS uploader_name
            FROM video_assets v
            LEFT JOIN users u ON v.uploaded_by = u.id
            WHERE v.production_id = ? AND v.status = ?
            ORDER BY v.created_at ASC
        ');
        $stmt->execute([$productionId, 'active']);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function getAllByProduction(int $productionId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT v.*, u.name AS uploader_name
            FROM video_assets v
            LEFT JOIN users u ON v.uploaded_by = u.id
            WHERE v.production_id = ?
            ORDER BY v.created_at ASC
        ');
        $stmt->execute([$productionId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
