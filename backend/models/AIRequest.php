<?php
require_once __DIR__ . '/../config/database.php';

class AIRequest {
    public static function create(
        int $userId,
        ?int $productionId,
        string $provider,
        string $promptType,
        ?int $inputTokens,
        ?int $outputTokens,
        ?int $responseTimeMs,
        string $status
    ): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            INSERT INTO ai_requests (user_id, production_id, provider, prompt_type, input_tokens, output_tokens, response_time_ms, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([
            $userId,
            $productionId,
            $provider,
            $promptType,
            $inputTokens,
            $outputTokens,
            $responseTimeMs,
            $status,
        ]);
    }

    public static function getByProduction(int $productionId): array {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('
            SELECT ar.*, u.name AS user_name
            FROM ai_requests ar
            LEFT JOIN users u ON ar.user_id = u.id
            WHERE ar.production_id = ?
            ORDER BY ar.created_at DESC
        ');
        $stmt->execute([$productionId]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
