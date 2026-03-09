<?php
require_once __DIR__ . '/../config/database.php';

class Invitation {
    public static function create(
        int $productionId,
        string $email,
        string $role,
        bool $canComment,
        string $token,
        int $invitedBy,
        string $expiresAt
    ): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO invitations (production_id, email, role, can_comment, token, invited_by, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([$productionId, $email, $role, $canComment ? 1 : 0, $token, $invitedBy, $expiresAt]);
    }

    public static function findByToken(string $token): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT * FROM invitations
            WHERE token = ? AND accepted_at IS NULL AND expires_at > NOW()
        ');
        $stmt->execute([$token]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function accept(string $token): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE invitations SET accepted_at = NOW() WHERE token = ?');
        $stmt->execute([$token]);
    }

    public static function getByProduction(int $productionId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT i.*,
                   u.name AS inviter_name,
                   CASE
                     WHEN i.accepted_at IS NOT NULL THEN "accepted"
                     WHEN i.expires_at <= NOW() THEN "expired"
                     ELSE "pending"
                   END AS status
            FROM invitations i
            LEFT JOIN users u ON i.invited_by = u.id
            WHERE i.production_id = ?
            ORDER BY i.created_at DESC
        ');
        $stmt->execute([$productionId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function findById(int $id): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT * FROM invitations WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function deleteById(int $id): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM invitations WHERE id = ?');
        $stmt->execute([$id]);
    }

    public static function deleteExpired(): void {
        $pdo = Database::getConnection();
        $pdo->exec('DELETE FROM invitations WHERE expires_at < NOW()');
    }
}
