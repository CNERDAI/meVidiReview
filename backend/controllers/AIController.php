<?php
require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../middleware/Auth.php';
require_once __DIR__ . '/../middleware/CORS.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../models/Production.php';
require_once __DIR__ . '/../models/ProductionUser.php';
require_once __DIR__ . '/../models/Comment.php';
require_once __DIR__ . '/../models/AIRequest.php';

class AIController {

    private static function requireProductionAccess(int $productionId): void {
        $claims = Auth::requireAuth();
        $userId = (int) $claims->sub;
        $roleName = $claims->role ?? '';

        if ($roleName === 'super_admin') {
            $production = Production::findById($productionId);
            if (!$production) {
                Response::error('Production not found', 404);
            }
            return;
        }

        $production = Production::findById($productionId);
        if (!$production) {
            Response::error('Production not found', 404);
        }

        if (!ProductionUser::hasAccess($productionId, $userId)) {
            Response::error('Access denied', 403);
        }
    }

    /**
     * Build a structured summary from comments when no AI provider is configured.
     * TODO: Replace with actual AI provider call when AI_PROVIDER and AI_API_KEY are set in .env
     */
    private static function buildSummaryFromComments(array $comments): array {
        $byVideo = [];
        foreach ($comments as $c) {
            $vid = $c['video_asset_id'] ?? 0;
            if (!isset($byVideo[$vid])) {
                $byVideo[$vid] = [];
            }
            $byVideo[$vid][] = $c;
        }

        $sections = [];
        foreach ($byVideo as $videoId => $videoComments) {
            $items = array_map(function ($c) {
                return [
                    'timestamp' => $c['timestamp_label'] ?? '',
                    'author' => $c['author_name'] ?? 'Unknown',
                    'body' => $c['body'] ?? '',
                ];
            }, $videoComments);
            $sections[] = [
                'video_id' => $videoId,
                'comment_count' => count($videoComments),
                'comments' => $items,
            ];
        }

        return [
            'summary' => 'Review summary (built from ' . count($comments) . ' comment(s) across ' . count($sections) . ' video(s). Configure AI_PROVIDER and AI_API_KEY for AI-generated summaries.)',
            'sections' => $sections,
        ];
    }

    /**
     * Extract themes from comments when no AI provider is configured.
     * TODO: Replace with actual AI provider call when AI_PROVIDER and AI_API_KEY are set in .env
     */
    private static function extractThemesFromComments(array $comments): array {
        $words = [];
        foreach ($comments as $c) {
            $body = strtolower($c['body'] ?? '');
            $tokens = preg_split('/\s+/', $body, -1, PREG_SPLIT_NO_EMPTY);
            foreach ($tokens as $t) {
                $t = preg_replace('/[^a-z0-9]/', '', $t);
                if (strlen($t) >= 4) {
                    $words[$t] = ($words[$t] ?? 0) + 1;
                }
            }
        }
        arsort($words);
        $themes = array_slice(array_keys($words), 0, 10);

        return [
            'themes' => $themes,
            'note' => 'Themes derived from comment word frequency. Configure AI_PROVIDER and AI_API_KEY for AI-analyzed themes.',
        ];
    }

    /**
     * Build revision notes from comments when no AI provider is configured.
     * TODO: Replace with actual AI provider call when AI_PROVIDER and AI_API_KEY are set in .env
     */
    private static function buildRevisionNotesFromComments(array $comments): array {
        $notes = [];
        foreach ($comments as $c) {
            $notes[] = [
                'video_id' => $c['video_asset_id'] ?? null,
                'timestamp' => $c['timestamp_label'] ?? '',
                'author' => $c['author_name'] ?? 'Unknown',
                'note' => $c['body'] ?? '',
            ];
        }

        return [
            'revision_notes' => $notes,
            'note' => 'Revision notes built from comments. Configure AI_PROVIDER and AI_API_KEY for AI-generated revision notes.',
        ];
    }

    public static function summarize(int $productionId): void {
        CORS::handle();
        self::requireProductionAccess($productionId);

        try {
            $comments = Comment::getByProduction($productionId);
            $aiProvider = $_ENV['AI_PROVIDER'] ?? '';
            $aiApiKey = $_ENV['AI_API_KEY'] ?? '';

            if (empty($aiProvider) || empty($aiApiKey)) {
                $result = self::buildSummaryFromComments($comments);
                AIRequest::create(
                    (int) Auth::$user->sub,
                    $productionId,
                    'local',
                    'summarize',
                    null,
                    null,
                    null,
                    'success'
                );
                Response::success($result, 'Success');
                return;
            }

            // TODO: Call AI provider API here. Example:
            // $prompt = "Summarize these video review comments: " . json_encode($comments);
            // $response = callAiProvider($prompt);
            // AIRequest::create(..., $response);
            // Response::success($response, 'Success');

            $result = self::buildSummaryFromComments($comments);
            AIRequest::create(
                (int) Auth::$user->sub,
                $productionId,
                $aiProvider,
                'summarize',
                null,
                null,
                null,
                'success'
            );
            Response::success($result, 'Success');
        } catch (Exception $e) {
            Response::error('Failed to generate summary', 500);
        }
    }

    public static function themes(int $productionId): void {
        CORS::handle();
        self::requireProductionAccess($productionId);

        try {
            $comments = Comment::getByProduction($productionId);
            $aiProvider = $_ENV['AI_PROVIDER'] ?? '';
            $aiApiKey = $_ENV['AI_API_KEY'] ?? '';

            if (empty($aiProvider) || empty($aiApiKey)) {
                $result = self::extractThemesFromComments($comments);
                AIRequest::create(
                    (int) Auth::$user->sub,
                    $productionId,
                    'local',
                    'themes',
                    null,
                    null,
                    null,
                    'success'
                );
                Response::success($result, 'Success');
                return;
            }

            // TODO: Call AI provider API here for theme analysis
            $result = self::extractThemesFromComments($comments);
            AIRequest::create(
                (int) Auth::$user->sub,
                $productionId,
                $aiProvider,
                'themes',
                null,
                null,
                null,
                'success'
            );
            Response::success($result, 'Success');
        } catch (Exception $e) {
            Response::error('Failed to analyze themes', 500);
        }
    }

    public static function revisionNotes(int $productionId): void {
        CORS::handle();
        self::requireProductionAccess($productionId);

        try {
            $comments = Comment::getByProduction($productionId);
            $aiProvider = $_ENV['AI_PROVIDER'] ?? '';
            $aiApiKey = $_ENV['AI_API_KEY'] ?? '';

            if (empty($aiProvider) || empty($aiApiKey)) {
                $result = self::buildRevisionNotesFromComments($comments);
                AIRequest::create(
                    (int) Auth::$user->sub,
                    $productionId,
                    'local',
                    'revision_notes',
                    null,
                    null,
                    null,
                    'success'
                );
                Response::success($result, 'Success');
                return;
            }

            // TODO: Call AI provider API here for revision notes generation
            $result = self::buildRevisionNotesFromComments($comments);
            AIRequest::create(
                (int) Auth::$user->sub,
                $productionId,
                $aiProvider,
                'revision_notes',
                null,
                null,
                null,
                'success'
            );
            Response::success($result, 'Success');
        } catch (Exception $e) {
            Response::error('Failed to generate revision notes', 500);
        }
    }
}
