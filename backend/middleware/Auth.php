<?php
require_once __DIR__ . '/../utils/JWT.php';
require_once __DIR__ . '/../utils/Response.php';

class Auth {
    public static ?object $user = null;

    public static function requireAuth(): object {
        $token = null;
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (preg_match('/Bearer\s+(.+)/', $header, $matches)) {
            $token = $matches[1];
        } elseif (!empty($_GET['token'])) {
            $token = $_GET['token'];
        }
        if (!$token) {
            Response::error('Authentication required', 401);
        }
        try {
            $claims = JWT::decode($token);
            self::$user = $claims;
            return $claims;
        } catch (Exception $e) {
            Response::error('Invalid or expired token', 401);
        }
    }

    public static function requireRole(string ...$roles): object {
        $claims = self::requireAuth();
        if (!in_array($claims->role, $roles)) {
            Response::error('Insufficient permissions', 403);
        }
        return $claims;
    }

    public static function optionalAuth(): ?object {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (!preg_match('/Bearer\s+(.+)/', $header, $matches)) {
            return null;
        }
        try {
            $claims = JWT::decode($matches[1]);
            self::$user = $claims;
            return $claims;
        } catch (Exception $e) {
            return null;
        }
    }
}
