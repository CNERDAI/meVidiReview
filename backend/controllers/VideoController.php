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
require_once __DIR__ . '/../models/AuditLog.php';
require_once __DIR__ . '/../models/PlatformSetting.php';
require_once __DIR__ . '/../models/Comment.php';

class VideoController {

    private static function requireProductionAdmin(int $productionId): void {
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

        $prodRole = ProductionUser::getRole($productionId, $userId);
        if ($prodRole !== 'admin') {
            Response::error('Admin access required on production', 403);
        }
    }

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

    public static function list(int $productionId): void {
        CORS::handle();
        self::requireProductionAccess($productionId);

        try {
            $videos = VideoAsset::getAllByProduction($productionId);
            Response::success(['videos' => $videos], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch videos', 500);
        }
    }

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
            return [$video, $claims];
        }

        if (!ProductionUser::hasAccess($productionId, $userId)) {
            Response::error('Access denied', 403);
        }

        return [$video, $claims];
    }

    public static function upload(int $productionId): void {
        CORS::handle();
        self::requireProductionAccess($productionId);

        if (empty($_FILES['video']) || !is_uploaded_file($_FILES['video']['tmp_name'])) {
            Response::error('No video file uploaded', 400);
        }

        $file = $_FILES['video'];
        $maxBytes = PlatformSetting::getMaxUploadSizeBytes();
        $maxMB = PlatformSetting::getMaxUploadSizeMB();

        if ($file['size'] > $maxBytes) {
            Response::error("File exceeds maximum upload size of {$maxMB} MB", 400);
        }

        if (!Validator::mimeType($file, ALLOWED_VIDEO_TYPES)) {
            Response::error('Invalid video type. Allowed: ' . implode(', ', ALLOWED_VIDEO_EXTENSIONS), 400);
        }

        $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
        if (!in_array(strtolower($ext), array_map('strtolower', ALLOWED_VIDEO_EXTENSIONS))) {
            Response::error('Invalid file extension', 400);
        }

        $originalFilename = basename($file['name']);
        $sanitized = preg_replace('/[^a-zA-Z0-9._-]/', '_', pathinfo($originalFilename, PATHINFO_FILENAME));
        $storedFilename = $productionId . '_' . time() . '_' . $sanitized . '.' . strtolower($ext);
        $filePath = UPLOADS_DIR . '/' . $storedFilename;

        try {
            if (!is_dir(UPLOADS_DIR)) {
                mkdir(UPLOADS_DIR, 0755, true);
            }

            if (!move_uploaded_file($file['tmp_name'], $filePath)) {
                Response::error('Failed to save file', 500);
            }

            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            $mimeType = finfo_file($finfo, $filePath);
            finfo_close($finfo);

            $videoId = VideoAsset::create(
                $productionId,
                $originalFilename,
                $storedFilename,
                $filePath,
                $mimeType,
                (int) $file['size'],
                (int) Auth::$user->sub
            );

            $video = VideoAsset::findById($videoId);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create(
                (int) Auth::$user->sub,
                'video_upload',
                'video_asset',
                $videoId,
                ['filename' => $originalFilename],
                $ip
            );

            Response::success($video, 'Video uploaded', 201);
        } catch (Exception $e) {
            if (file_exists($filePath)) {
                @unlink($filePath);
            }
            Response::error('Upload failed', 500);
        }
    }

    public static function addGoogleDrive(int $productionId): void {
        CORS::handle();
        self::requireProductionAccess($productionId);

        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input) {
            Response::error('Invalid request body', 400);
        }

        $fileId = trim($input['google_drive_file_id'] ?? '');
        $filename = trim($input['filename'] ?? '');
        $mimeType = trim($input['mime_type'] ?? 'video/mp4');
        $fileSize = (int) ($input['file_size'] ?? 0);

        if (!$fileId || !$filename) {
            Response::error('google_drive_file_id and filename are required', 400);
        }

        $allowedMimes = ALLOWED_VIDEO_TYPES;
        if (!in_array($mimeType, $allowedMimes)) {
            Response::error('Invalid video type. Allowed: ' . implode(', ', ALLOWED_VIDEO_EXTENSIONS), 400);
        }

        try {
            $videoId = VideoAsset::createGoogleDrive(
                $productionId,
                $filename,
                $fileId,
                $mimeType,
                $fileSize,
                (int) Auth::$user->sub
            );

            $video = VideoAsset::findById($videoId);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create(
                (int) Auth::$user->sub,
                'video_google_drive',
                'video_asset',
                $videoId,
                ['filename' => $filename, 'google_drive_file_id' => $fileId],
                $ip
            );

            Response::success($video, 'Google Drive video added', 201);
        } catch (Exception $e) {
            Response::error('Failed to add Google Drive video', 500);
        }
    }

    public static function uploadThumbnail(int $videoId): void {
        CORS::handle();
        $video = VideoAsset::findById($videoId);
        if (!$video) {
            Response::error('Video not found', 404);
        }
        self::requireProductionAdmin((int) $video['production_id']);

        if (empty($_FILES['thumbnail']) || !is_uploaded_file($_FILES['thumbnail']['tmp_name'])) {
            Response::error('No thumbnail file uploaded', 400);
        }

        $file = $_FILES['thumbnail'];
        if (!Validator::mimeType($file, ALLOWED_IMAGE_TYPES)) {
            Response::error('Invalid image type. Allowed: jpeg, png, webp', 400);
        }

        $mimeToExt = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
        ];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);
        $ext = $mimeToExt[$mimeType] ?? 'jpg';
        $storedFilename = 'thumb_' . $videoId . '_' . time() . '.' . $ext;
        $filePath = UPLOADS_DIR . '/' . $storedFilename;

        try {
            if (!is_dir(UPLOADS_DIR)) {
                mkdir(UPLOADS_DIR, 0755, true);
            }

            if (!move_uploaded_file($file['tmp_name'], $filePath)) {
                Response::error('Failed to save thumbnail', 500);
            }

            VideoAsset::update($videoId, ['thumbnail_path' => $filePath]);
            $video = VideoAsset::findById($videoId);

            Response::success($video, 'Thumbnail uploaded');
        } catch (Exception $e) {
            if (file_exists($filePath)) {
                @unlink($filePath);
            }
            Response::error('Thumbnail upload failed', 500);
        }
    }

    public static function stream(int $videoId): void {
        CORS::handle();
        $result = self::requireVideoAccess($videoId);
        $video = $result[0];

        $isDownload = isset($_GET['download']) && $_GET['download'] === '1';
        $sourceType = $video['source_type'] ?? 'upload';

        if ($sourceType === 'google_drive') {
            self::streamGoogleDrive($video, $isDownload);
            return;
        }

        set_time_limit(0);
        ignore_user_abort(false);

        $filePath = $video['file_path'] ?? (UPLOADS_DIR . '/' . $video['stored_filename']);
        if (!file_exists($filePath) || !is_readable($filePath)) {
            Response::error('Video file not found', 404);
        }

        $fileSize = filesize($filePath);
        $mimeType = $video['mime_type'] ?? 'video/mp4';

        header('Content-Type: ' . $mimeType);
        header('Content-Length: ' . $fileSize);
        header('Accept-Ranges: bytes');

        if ($isDownload) {
            $filename = $video['original_filename'] ?? 'video.mp4';
            header('Content-Disposition: attachment; filename="' . addslashes($filename) . '"');
        }

        $chunkSize = 262144; // 256 KB for better video throughput

        $range = $_SERVER['HTTP_RANGE'] ?? null;
        if ($range !== null && preg_match('/bytes=(\d+)-(\d*)/', $range, $matches)) {
            $start = (int) $matches[1];
            $end = isset($matches[2]) && $matches[2] !== '' ? (int) $matches[2] : $fileSize - 1;
            $end = min($end, $fileSize - 1);
            $length = $end - $start + 1;

            http_response_code(206);
            header('Content-Range: bytes ' . $start . '-' . $end . '/' . $fileSize);
            header('Content-Length: ' . $length);

            $fp = fopen($filePath, 'rb');
            fseek($fp, $start);
            while ($length > 0 && !feof($fp)) {
                $read = min($chunkSize, $length);
                echo fread($fp, $read);
                $length -= $read;
                if (ob_get_level()) {
                    ob_flush();
                }
                flush();
            }
            fclose($fp);
        } else {
            $fp = fopen($filePath, 'rb');
            while (!feof($fp)) {
                echo fread($fp, $chunkSize);
                if (ob_get_level()) {
                    ob_flush();
                }
                flush();
            }
            fclose($fp);
        }
        exit;
    }

    private static function streamGoogleDrive(array $video, bool $isDownload = false): void {
        $fileId = $video['google_drive_file_id'] ?? '';
        $gdriveToken = trim($_GET['gdrive'] ?? $_GET['gdrive_token'] ?? '');
        $googleApiKey = getenv('GOOGLE_API_KEY') ?: '';
        $appUrl = getenv('APP_URL') ?: 'https://cnerd.us/projects/mevidireview';
        $appParts = parse_url($appUrl);
        $referer = !empty($appParts['scheme']) && !empty($appParts['host'])
            ? $appParts['scheme'] . '://' . $appParts['host'] . '/'
            : 'https://cnerd.us/';

        if (!$fileId) {
            Response::error('Google Drive file ID missing', 500);
        }

        if (!$gdriveToken && !$googleApiKey) {
            Response::error('Google Drive access is not configured. Please sign in again.', 401);
        }

        set_time_limit(0);
        ignore_user_abort(false);
        while (ob_get_level()) {
            ob_end_clean();
        }

        $driveUrl = "https://www.googleapis.com/drive/v3/files/{$fileId}?alt=media";
        if (!$gdriveToken) {
            $driveUrl .= '&key=' . rawurlencode($googleApiKey);
        }
        $mimeType = $video['mime_type'] ?? 'video/mp4';

        $curlHeaders = [];
        if ($gdriveToken) {
            $curlHeaders[] = 'Authorization: Bearer ' . $gdriveToken;
        } else {
            $curlHeaders[] = 'Referer: ' . $referer;
        }
        $range = $_SERVER['HTTP_RANGE'] ?? null;
        if ($range !== null) {
            $curlHeaders[] = "Range: {$range}";
        }

        if ($isDownload) {
            $filename = $video['original_filename'] ?? 'video.mp4';
            header('Content-Disposition: attachment; filename="' . addslashes($filename) . '"');
        }

        $ch = curl_init($driveUrl);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_MAXREDIRS, 5);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, false);
        curl_setopt($ch, CURLOPT_HEADER, false);
        curl_setopt($ch, CURLOPT_HTTPHEADER, $curlHeaders);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 10);
        curl_setopt($ch, CURLOPT_LOW_SPEED_LIMIT, 1);
        curl_setopt($ch, CURLOPT_LOW_SPEED_TIME, 30);

        $headersReceived = false;
        $driveHttpCode = 0;
        curl_setopt($ch, CURLOPT_HEADERFUNCTION, function ($ch, $header) use (&$headersReceived, &$driveHttpCode, $mimeType) {
            $len = strlen($header);
            if (!$headersReceived) {
                $driveHttpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                if ($driveHttpCode && $driveHttpCode !== 0) {
                    if ($driveHttpCode === 206) {
                        http_response_code(206);
                    } elseif ($driveHttpCode >= 400) {
                        return $len;
                    }
                    $headersReceived = true;
                }
            }
            if ($driveHttpCode >= 400) {
                return $len;
            }
            $parts = explode(':', $header, 2);
            if (count($parts) === 2) {
                $name = strtolower(trim($parts[0]));
                $value = trim($parts[1]);
                $forward = ['content-length', 'content-range', 'accept-ranges'];
                if (in_array($name, $forward)) {
                    header(trim($parts[0]) . ': ' . $value);
                }
                if ($name === 'content-type') {
                    header('Content-Type: ' . $mimeType);
                }
            }
            return $len;
        });

        header('Content-Type: ' . $mimeType);
        header('Accept-Ranges: bytes');
        header('Cache-Control: private, max-age=3600, immutable');

        $errorBody = '';
        curl_setopt($ch, CURLOPT_WRITEFUNCTION, function ($ch, $data) use (&$driveHttpCode, &$errorBody) {
            if ($driveHttpCode >= 400) {
                $errorBody .= $data;
                return strlen($data);
            }
            echo $data;
            if (ob_get_level()) {
                ob_flush();
            }
            flush();
            return strlen($data);
        });

        curl_exec($ch);

        if (curl_errno($ch)) {
            $error = curl_error($ch);
            curl_close($ch);
            Response::error('Failed to stream from Google Drive: ' . $error, 502);
        }

        curl_close($ch);

        if ($driveHttpCode >= 400) {
            $msg = 'Google Drive returned error ' . $driveHttpCode;
            if ($driveHttpCode === 401 || $driveHttpCode === 403) {
                $msg = 'Google Drive token expired or access denied. Please sign in again.';
            }
            header_remove('Content-Type');
            header_remove('Content-Length');
            header_remove('Accept-Ranges');
            header_remove('Cache-Control');
            Response::error($msg, $driveHttpCode === 401 || $driveHttpCode === 403 ? 401 : 502);
        }

        exit;
    }

    public static function delete(int $videoId): void {
        CORS::handle();
        $result = self::requireVideoAccess($videoId);
        $video = $result[0];
        $claims = $result[1];
        $productionId = (int) $video['production_id'];

        $isSuperAdmin = $claims->role === 'super_admin';
        $isAdmin = $isSuperAdmin || ProductionUser::getRole($productionId, (int) $claims->sub) === 'admin';

        if (!$isAdmin) {
            Response::error('Admin access required', 403);
        }

        try {
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            $alreadyDeleted = ($video['status'] ?? '') === 'deleted';

            if ($alreadyDeleted) {
                $sourceType = $video['source_type'] ?? 'upload';
                if ($sourceType === 'upload') {
                    $filePath = $video['file_path'] ?? (UPLOADS_DIR . '/' . ($video['stored_filename'] ?? ''));
                    if ($filePath && file_exists($filePath)) {
                        @unlink($filePath);
                    }
                }
                $thumbPath = $video['thumbnail_path'] ?? null;
                if ($thumbPath && file_exists($thumbPath)) {
                    @unlink($thumbPath);
                }
                try {
                    foreach (Comment::getImagePathsByVideo($videoId) as $imgPath) {
                        if ($imgPath && file_exists($imgPath)) {
                            @unlink($imgPath);
                        }
                    }
                } catch (Exception $ignored) {}
                $rowsDeleted = VideoAsset::permanentDelete($videoId);
                AuditLog::create((int) $claims->sub, 'video_delete', 'video_asset', $videoId, null, $ip);
                Response::success(['permanent' => true, 'rows_deleted' => $rowsDeleted], 'Video permanently deleted');
            } else {
                VideoAsset::delete($videoId);
                AuditLog::create((int) $claims->sub, 'video_archive', 'video_asset', $videoId, null, $ip);
                Response::success(['permanent' => false], 'Video deleted');
            }
        } catch (Exception $e) {
            Response::error('Failed to delete video: ' . $e->getMessage(), 500);
        }
    }
}
