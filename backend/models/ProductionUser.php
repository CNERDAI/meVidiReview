<?php
require_once __DIR__ . '/../config/database.php';

class ProductionUser {
    public static function add(int $productionId, int $userId, string $role, bool $canComment = true, ?int $invitedBy = null): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO production_users (production_id, user_id, role, can_comment, invited_by)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE role = VALUES(role), can_comment = VALUES(can_comment), invited_by = VALUES(invited_by)
        ');
        $stmt->execute([$productionId, $userId, $role, $canComment ? 1 : 0, $invitedBy]);
    }

    public static function remove(int $productionId, int $userId): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM production_users WHERE production_id = ? AND user_id = ?');
        $stmt->execute([$productionId, $userId]);
    }

    public static function getByProduction(int $productionId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT pu.*, u.name AS user_name, u.email AS user_email
            FROM production_users pu
            LEFT JOIN users u ON pu.user_id = u.id
            WHERE pu.production_id = ?
            ORDER BY pu.created_at ASC
        ');
        $stmt->execute([$productionId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function hasAccess(int $productionId, int $userId): bool {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT 1 FROM production_users WHERE production_id = ? AND user_id = ?
        ');
        $stmt->execute([$productionId, $userId]);
        return (bool) $stmt->fetch();
    }

    public static function getRole(int $productionId, int $userId): ?string {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT role FROM production_users WHERE production_id = ? AND user_id = ?
        ');
        $stmt->execute([$productionId, $userId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ? $row['role'] : null;
    }

    public static function getMembership(int $productionId, int $userId): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT role, can_comment FROM production_users WHERE production_id = ? AND user_id = ?
        ');
        $stmt->execute([$productionId, $userId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        return [
            'role' => $row['role'],
            'can_comment' => (bool) ($row['can_comment'] ?? true),
        ];
    }
}
