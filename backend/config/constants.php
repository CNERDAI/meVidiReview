<?php
// Application constants

define('MAX_UPLOAD_SIZE', 500 * 1024 * 1024); // 500MB in bytes
define('GOOGLE_DRIVE_SIZE_THRESHOLD', 100 * 1024 * 1024); // 100MB — uploads above this must use Google Drive

define('ALLOWED_VIDEO_TYPES', ['video/mp4', 'video/quicktime', 'video/webm']);
define('ALLOWED_VIDEO_EXTENSIONS', ['mp4', 'mov', 'webm']);

define('ALLOWED_IMAGE_TYPES', ['image/jpeg', 'image/png', 'image/webp']);

define('JWT_ACCESS_EXPIRY', 900);      // 15 min in seconds
define('JWT_REFRESH_EXPIRY', 604800);  // 7 days

define('EMAIL_VERIFICATION_EXPIRY', 3600);  // 1 hour
define('INVITATION_EXPIRY', 604800);       // 7 days

define('RATE_LIMIT_LOGIN_MAX', 5);
define('RATE_LIMIT_LOGIN_WINDOW', 60);     // 1 minute in seconds
define('RATE_LIMIT_REGISTER_MAX', 20);
define('RATE_LIMIT_REGISTER_WINDOW', 3600); // 1 hour in seconds

define('UPLOADS_DIR', dirname(__DIR__, 2) . '/uploads');

define('ROLES', [
    'super_admin' => 1,
    'admin'       => 2,
    'member'      => 3,
    'stakeholder' => 4,
]);
