<?php
require_once __DIR__ . '/../config/database.php';

class Comment {
    public static function findById(int $id): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT c.*, u.name AS author_name
            FROM comments c
            LEFT JOIN users u ON c.user_id = u.id
            WHERE c.id = ?
        ');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function create(
        int $productionId,
        int $videoAssetId,
        int $userId,
        float $timestampSeconds,
        string $timestampLabel,
        string $body,
        ?int $parentId = null
    ): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO comments (production_id, video_asset_id, user_id, timestamp_seconds, timestamp_label, body, parent_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([$productionId, $videoAssetId, $userId, $timestampSeconds, $timestampLabel, $body, $parentId]);
        return (int) $pdo->lastInsertId();
    }

    public static function update(int $id, string $body): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE comments SET body = ? WHERE id = ?');
        $stmt->execute([$body, $id]);
    }

    public static function updateImage(int $id, ?string $imagePath): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE comments SET image_path = ? WHERE id = ?');
        $stmt->execute([$imagePath, $id]);
    }

    public static function delete(int $id): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM comments WHERE id = ?');
        $stmt->execute([$id]);
    }

    public static function getByVideo(int $videoAssetId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT c.*, u.name AS author_name
            FROM comments c
            LEFT JOIN users u ON c.user_id = u.id
            WHERE c.video_asset_id = ?
            ORDER BY c.timestamp_seconds ASC, c.created_at ASC
        ');
        $stmt->execute([$videoAssetId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function getByProduction(int $productionId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT c.*, u.name AS author_name
            FROM comments c
            LEFT JOIN users u ON c.user_id = u.id
            WHERE c.production_id = ?
            ORDER BY c.timestamp_seconds ASC, c.created_at ASC
        ');
        $stmt->execute([$productionId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function countByProduction(int $productionId): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM comments WHERE production_id = ?');
        $stmt->execute([$productionId]);
        return (int) $stmt->fetchColumn();
    }

    public static function getImagePathsByVideo(int $videoAssetId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT image_path FROM comments WHERE video_asset_id = ? AND image_path IS NOT NULL');
        $stmt->execute([$videoAssetId]);
        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }
}
