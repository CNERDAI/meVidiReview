<?php
require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../middleware/CORS.php';

CORS::handle();

$method = $_SERVER['REQUEST_METHOD'];
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Strip base path variations (subdirectory deployment and local dev)
$path = $uri;
$path = preg_replace('#^/projects/mevidi[rR]eview/api#i', '', $path);
$path = preg_replace('#^/api#', '', $path);
$path = '/' . trim($path, '/');
if ($path === '/') $path = '/';

// Exact route map: "METHOD /path" => [Controller, 'method']
$exactRoutes = [
    'POST /auth/register'         => ['AuthController', 'register'],
    'POST /auth/verify-email'     => ['AuthController', 'verifyEmail'],
    'POST /auth/resend-verification' => ['AuthController', 'resendVerification'],
    'POST /auth/login'            => ['AuthController', 'login'],
    'POST /auth/refresh'          => ['AuthController', 'refresh'],
    'POST /auth/logout'           => ['AuthController', 'logout'],
    'POST /auth/change-password'  => ['AuthController', 'changePassword'],
    'GET /auth/me'                => ['AuthController', 'me'],
    'PATCH /auth/me'              => ['AuthController', 'updateProfile'],

    'GET /productions'            => ['ProductionController', 'index'],
    'POST /productions'           => ['ProductionController', 'create'],

    'GET /admin/users/pending'    => ['AdminController', 'getPendingUsers'],
    'GET /admin/users'            => ['AdminController', 'getAllUsers'],
    'GET /admin/productions'      => ['AdminController', 'getAllProductions'],
    'GET /admin/audit-log'        => ['AdminController', 'getAuditLog'],
    'GET /admin/stats'            => ['AdminController', 'getStats'],
    'GET /admin/settings'         => ['AdminController', 'getSettings'],
    'PUT /admin/settings'         => ['AdminController', 'updateSettings'],
    'GET /admin/upload-limit'     => ['AdminController', 'getUploadLimit'],
];

// Parametric route map: regex pattern => [Controller, 'method', paramNames]
$parametricRoutes = [
    ['#^GET /productions/(\d+)$#', ['ProductionController', 'show'], ['id']],
    ['#^(?:PUT|PATCH) /productions/(\d+)$#', ['ProductionController', 'update'], ['id']],
    ['#^DELETE /productions/(\d+)$#', ['ProductionController', 'delete'], ['id']],
    ['#^GET /productions/(\d+)/team$#', ['ProductionController', 'getTeam'], ['id']],
    ['#^POST /productions/(\d+)/team$#', ['ProductionController', 'addTeamMember'], ['id']],
    ['#^PUT /productions/(\d+)/team/(\d+)$#', ['ProductionController', 'updateTeamMember'], ['id', 'userId']],
    ['#^DELETE /productions/(\d+)/team/(\d+)$#', ['ProductionController', 'removeTeamMember'], ['id', 'userId']],

    ['#^GET /productions/(\d+)/videos$#', ['VideoController', 'list'], ['id']],
    ['#^POST /productions/(\d+)/videos$#', ['VideoController', 'upload'], ['id']],
    ['#^POST /productions/(\d+)/videos/google-drive$#', ['VideoController', 'addGoogleDrive'], ['id']],
    ['#^POST /videos/(\d+)/thumbnail$#', ['VideoController', 'uploadThumbnail'], ['id']],
    ['#^GET /videos/(\d+)/stream$#', ['VideoController', 'stream'], ['id']],
    ['#^DELETE /videos/(\d+)$#', ['VideoController', 'delete'], ['id']],

    ['#^GET /videos/(\d+)/comments$#', ['CommentController', 'index'], ['id']],
    ['#^POST /videos/(\d+)/comments$#', ['CommentController', 'create'], ['id']],
    ['#^PUT /comments/(\d+)$#', ['CommentController', 'update'], ['id']],
    ['#^DELETE /comments/(\d+)$#', ['CommentController', 'delete'], ['id']],
    ['#^POST /comments/(\d+)/image$#', ['CommentController', 'uploadImage'], ['id']],
    ['#^GET /comments/(\d+)/image$#', ['CommentController', 'streamImage'], ['id']],

    ['#^POST /admin/users/(\d+)/approve$#', ['AdminController', 'approveUser'], ['id']],
    ['#^POST /admin/users/(\d+)/reject$#', ['AdminController', 'rejectUser'], ['id']],
    ['#^PUT /admin/users/(\d+)/role$#', ['AdminController', 'updateUserRole'], ['id']],
    ['#^DELETE /admin/users/(\d+)$#', ['AdminController', 'deleteUser'], ['id']],

    ['#^POST /productions/(\d+)/notify$#', ['ProductionController', 'notify'], ['id']],

    ['#^POST /productions/(\d+)/invitations$#', ['InvitationController', 'send'], ['id']],
    ['#^GET /invitations/([^/]+)$#', ['InvitationController', 'getByToken'], ['token']],
    ['#^POST /invitations/([^/]+)/accept$#', ['InvitationController', 'accept'], ['token']],
    ['#^GET /productions/(\d+)/invitations$#', ['InvitationController', 'getByProduction'], ['id']],
    ['#^DELETE /productions/(\d+)/invitations/(\d+)$#', ['InvitationController', 'delete'], ['id', 'invitationId']],
    ['#^POST /productions/(\d+)/invitations/(\d+)/resend$#', ['InvitationController', 'resend'], ['id', 'invitationId']],

    ['#^POST /productions/(\d+)/ai/summarize$#', ['AIController', 'summarize'], ['id']],
    ['#^POST /productions/(\d+)/ai/themes$#', ['AIController', 'themes'], ['id']],
    ['#^POST /productions/(\d+)/ai/revision-notes$#', ['AIController', 'revisionNotes'], ['id']],
];

// Temporary diagnostic endpoint -- remove after email is working
if ($method === 'GET' && $path === '/debug/mail') {
    require_once __DIR__ . '/../utils/Mailer.php';
    header('Content-Type: application/json');
    echo json_encode(Mailer::diagnose(), JSON_PRETTY_PRINT);
    exit;
}

// Temporary migration endpoint -- remove after running
if ($method === 'GET' && $path === '/migrate/google-drive') {
    require_once __DIR__ . '/../config/database.php';
    header('Content-Type: application/json');
    try {
        $pdo = Database::getConnection();
        $pdo->exec("
            ALTER TABLE `video_assets`
              ADD COLUMN `source_type` ENUM('upload','google_drive') NOT NULL DEFAULT 'upload' AFTER `status`,
              ADD COLUMN `google_drive_file_id` VARCHAR(255) NULL AFTER `source_type`
        ");
        $pdo->exec("
            ALTER TABLE `video_assets`
              MODIFY COLUMN `stored_filename` VARCHAR(255) NULL,
              MODIFY COLUMN `file_path` VARCHAR(500) NULL
        ");
        echo json_encode(['success' => true, 'message' => 'Migration complete']);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
    exit;
}

if ($method === 'GET' && $path === '/config/google') {
    CORS::handle();
    header('Content-Type: application/json');
    echo json_encode([
        'client_id' => getenv('GOOGLE_CLIENT_ID') ?: '',
        'api_key' => getenv('GOOGLE_API_KEY') ?: '',
    ]);
    exit;
}

$routeKey = "{$method} {$path}";

// Try exact match first
if (isset($exactRoutes[$routeKey])) {
    $handler = $exactRoutes[$routeKey];
    require_once __DIR__ . '/../controllers/' . $handler[0] . '.php';
    call_user_func($handler);
    exit;
}

// Try parametric match
foreach ($parametricRoutes as $route) {
    [$pattern, $handler, $paramNames] = $route;
    if (preg_match($pattern, $routeKey, $matches)) {
        array_shift($matches); // Remove full match
        $params = array_combine($paramNames, $matches);
        require_once __DIR__ . '/../controllers/' . $handler[0] . '.php';
        call_user_func_array($handler, array_values($params));
        exit;
    }
}

// 404 - no route matched
header('Content-Type: application/json');
http_response_code(404);
echo json_encode(['error' => 'Not found', 'path' => $path]);
