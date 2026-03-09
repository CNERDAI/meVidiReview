<?php

class JWT {
    public static function generate(int $userId, int $roleId, string $roleName): string {
        $secret = $_ENV['JWT_SECRET'] ?? '';
        if (empty($secret)) {
            throw new RuntimeException('JWT_SECRET is not configured');
        }
        $header = self::base64UrlEncode(json_encode(['typ' => 'JWT', 'alg' => 'HS256']));
        $payload = self::base64UrlEncode(json_encode([
            'sub'     => (string) $userId,
            'role_id' => $roleId,
            'role'    => $roleName,
            'iat'     => time(),
            'exp'     => time() + JWT_ACCESS_EXPIRY,
        ]));
        $signature = self::base64UrlEncode(
            hash_hmac('sha256', "{$header}.{$payload}", $secret, true)
        );
        return "{$header}.{$payload}.{$signature}";
    }

    public static function generateRefreshToken(): string {
        return bin2hex(random_bytes(32));
    }

    public static function decode(string $token): object {
        $secret = $_ENV['JWT_SECRET'] ?? '';
        if (empty($secret)) {
            throw new RuntimeException('JWT_SECRET is not configured');
        }
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new RuntimeException('Invalid token format');
        }
        [$header, $payload, $signature] = $parts;
        $validSignature = self::base64UrlEncode(
            hash_hmac('sha256', "{$header}.{$payload}", $secret, true)
        );
        if (!hash_equals($validSignature, $signature)) {
            throw new RuntimeException('Invalid token signature');
        }
        $claims = json_decode(self::base64UrlDecode($payload));
        if (!$claims) {
            throw new RuntimeException('Invalid token payload');
        }
        if (isset($claims->exp) && $claims->exp < time()) {
            throw new RuntimeException('Token expired');
        }
        return $claims;
    }

    private static function base64UrlEncode(string $data): string {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string {
        return base64_decode(strtr($data, '-_', '+/'));
    }
}
