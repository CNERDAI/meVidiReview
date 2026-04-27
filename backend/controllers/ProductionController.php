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
require_once __DIR__ . '/../models/ProductionUser.php';
require_once __DIR__ . '/../models/AuditLog.php';
require_once __DIR__ . '/../models/VideoAsset.php';

class ProductionController {

    private static function requireProductionAccess(int $productionId, bool $requireAdmin = false): array {
        $claims = Auth::requireAuth();
        $userId = (int) $claims->sub;
        $roleName = $claims->role ?? '';

        if ($roleName === 'super_admin') {
            $production = Production::findById($productionId);
            if (!$production) {
                Response::error('Production not found', 404);
            }
            return [$production, $claims, true];
        }

        $production = Production::findById($productionId);
        if (!$production) {
            Response::error('Production not found', 404);
        }

        $prodRole = ProductionUser::getRole($productionId, $userId);
        if (!$prodRole) {
            Response::error('Access denied', 403);
        }

        $isAdmin = $prodRole === 'admin';
        if ($requireAdmin && !$isAdmin) {
            Response::error('Admin access required', 403);
        }

        return [$production, $claims, $isAdmin];
    }

    public static function index(): void {
        CORS::handle();
        Auth::requireAuth();

        $page = max(1, (int) ($_GET['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($_GET['per_page'] ?? 20)));
        $search = trim($_GET['search'] ?? '');

        try {
            $userId = (int) Auth::$user->sub;
            $roleName = Auth::$user->role ?? '';

            if ($roleName === 'super_admin') {
                $productions = Production::getAll($page, $perPage, $search);
                $total = Production::countAll($search);
            } else {
                $productions = Production::getByUser($userId, $page, $perPage, $search);
                $total = Production::countByUser($userId, $search);
            }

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

    public static function show(int $id): void {
        CORS::handle();
        $result = self::requireProductionAccess($id, false);
        $production = $result[0];
        $claims = $result[1];
        $userId = (int) $claims->sub;
        $roleName = $claims->role ?? '';

        $me = null;
        if ($roleName === 'super_admin') {
            $me = ['role' => 'super_admin', 'can_comment' => true];
        } else {
            $membership = ProductionUser::getMembership($id, $userId);
            if ($membership) {
                $me = $membership;
            }
        }

        $payload = $production;
        if ($me !== null) {
            $payload['me'] = $me;
        }
        Response::success($payload, 'Success');
    }

    public static function create(): void {
        CORS::handle();
        $claims = Auth::requireAuth();
        $userId = (int) $claims->sub;
        $roleName = $claims->role ?? '';

        if (!in_array($roleName, ['super_admin', 'admin', 'member', 'stakeholder'])) {
            Response::error('Access required', 403);
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['title'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $title = trim($body['title'] ?? '');
        $brief = trim($body['brief'] ?? '') ?: null;
        $dueDate = trim($body['due_date'] ?? '') ?: null;

        if (!Validator::minLength($title, 1)) {
            Response::error('Title is required', 400);
        }

        try {
            $productionId = Production::create($title, $brief, $dueDate, $userId);
            ProductionUser::add($productionId, $userId, 'admin', true, null);

            $production = Production::findById($productionId);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create($userId, 'production_create', 'production', $productionId, ['title' => $title], $ip);

            Response::success($production, 'Production created', 201);
        } catch (Exception $e) {
            Response::error('Failed to create production', 500);
        }
    }

    public static function update(int $id): void {
        CORS::handle();
        $result = self::requireProductionAccess($id, true);
        $production = $result[0];
        $claims = $result[1];

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $allowed = ['title', 'brief', 'due_date', 'status'];
        $data = [];
        foreach ($allowed as $key) {
            if (isset($body[$key])) {
                $data[$key] = $body[$key];
            }
        }

        if (empty($data)) {
            Response::error('No valid fields to update', 400);
        }

        try {
            Production::update($id, $data);
            $production = Production::findById($id);
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            AuditLog::create((int) $claims->sub, 'production_update', 'production', $id, $data, $ip);

            Response::success($production, 'Production updated');
        } catch (Exception $e) {
            Response::error('Failed to update production', 500);
        }
    }

    public static function delete(int $id): void {
        CORS::handle();
        $result = self::requireProductionAccess($id, true);
        $production = $result[0];
        $claims = $result[1];

        try {
            $ip = $_SERVER['REMOTE_ADDR'] ?? null;
            $alreadyDeleted = ($production['status'] ?? '') === 'deleted';

            if ($alreadyDeleted) {
                $videos = VideoAsset::getAllByProduction($id);
                foreach ($videos as $v) {
                    $sourceType = $v['source_type'] ?? 'upload';
                    if ($sourceType === 'upload') {
                        $filePath = $v['file_path'] ?? (UPLOADS_DIR . '/' . ($v['stored_filename'] ?? ''));
                        if ($filePath && file_exists($filePath)) {
                            @unlink($filePath);
                        }
                    }
                    $thumbPath = $v['thumbnail_path'] ?? null;
                    if ($thumbPath && file_exists($thumbPath)) {
                        @unlink($thumbPath);
                    }
                }
                Production::permanentDelete($id);
                AuditLog::create((int) $claims->sub, 'production_delete', 'production', $id, null, $ip);
                Response::success(['permanent' => true], 'Production permanently deleted');
            } else {
                Production::delete($id);
                AuditLog::create((int) $claims->sub, 'production_archive', 'production', $id, null, $ip);
                Response::success(['permanent' => false], 'Production deleted');
            }
        } catch (Exception $e) {
            Response::error('Failed to delete production: ' . $e->getMessage(), 500);
        }
    }

    public static function getTeam(int $id): void {
        CORS::handle();
        self::requireProductionAccess($id, false);

        try {
            $members = ProductionUser::getByProduction($id);
            Response::success(['members' => $members], 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch team', 500);
        }
    }

    public static function addTeamMember(int $id): void {
        CORS::handle();
        self::requireProductionAccess($id, true);

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['user_id', 'role'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $userId = (int) $body['user_id'];
        $role = $body['role'] ?? 'member';
        $canComment = $body['can_comment'] ?? true;

        if (!Validator::inArray($role, ['admin', 'member', 'stakeholder'])) {
            Response::error('Invalid role', 400);
        }

        try {
            $user = User::findById($userId);
            if (!$user) {
                Response::error('User not found', 404);
            }

            ProductionUser::add($id, $userId, $role, $canComment, (int) Auth::$user->sub);
            $members = ProductionUser::getByProduction($id);
            Response::success(['members' => $members], 'Team member added');
        } catch (Exception $e) {
            Response::error('Failed to add team member', 500);
        }
    }

    public static function removeTeamMember(int $id, int $userId): void {
        CORS::handle();
        self::requireProductionAccess($id, true);

        try {
            ProductionUser::remove($id, $userId);
            $members = ProductionUser::getByProduction($id);
            Response::success(['members' => $members], 'Team member removed');
        } catch (Exception $e) {
            Response::error('Failed to remove team member', 500);
        }
    }

    public static function notify(int $id): void {
        CORS::handle();
        $result = self::requireProductionAccess($id, false);
        $production = $result[0];
        $claims = $result[1];
        $senderName = $claims->name ?? 'A team member';

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $recipientIds = isset($body['recipient_ids']) ? array_map('intval', (array) $body['recipient_ids']) : null;
        $notes = trim($body['notes'] ?? '');

        $members = ProductionUser::getByProduction($id);

        $targets = [];
        foreach ($members as $m) {
            $memberId = (int) $m['user_id'];
            if ($recipientIds !== null && !in_array($memberId, $recipientIds)) continue;
            if (!empty($m['user_email'])) {
                $targets[] = $m;
            }
        }

        require_once __DIR__ . '/../models/Comment.php';
        require_once __DIR__ . '/../utils/Mailer.php';

        $activityFeed = Comment::getByProduction($id);

        $appUrl = getenv('APP_URL') ?: 'https://cnerd.us/projects/mevidireview';
        $productionUrl = rtrim($appUrl, '/') . '/productions/' . $id;

        $sent = 0;
        $errors = [];
        foreach ($targets as $m) {
            try {
                Mailer::sendProductionUpdate(
                    $m['user_email'],
                    $m['user_name'] ?? '',
                    $senderName,
                    $production['title'],
                    $productionUrl,
                    $notes,
                    $activityFeed
                );
                $sent++;
            } catch (Exception $e) {
                $errors[] = ($m['user_email'] ?? 'unknown') . ': ' . $e->getMessage();
            }
        }

        $ip = $_SERVER['REMOTE_ADDR'] ?? null;
        AuditLog::create((int) $claims->sub, 'production_notify', 'production', $id, ['recipients' => $sent], $ip);

        Response::success([
            'sent' => $sent,
            'errors' => $errors,
        ], "Notifications sent to {$sent} team member(s)");
    }

    public static function updateTeamMember(int $id, int $userId): void {
        CORS::handle();
        self::requireProductionAccess($id, true);

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $role = isset($body['role']) ? trim($body['role']) : null;
        $canComment = isset($body['can_comment']) ? (bool) $body['can_comment'] : null;

        if ($role !== null && !in_array($role, ['admin', 'member', 'stakeholder'])) {
            Response::error('Invalid role', 400);
        }

        try {
            $members = ProductionUser::getByProduction($id);
            $member = null;
            foreach ($members as $m) {
                if ((int) $m['user_id'] === $userId) {
                    $member = $m;
                    break;
                }
            }
            if (!$member) {
                Response::error('User not in team', 404);
            }

            $newRole = $role ?? $member['role'];
            $newCanComment = $canComment !== null ? $canComment : (bool) ($member['can_comment'] ?? true);
            ProductionUser::add($id, $userId, $newRole, $newCanComment, (int) ($member['invited_by'] ?? Auth::$user->sub));

            $members = ProductionUser::getByProduction($id);
            Response::success(['members' => $members], 'Team member updated');
        } catch (Exception $e) {
            Response::error('Failed to update team member', 500);
        }
    }
}
