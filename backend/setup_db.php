<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';

header('Content-Type: application/json');

$secretKey = $_GET['key'] ?? '';
if ($secretKey !== 'mevidi_setup_2024_temp') {
    http_response_code(403);
    echo json_encode(['error' => 'Invalid setup key']);
    exit;
}

try {
    $db = Database::getConnection();
    $results = [];

    $files = [
        dirname(__DIR__) . '/database/schema.sql',
        dirname(__DIR__) . '/database/seed.sql',
    ];

    foreach ($files as $filePath) {
        if (!file_exists($filePath)) {
            $results[] = ['status' => 'skip', 'file' => basename($filePath), 'error' => 'File not found'];
            continue;
        }

        $sql = file_get_contents($filePath);

        // Remove single-line comments
        $sql = preg_replace('/--.*$/m', '', $sql);
        // Remove multi-line comments
        $sql = preg_replace('/\/\*.*?\*\//s', '', $sql);

        $statements = array_filter(array_map('trim', explode(';', $sql)));

        foreach ($statements as $stmt) {
            if (empty($stmt)) continue;
            try {
                $db->exec($stmt);
                $label = substr(preg_replace('/\s+/', ' ', $stmt), 0, 100);
                $results[] = ['status' => 'ok', 'query' => $label];
            } catch (PDOException $e) {
                $results[] = [
                    'status' => 'error',
                    'query' => substr(preg_replace('/\s+/', ' ', $stmt), 0, 100),
                    'error' => $e->getMessage(),
                ];
            }
        }
    }

    echo json_encode(['success' => true, 'results' => $results], JSON_PRETTY_PRINT);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}
