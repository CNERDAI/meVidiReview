<?php
require_once __DIR__ . '/../config/database.php';

class RefreshToken {
    public static function create(int $userId, string $token, string $expiresAt): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO refresh_tokens (user_id, token, expires_at)
            VALUES (?, ?, ?)
        ');
        $stmt->execute([$userId, $token, $expiresAt]);
    }

    public static function findByToken(string $token): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT * FROM refresh_tokens
            WHERE token = ? AND revoked = 0 AND expires_at > NOW()
        ');
        $stmt->execute([$token]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function revoke(string $token): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token = ?');
        $stmt->execute([$token]);
    }

    public static function revokeAllForUser(int $userId): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?');
        $stmt->execute([$userId]);
    }

    public static function cleanup(): void {
        $pdo = Database::getConnection();
        $pdo->exec('DELETE FROM refresh_tokens WHERE expires_at < NOW()');
    }
}
