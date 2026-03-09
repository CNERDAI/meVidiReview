<?php
require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/constants.php';
require_once __DIR__ . '/../middleware/Auth.php';
require_once __DIR__ . '/../middleware/RateLimit.php';
require_once __DIR__ . '/../middleware/CORS.php';
require_once __DIR__ . '/../utils/Response.php';
require_once __DIR__ . '/../utils/Validator.php';
require_once __DIR__ . '/../utils/JWT.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../models/EmailVerification.php';
require_once __DIR__ . '/../models/RefreshToken.php';
require_once __DIR__ . '/../utils/Mailer.php';

class AuthController {

    public static function register(): void {
        CORS::handle();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        if (!RateLimit::check("register:{$ip}", RATE_LIMIT_REGISTER_MAX, RATE_LIMIT_REGISTER_WINDOW)) {
            Response::error('Too many registration attempts. Try again later.', 429);
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['name', 'email', 'password'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $name = trim($body['name'] ?? '');
        $email = strtolower(trim($body['email'] ?? ''));
        $password = $body['password'] ?? '';

        if (!Validator::email($email)) {
            Response::error('Invalid email address', 400);
        }
        if (!Validator::minLength($password, 8)) {
            Response::error('Password must be at least 8 characters', 400);
        }
        if (!Validator::minLength($name, 1)) {
            Response::error('Name is required', 400);
        }

        try {
            if (User::findByEmail($email)) {
                Response::error('Email already registered', 409);
            }

            $passwordHash = password_hash($password, PASSWORD_DEFAULT);
            $userId = User::create($name, $email, $passwordHash, ROLES['member']);

            $code = (string) random_int(100000, 999999);
            $expiresAt = date('Y-m-d H:i:s', time() + EMAIL_VERIFICATION_EXPIRY);
            EmailVerification::create($userId, $code, $expiresAt);

            try {
                Mailer::sendVerificationCode($email, $code, $name);
            } catch (MailerException $me) {
                error_log("Registration mail failed for {$email}: " . $me->getMessage());
                Response::success([
                    'user_id' => $userId,
                    'email' => $email,
                    'mail_error' => $me->getMessage(),
                ], 'Account created but verification email failed to send. Use resend.', 201);
                return;
            }

            Response::success([
                'user_id' => $userId,
                'email' => $email,
            ], 'Registration successful. Please verify your email.', 201);
        } catch (Exception $e) {
            Response::error('Registration failed: ' . $e->getMessage(), 500);
        }
    }

    public static function verifyEmail(): void {
        CORS::handle();
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['email', 'code'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $email = strtolower(trim($body['email'] ?? ''));
        $code = trim($body['code'] ?? '');

        if (!Validator::email($email)) {
            Response::error('Invalid email address', 400);
        }

        try {
            $user = User::findByEmail($email);
            if (!$user) {
                Response::error('User not found', 404);
            }

            if (!EmailVerification::verify((int) $user['id'], $code)) {
                Response::error('Invalid or expired verification code', 400);
            }

            User::update((int) $user['id'], [
                'is_email_verified' => 1,
                'is_admin_approved' => 1,
            ]);
            Response::success(null, 'Email verified successfully');
        } catch (Exception $e) {
            Response::error('Verification failed', 500);
        }
    }

    public static function resendVerification(): void {
        CORS::handle();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        if (!RateLimit::check("resend:{$ip}", 3, 300)) {
            Response::error('Too many requests. Try again later.', 429);
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $email = strtolower(trim($body['email'] ?? ''));

        if (!Validator::email($email)) {
            Response::error('Invalid email address', 400);
        }

        try {
            $user = User::findByEmail($email);
            if (!$user) {
                Response::success(null, 'If that email is registered, a new code has been sent.');
                return;
            }

            if (!empty($user['is_email_verified'])) {
                Response::success(null, 'Email is already verified.');
                return;
            }

            EmailVerification::deleteByUser((int) $user['id']);

            $code = (string) random_int(100000, 999999);
            $expiresAt = date('Y-m-d H:i:s', time() + EMAIL_VERIFICATION_EXPIRY);
            EmailVerification::create((int) $user['id'], $code, $expiresAt);

            try {
                Mailer::sendVerificationCode($email, $code, $user['name'] ?? '');
            } catch (MailerException $me) {
                error_log("Resend mail failed for {$email}: " . $me->getMessage());
                Response::error('Email could not be sent: ' . $me->getMessage(), 502);
                return;
            }

            Response::success(null, 'Verification code sent. Check your email.');
        } catch (Exception $e) {
            Response::error('Could not resend verification code: ' . $e->getMessage(), 500);
        }
    }

    public static function login(): void {
        CORS::handle();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        if (!RateLimit::check("login:{$ip}", RATE_LIMIT_LOGIN_MAX, RATE_LIMIT_LOGIN_WINDOW)) {
            Response::error('Too many login attempts. Try again later.', 429);
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['email', 'password'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $email = strtolower(trim($body['email'] ?? ''));
        $password = $body['password'] ?? '';

        try {
            $user = User::findByEmail($email);
            if (!$user || !password_verify($password, $user['password_hash'])) {
                Response::error('Invalid email or password', 401);
            }

            if (empty($user['is_email_verified'])) {
                Response::error('Please verify your email before logging in', 403);
            }

            $roleId = (int) $user['role_id'];
            $roleName = $user['role_name'] ?? 'member';

            $accessToken = JWT::generate((int) $user['id'], $roleId, $roleName);
            $refreshToken = JWT::generateRefreshToken();
            $expiresAt = date('Y-m-d H:i:s', time() + JWT_REFRESH_EXPIRY);
            RefreshToken::create((int) $user['id'], $refreshToken, $expiresAt);

            $cookieOptions = [
                'expires' => time() + JWT_REFRESH_EXPIRY,
                'path' => '/',
                'secure' => true,
                'httponly' => true,
                'samesite' => 'Strict',
            ];
            setcookie('refresh_token', $refreshToken, $cookieOptions);

            unset($user['password_hash']);
            Response::success([
                'access_token' => $accessToken,
                'user' => $user,
            ], 'Login successful');
        } catch (Exception $e) {
            Response::error('Login failed', 500);
        }
    }

    public static function refresh(): void {
        CORS::handle();
        $refreshToken = $_COOKIE['refresh_token'] ?? null;
        if (!$refreshToken) {
            Response::error('Refresh token required', 401);
        }

        try {
            $record = RefreshToken::findByToken($refreshToken);
            if (!$record) {
                Response::error('Invalid or expired refresh token', 401);
            }

            $user = User::findById((int) $record['user_id']);
            if (!$user) {
                Response::error('User not found', 401);
            }

            RefreshToken::revoke($refreshToken);

            $accessToken = JWT::generate(
                (int) $user['id'],
                (int) $user['role_id'],
                $user['role_name'] ?? 'member'
            );
            $newRefreshToken = JWT::generateRefreshToken();
            $expiresAt = date('Y-m-d H:i:s', time() + JWT_REFRESH_EXPIRY);
            RefreshToken::create((int) $user['id'], $newRefreshToken, $expiresAt);

            $cookieOptions = [
                'expires' => time() + JWT_REFRESH_EXPIRY,
                'path' => '/',
                'secure' => true,
                'httponly' => true,
                'samesite' => 'Strict',
            ];
            setcookie('refresh_token', $newRefreshToken, $cookieOptions);

            unset($user['password_hash']);
            Response::success([
                'access_token' => $accessToken,
                'user' => $user,
            ], 'Token refreshed');
        } catch (Exception $e) {
            Response::error('Token refresh failed', 500);
        }
    }

    public static function logout(): void {
        CORS::handle();
        $refreshToken = $_COOKIE['refresh_token'] ?? null;
        if ($refreshToken) {
            try {
                RefreshToken::revoke($refreshToken);
            } catch (Exception $e) {
                // Ignore
            }
        }
        setcookie('refresh_token', '', [
            'expires' => time() - 3600,
            'path' => '/',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        Response::success(null, 'Logged out successfully');
    }

    public static function changePassword(): void {
        CORS::handle();
        Auth::requireAuth();

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $missing = Validator::required(['current_password', 'new_password'], $body);
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 400);
        }

        $currentPassword = $body['current_password'] ?? '';
        $newPassword = $body['new_password'] ?? '';

        if (!Validator::minLength($newPassword, 8)) {
            Response::error('New password must be at least 8 characters', 400);
        }

        try {
            $user = User::findById((int) Auth::$user->sub);
            if (!$user || !password_verify($currentPassword, $user['password_hash'])) {
                Response::error('Current password is incorrect', 401);
            }

            $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
            User::updatePassword((int) $user['id'], $passwordHash);
            Response::success(null, 'Password changed successfully');
        } catch (Exception $e) {
            Response::error('Password change failed', 500);
        }
    }

    public static function me(): void {
        CORS::handle();
        Auth::requireAuth();

        try {
            $user = User::findById((int) Auth::$user->sub);
            if (!$user) {
                Response::error('User not found', 404);
            }
            unset($user['password_hash']);
            Response::success($user, 'Success');
        } catch (Exception $e) {
            Response::error('Failed to fetch user', 500);
        }
    }

    public static function updateProfile(): void {
        CORS::handle();
        Auth::requireAuth();

        $body = json_decode(file_get_contents('php://input'), true) ?? [];

        $allowed = ['name'];
        $updates = [];
        foreach ($allowed as $field) {
            if (isset($body[$field]) && is_string($body[$field]) && trim($body[$field]) !== '') {
                $updates[$field] = trim($body[$field]);
            }
        }

        if (empty($updates)) {
            Response::error('No valid fields to update', 400);
        }

        try {
            User::update((int) Auth::$user->sub, $updates);
            $user = User::findById((int) Auth::$user->sub);
            unset($user['password_hash']);
            Response::success($user, 'Profile updated');
        } catch (Exception $e) {
            Response::error('Profile update failed', 500);
        }
    }
}
