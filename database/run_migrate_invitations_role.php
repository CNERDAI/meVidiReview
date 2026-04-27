<?php
require_once dirname(__DIR__) . '/backend/config/env.php';
require_once dirname(__DIR__) . '/backend/config/database.php';

header('Content-Type: application/json');

try {
    $pdo = Database::getConnection();
    $sql = file_get_contents(__DIR__ . '/migrate_invitations_role.sql');
    $pdo->exec($sql);
    echo json_encode(['success' => true, 'message' => 'invitations role ENUM updated']);
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
