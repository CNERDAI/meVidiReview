<?php
require_once __DIR__ . '/../config/database.php';

class EmailVerification {
    public static function create(int $userId, string $code, string $expiresAt): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO email_verifications (user_id, code, expires_at)
            VALUES (?, ?, ?)
        ');
        $stmt->execute([$userId, $code, $expiresAt]);
    }

    public static function verify(int $userId, string $code): bool {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT id FROM email_verifications
            WHERE user_id = ? AND code = ? AND used = 0 AND expires_at > NOW()
        ');
        $stmt->execute([$userId, $code]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return false;
        }
        $stmt = $pdo->prepare('UPDATE email_verifications SET used = 1 WHERE id = ?');
        $stmt->execute([$row['id']]);
        return true;
    }

    public static function deleteByUser(int $userId): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM email_verifications WHERE user_id = ?');
        $stmt->execute([$userId]);
    }
}
