<?php
require_once __DIR__ . '/../config/database.php';

class AuditLog {
    public static function create(
        ?int $userId,
        string $action,
        string $resourceType,
        ?int $resourceId,
        ?array $details,
        ?string $ipAddress
    ): void {
        $pdo = Database::getConnection();
        $detailsJson = $details !== null ? json_encode($details) : null;
        $stmt = $pdo->prepare('
            INSERT INTO audit_logs (user_id, action, resource_type, resource_id, details, ip_address)
            VALUES (?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([$userId, $action, $resourceType, $resourceId, $detailsJson, $ipAddress]);
    }

    public static function getAll(int $page, int $perPage, array $filters = []): array {
        $pdo = Database::getConnection();
        $offset = ($page - 1) * $perPage;

        $where = [];
        $params = [];

        if (!empty($filters['action'])) {
            $where[] = 'a.action = ?';
            $params[] = $filters['action'];
        }
        if (!empty($filters['resource_type'])) {
            $where[] = 'a.resource_type = ?';
            $params[] = $filters['resource_type'];
        }
        if (isset($filters['user_id'])) {
            $where[] = 'a.user_id = ?';
            $params[] = $filters['user_id'];
        }
        if (!empty($filters['date_from'])) {
            $where[] = 'a.created_at >= ?';
            $params[] = $filters['date_from'];
        }
        if (!empty($filters['date_to'])) {
            $where[] = 'a.created_at <= ?';
            $params[] = $filters['date_to'];
        }

        $whereClause = empty($where) ? '' : 'WHERE ' . implode(' AND ', $where);
        $params[] = $perPage;
        $params[] = $offset;

        $sql = "
            SELECT a.*, u.name AS user_name
            FROM audit_logs a
            LEFT JOIN users u ON a.user_id = u.id
            {$whereClause}
            ORDER BY a.created_at DESC
            LIMIT ? OFFSET ?
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function count(array $filters = []): int {
        $pdo = Database::getConnection();

        $where = [];
        $params = [];

        if (!empty($filters['action'])) {
            $where[] = 'action = ?';
            $params[] = $filters['action'];
        }
        if (!empty($filters['resource_type'])) {
            $where[] = 'resource_type = ?';
            $params[] = $filters['resource_type'];
        }
        if (isset($filters['user_id'])) {
            $where[] = 'user_id = ?';
            $params[] = $filters['user_id'];
        }
        if (!empty($filters['date_from'])) {
            $where[] = 'created_at >= ?';
            $params[] = $filters['date_from'];
        }
        if (!empty($filters['date_to'])) {
            $where[] = 'created_at <= ?';
            $params[] = $filters['date_to'];
        }

        $whereClause = empty($where) ? '' : 'WHERE ' . implode(' AND ', $where);
        $sql = "SELECT COUNT(*) FROM audit_logs {$whereClause}";

        if (empty($params)) {
            $stmt = $pdo->query($sql);
        } else {
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
        }
        return (int) $stmt->fetchColumn();
    }
}
