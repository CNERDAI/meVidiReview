<?php
require_once __DIR__ . '/../config/database.php';

class User {
    public static function findById(int $id): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT u.*, r.name AS role_name
            FROM users u
            LEFT JOIN roles r ON u.role_id = r.id
            WHERE u.id = ?
        ');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function findByEmail(string $email): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT u.*, r.name AS role_name
            FROM users u
            LEFT JOIN roles r ON u.role_id = r.id
            WHERE u.email = ?
        ');
        $stmt->execute([$email]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function create(string $name, string $email, string $passwordHash, int $roleId): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO users (name, email, password_hash, role_id)
            VALUES (?, ?, ?, ?)
        ');
        $stmt->execute([$name, $email, $passwordHash, $roleId]);
        return (int) $pdo->lastInsertId();
    }

    public static function update(int $id, array $data): void {
        $allowed = ['name', 'email', 'avatar_url', 'is_email_verified', 'is_admin_approved', 'must_change_password', 'role_id'];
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
        $sql = 'UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = ?';
        $pdo->prepare($sql)->execute($params);
    }

    public static function updatePassword(int $id, string $passwordHash): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?');
        $stmt->execute([$passwordHash, $id]);
    }

    public static function delete(int $id): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM users WHERE id = ?');
        $stmt->execute([$id]);
    }

    public static function getPending(): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->query('
            SELECT u.*, r.name AS role_name
            FROM users u
            LEFT JOIN roles r ON u.role_id = r.id
            WHERE u.is_email_verified = 1 AND u.is_admin_approved = 0
            ORDER BY u.created_at DESC
        ');
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function getAll(int $page, int $perPage): array {
        $pdo = Database::getConnection();
        $offset = ($page - 1) * $perPage;
        $stmt = $pdo->prepare('
            SELECT u.*, r.name AS role_name
            FROM users u
            LEFT JOIN roles r ON u.role_id = r.id
            ORDER BY u.created_at DESC
            LIMIT ? OFFSET ?
        ');
        $stmt->execute([$perPage, $offset]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function count(): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->query('SELECT COUNT(*) FROM users');
        return (int) $stmt->fetchColumn();
    }
}
