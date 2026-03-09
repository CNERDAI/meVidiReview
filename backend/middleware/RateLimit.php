<?php

class RateLimit {
    private static string $baseDir = '/tmp/mevidireview_ratelimit/';

    public static function check(string $key, int $maxAttempts, int $windowSeconds): bool {
        $hash = md5($key);
        $filePath = self::$baseDir . $hash;

        if (!is_dir(self::$baseDir)) {
            mkdir(self::$baseDir, 0755, true);
        }

        $now = time();
        $cutoff = $now - $windowSeconds;
        $attempts = [];

        if (file_exists($filePath)) {
            $content = file_get_contents($filePath);
            $data = json_decode($content, true);
            if (is_array($data['attempts'] ?? null)) {
                $attempts = array_filter($data['attempts'], fn($ts) => $ts >= $cutoff);
            }
        }

        if (count($attempts) >= $maxAttempts) {
            return false;
        }

        $attempts[] = $now;
        file_put_contents($filePath, json_encode(['attempts' => array_values($attempts)]));

        return true;
    }
}
