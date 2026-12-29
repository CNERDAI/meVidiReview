<?php
require_once __DIR__ . '/../config/database.php';

class Production {
    public static function findById(int $id): ?array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT p.*, u.name AS creator_name
            FROM productions p
            LEFT JOIN users u ON p.created_by = u.id
            WHERE p.id = ?
        ');
        $stmt->execute([$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public static function create(string $title, ?string $brief, ?string $dueDate, int $createdBy): int {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO productions (title, brief, due_date, created_by)
            VALUES (?, ?, ?, ?)
        ');
        $stmt->execute([$title, $brief, $dueDate ?: null, $createdBy]);
        return (int) $pdo->lastInsertId();
    }

    public static function update(int $id, array $data): void {
        $allowed = ['title', 'brief', 'status', 'due_date'];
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
        $sql = 'UPDATE productions SET ' . implode(', ', $updates) . ' WHERE id = ?';
        $pdo->prepare($sql)->execute($params);
    }

    public static function delete(int $id): void {
        self::update($id, ['status' => 'deleted']);
    }

    public static function permanentDelete(int $id): int {
        $pdo = Database::getConnection();
        $pdo->prepare('DELETE FROM comments WHERE production_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM video_assets WHERE production_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM production_users WHERE production_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM invitations WHERE production_id = ?')->execute([$id]);
        $stmt = $pdo->prepare('DELETE FROM productions WHERE id = ?');
        $stmt->execute([$id]);
        return $stmt->rowCount();
    }

    public static function archive(int $id): void {
        self::update($id, ['status' => 'archived']);
    }

    public static function restore(int $id): void {
        self::update($id, ['status' => 'active']);
    }

    public static function getByUser(int $userId, int $page, int $perPage, string $search = ''): array {
        $pdo = Database::getConnection();
        $offset = ($page - 1) * $perPage;
        $searchTerm = '%' . trim($search) . '%';

        $sql = '
            SELECT DISTINCT p.*, u.name AS creator_name
            FROM productions p
            LEFT JOIN users u ON p.created_by = u.id
            INNER JOIN production_users pu ON p.id = pu.production_id AND pu.user_id = ?
            WHERE p.status != ?
        ';
        $params = [$userId, 'deleted'];

        if ($search !== '') {
            $sql .= ' AND p.title LIKE ?';
            $params[] = $searchTerm;
        }

        $sql .= ' ORDER BY p.updated_at DESC LIMIT ? OFFSET ?';
        $params[] = $perPage;
        $params[] = $offset;

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function getAll(int $page, int $perPage, string $search = ''): array {
        return self::getAllInternal($page, $perPage, $search, false);
    }

    /**
     * Get all productions for Super Admin - includes deleted and owner details.
     */
    public static function getAllForSuperAdmin(int $page, int $perPage, string $search = ''): array {
        return self::getAllInternal($page, $perPage, $search, true);
    }

    private static function getAllInternal(int $page, int $perPage, string $search, bool $includeDeleted): array {
        $pdo = Database::getConnection();
        $offset = ($page - 1) * $perPage;
        $searchTerm = '%' . trim($search) . '%';

        $sql = '
            SELECT p.*,
                u.name AS creator_name,
                u.email AS creator_email,
                (SELECT COUNT(*) FROM video_assets va WHERE va.production_id = p.id AND va.status != ?) AS videos_count,
                (SELECT COUNT(*) FROM comments c WHERE c.production_id = p.id) AS comments_count
            FROM productions p
            LEFT JOIN users u ON p.created_by = u.id
        ';
        $params = ['deleted'];

        if (!$includeDeleted) {
            $sql .= ' WHERE p.status != ?';
            $params[] = 'deleted';
        }

        if ($search !== '') {
            $sql .= ($includeDeleted ? ' WHERE' : ' AND') . ' p.title LIKE ?';
            $params[] = $searchTerm;
        }

        $sql .= ' ORDER BY p.updated_at DESC LIMIT ? OFFSET ?';
        $params[] = $perPage;
        $params[] = $offset;

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function countByUser(int $userId, string $search = ''): int {
        $pdo = Database::getConnection();
        $sql = '
            SELECT COUNT(DISTINCT p.id)
            FROM productions p
            INNER JOIN production_users pu ON p.id = pu.production_id AND pu.user_id = ?
            WHERE p.status != ?
        ';
        $params = [$userId, 'deleted'];
        if ($search !== '') {
            $sql .= ' AND p.title LIKE ?';
            $params[] = '%' . trim($search) . '%';
        }
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return (int) $stmt->fetchColumn();
    }

    public static function countAll(string $search = ''): int {
        return self::countAllInternal(false, $search);
    }

    public static function countAllForSuperAdmin(string $search = ''): int {
        return self::countAllInternal(true, $search);
    }

    private static function countAllInternal(bool $includeDeleted, string $search = ''): int {
        $pdo = Database::getConnection();
        $sql = 'SELECT COUNT(*) FROM productions';
        $params = [];
        $conditions = [];
        if (!$includeDeleted) {
            $conditions[] = 'status != ?';
            $params[] = 'deleted';
        }
        if ($search !== '') {
            $conditions[] = 'title LIKE ?';
            $params[] = '%' . trim($search) . '%';
        }
        if (!empty($conditions)) {
            $sql .= ' WHERE ' . implode(' AND ', $conditions);
        }
        if (empty($params)) {
            $stmt = $pdo->query($sql);
        } else {
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
        }
        return (int) $stmt->fetchColumn();
    }
}
