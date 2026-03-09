<?php
require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../middleware/Auth.php';
require_once __DIR__ . '/../middleware/CORS.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../models/Production.php';
require_once __DIR__ . '/../models/ProductionUser.php';
require_once __DIR__ . '/../models/VideoAsset.php';
require_once __DIR__ . '/../models/Comment.php';
require_once __DIR__ . '/../models/AuditLog.php';

class CommentController {

    private static function requireVideoAccess(int $videoId): array {
        $claims = Auth::requireAuth();
        $userId = (int) $claims->sub;
        $roleName = $claims->role ?? '';

        $video = VideoAsset::findById($videoId);
        if (!$video) {
            Response::error('Video not found', 404);
        }

        $productionId = (int) $video['production_id'];
        if ($roleName === 'super_admin') {
            return [$video, $claims, true];
        }

        if (!ProductionUser::hasAccess($productionId, $userId)) {
            Response::error('Access denied', 403);
        }

        $members = ProductionUser::getByProduction($productionId);
        $canComment = false;
        foreach ($members as $m) {
            if ((int) $m['user_id'] === $userId) {
                $canComment = (bool) ($m['can_comment'] ?? true);
                break;
            }
        }

        return [$video, $claims, $canComment];
    }

    public static function index(int $videoId): void {
        CORS::handle();
        $result = self::requireVideoAccess($videoId);

        try {
            $comments = Comment::getByVideo($videoId);
            Response::success(['comments' => $comments], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch comments', 500);
        }
    }

    public static function create(int $videoId): void {
        CORS::handle();
        $result = self::requireVideoAccess($videoId);
        $video = $result[0];
        $claims = $result[1];
        $canComment = $result[2];

        if (!$canComment) {
            Response::error('Commenting not allowed', 403);
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['timestamp_seconds', 'timestamp_label', 'body'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $timestampSeconds = (float) ($body['timestamp_seconds'] ?? 0);
        $timestampLabel = trim($body['timestamp_label'] ?? '');
        $bodyText = trim($body['body'] ?? '');
        $parentId = isset($body['parent_id']) ? (int) $body['parent_id'] : null;

        if (!Validator::minLength($bodyText, 1)) {
            Response::error('Comment body is required', 400);
        }

        try {
            $productionId = (int) $video['production_id'];
            $userId = (int) $claims->sub;

            $commentId = Comment::create(
                $productionId,
                $videoId,
                $userId,
                $timestampSeconds,
                $timestampLabel,
                $bodyText,
                $parentId
            );

            $comment = Comment::findById($commentId);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create(
                $userId,
                'comment_create',
                'comment',
                $commentId,
                ['video_id' => $videoId],
                $ip
            );

            Response::success($comment, 'Comment created', 201);
        } catch (Exception $e) {
            Response::error('Failed to create comment', 500);
        }
    }

    public static function update(int $commentId): void {
        CORS::handle();
        Auth::requireAuth();

        $comment = Comment::findById($commentId);
        if (!$comment) {
            Response::error('Comment not found', 404);
        }

        if ((int) $comment['user_id'] !== (int) Auth::$user->sub) {
            Response::error('Only the author can update this comment', 403);
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $bodyText = trim($body['body'] ?? '');
        if (!Validator::minLength($bodyText, 1)) {
            Response::error('Comment body is required', 400);
        }

        try {
            Comment::update($commentId, $bodyText);
            $comment = Comment::findById($commentId);
            Response::success($comment, 'Comment updated');
        } catch (Exception $e) {
            Response::error('Failed to update comment', 500);
        }
    }

    public static function delete(int $commentId): void {
        CORS::handle();
        Auth::requireAuth();

        $comment = Comment::findById($commentId);
        if (!$comment) {
            Response::error('Comment not found', 404);
        }

        if ((int) $comment['user_id'] !== (int) Auth::$user->sub) {
            Response::error('Only the author can delete this comment', 403);
        }

        try {
            Comment::delete($commentId);
            Response::success(null, 'Comment deleted');
        } catch (Exception $e) {
            Response::error('Failed to delete comment', 500);
        }
    }

    public static function uploadImage(int $commentId): void {
        CORS::handle();
        Auth::requireAuth();

        $comment = Comment::findById($commentId);
        if (!$comment) {
            Response::error('Comment not found', 404);
        }

        if ((int) $comment['user_id'] !== (int) Auth::$user->sub) {
            Response::error('Only the author can add images', 403);
        }

        if (empty($_FILES['image']) || !is_uploaded_file($_FILES['image']['tmp_name'])) {
            Response::error('No image file uploaded', 400);
        }

        $file = $_FILES['image'];
        if (!Validator::mimeType($file, ALLOWED_IMAGE_TYPES)) {
            Response::error('Invalid image type. Allowed: jpeg, png, webp', 400);
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        $mimeToExt = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $ext = $mimeToExt[$mimeType] ?? 'jpg';
        $storedFilename = 'comment_' . $commentId . '_' . time() . '.' . $ext;
        $filePath = UPLOADS_DIR . '/' . $storedFilename;

        try {
            if (!is_dir(UPLOADS_DIR)) {
                mkdir(UPLOADS_DIR, 0755, true);
            }
            if (!move_uploaded_file($file['tmp_name'], $filePath)) {
                Response::error('Failed to save image', 500);
            }
            Comment::updateImage($commentId, $filePath);
            $comment = Comment::findById($commentId);
            Response::success($comment, 'Image uploaded');
        } catch (Exception $e) {
            if (file_exists($filePath)) {
                @unlink($filePath);
            }
            Response::error('Image upload failed', 500);
        }
    }

    public static function streamImage(int $commentId): void {
        CORS::handle();
        // Allow token auth for image display
        Auth::requireAuth();

        $comment = Comment::findById($commentId);
        if (!$comment || empty($comment['image_path'])) {
            Response::error('Image not found', 404);
        }

        $filePath = $comment['image_path'];
        if (!file_exists($filePath) || !is_readable($filePath)) {
            Response::error('Image file not found', 404);
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $filePath);
        finfo_close($finfo);

        header('Content-Type: ' . $mimeType);
        header('Content-Length: ' . filesize($filePath));
        header('Cache-Control: public, max-age=86400');
        readfile($filePath);
        exit;
    }
}
