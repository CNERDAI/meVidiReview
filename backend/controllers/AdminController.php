<?php
require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../middleware/Auth.php';
require_once __DIR__ . '/../middleware/CORS.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../models/Production.php';
require_once __DIR__ . '/../models/VideoAsset.php';
require_once __DIR__ . '/../models/Comment.php';
require_once __DIR__ . '/../models/AuditLog.php';
require_once __DIR__ . '/../models/PlatformSetting.php';

class AdminController {

    private static function requireAdmin(): void {
        $claims = Auth::requireAuth();
        $roleName = $claims->role ?? '';
        if (!in_array($roleName, ['super_admin', 'admin'])) {
            Response::error('Admin access required', 403);
        }
    }

    private static function requireSuperAdmin(): void {
        $claims = Auth::requireAuth();
        if (($claims->role ?? '') !== 'super_admin') {
            Response::error('Super admin access required', 403);
        }
    }

    public static function getPendingUsers(): void {
        CORS::handle();
        self::requireAdmin();

        try {
            $users = User::getPending();
            Response::success(['users' => $users], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch pending users', 500);
        }
    }

    public static function approveUser(int $userId): void {
        CORS::handle();
        self::requireAdmin();

        try {
            $user = User::findById($userId);
            if (!$user) {
                Response::error('User not found', 404);
            }
            if (!empty($user['is_admin_approved'])) {
                Response::error('User already approved', 400);
            }

            User::update($userId, ['is_admin_approved' => 1]);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create((int) Auth::$user->sub, 'user_approve', 'user', $userId, null, $ip);

            Response::success(null, 'User approved');
        } catch (Exception $e) {
            Response::error('Failed to approve user', 500);
        }
    }

    public static function rejectUser(int $userId): void {
        CORS::handle();
        self::requireAdmin();

        try {
            $user = User::findById($userId);
            if (!$user) {
                Response::error('User not found', 404);
            }

            User::delete($userId);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create((int) Auth::$user->sub, 'user_reject', 'user', $userId, null, $ip);

            Response::success(null, 'User rejected');
        } catch (Exception $e) {
            Response::error('Failed to reject user', 500);
        }
    }

    public static function getAllUsers(): void {
        CORS::handle();
        self::requireSuperAdmin();

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));

        try {
            $users = User::getAll($page, $perPage);
            $total = User::count();
            foreach ($users as &$u) {
                unset($u['password_hash']);
            }

            Response::success([
                'users' => $users,
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
            ], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch users', 500);
        }
    }

    public static function updateUserRole(int $userId): void {
        CORS::handle();
        self::requireSuperAdmin();

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $roleId = isset($body['role_id']) ? (int) $body['role_id'] : null;

        if ($roleId === null || !in_array($roleId, array_values(ROLES))) {
            Response::error('Invalid role_id', 400);
        }

        try {
            $user = User::findById($userId);
            if (!$user) {
                Response::error('User not found', 404);
            }

            User::update($userId, ['role_id' => $roleId]);
            $user = User::findById($userId);
            unset($user['password_hash']);

            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create((int) Auth::$user->sub, 'user_role_update', 'user', $userId, ['role_id' => $roleId], $ip);

            Response::success($user, 'Role updated');
        } catch (Exception $e) {
            Response::error('Failed to update role', 500);
        }
    }

    public static function deleteUser(int $userId): void {
        CORS::handle();
        self::requireSuperAdmin();

        if ($userId === (int) Auth::$user->sub) {
            Response::error('You cannot delete your own account', 403);
        }

        try {
            $user = User::findById($userId);
            if (!$user) {
                Response::error('User not found', 404);
            }

            User::delete($userId);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create((int) Auth::$user->sub, 'user_delete', 'user', $userId, null, $ip);

            Response::success(null, 'User deleted');
        } catch (Exception $e) {
            Response::error('Failed to delete user', 500);
        }
    }

    public static function getAllProductions(): void {
        CORS::handle();
        self::requireSuperAdmin();

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
        $search = trim($_GET['search'] ?? '');

        try {
            $productions = Production::getAllForSuperAdmin($page, $perPage, $search);
            $total = Production::countAllForSuperAdmin($search);

            Response::success([
                'productions' => $productions,
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
            ], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch productions', 500);
        }
    }

    public static function getAuditLog(): void {
        CORS::handle();
        self::requireSuperAdmin();

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
        $filters = [];
        if (!empty($_GET['action'])) {
            $filters['action'] = $_GET['action'];
        }
        if (!empty($_GET['resource_type'])) {
            $filters['resource_type'] = $_GET['resource_type'];
        }
        if (isset($_GET['user_id'])) {
            $filters['user_id'] = (int) $_GET['user_id'];
        }
        if (!empty($_GET['date_from'])) {
            $filters['date_from'] = $_GET['date_from'];
        }
        if (!empty($_GET['date_to'])) {
            $filters['date_to'] = $_GET['date_to'];
        }

        try {
            $logs = AuditLog::getAll($page, $perPage, $filters);
            $total = AuditLog::count($filters);

            Response::success([
                'logs' => $logs,
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
            ], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch audit log', 500);
        }
    }

    public static function getStats(): void {
        CORS::handle();
        self::requireSuperAdmin();

        try {
            $pdo = \Database::getConnection();

            $stmt = $pdo->query('SELECT COUNT(*) FROM users');
            $totalUsers = (int) $stmt->fetchColumn();

            $stmt = $pdo->query('SELECT COUNT(*) FROM users WHERE is_email_verified = 1 AND is_admin_approved = 0');
            $pendingUsers = (int) $stmt->fetchColumn();

            $stmt = $pdo->prepare('SELECT COUNT(*) FROM productions WHERE status = ?');
            $stmt->execute(['active']);
            $activeProductions = (int) $stmt->fetchColumn();

            $stmt = $pdo->prepare('SELECT COUNT(*) FROM productions WHERE status = ?');
            $stmt->execute(['archived']);
            $archivedProductions = (int) $stmt->fetchColumn();

            $stmt = $pdo->query('SELECT COUNT(*) FROM video_assets');
            $totalVideos = (int) $stmt->fetchColumn();

            $stmt = $pdo->query('SELECT COUNT(*) FROM comments');
            $totalComments = (int) $stmt->fetchColumn();

            Response::success([
                'total_users' => $totalUsers,
                'pending_users' => $pendingUsers,
                'active_productions' => $activeProductions,
                'archived_productions' => $archivedProductions,
                'total_videos' => $totalVideos,
                'total_comments' => $totalComments,
            ], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch stats', 500);
        }
    }

    public static function getSettings(): void {
        CORS::handle();
        self::requireSuperAdmin();

        try {
            $settings = PlatformSetting::getAll();
            if (!isset($settings['max_upload_size_mb'])) {
                $settings['max_upload_size_mb'] = '100';
            }
            Response::success(['settings' => $settings], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch settings', 500);
        }
    }

    public static function updateSettings(): void {
        CORS::handle();
        self::requireSuperAdmin();

        $body = json_decode(file_get_contents('php://input'), true) ?? [];

        if (isset($body['max_upload_size_mb'])) {
            $val = (int) $body['max_upload_size_mb'];
            if ($val < 1 || $val > 10240) {
                Response::error('Upload limit must be between 1 and 10240 MB', 400);
            }
            PlatformSetting::set('max_upload_size_mb', (string) $val);
        }

        try {
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create(
                (int) Auth::$user->sub,
                'settings_update',
                'platform_settings',
                null,
                $body,
                $ip
            );
            $settings = PlatformSetting::getAll();
            Response::success(['settings' => $settings], 'Settings updated');
        } catch (Exception $e) {
            Response::error('Failed to update settings', 500);
        }
    }

    public static function getUploadLimit(): void {
        CORS::handle();
        Auth::requireAuth();

        try {
            $mb = PlatformSetting::getMaxUploadSizeMB();
            Response::success(['max_upload_size_mb' => $mb], 'Success');
        } catch (Exception $e) {
            Response::success(['max_upload_size_mb' => 100], 'Success');
        }
    }
}
