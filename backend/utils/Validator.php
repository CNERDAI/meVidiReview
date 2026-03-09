<?php

class Validator {
    public static function email(string $email): string|false {
        return filter_var($email, FILTER_VALIDATE_EMAIL);
    }

    public static function required(array $fields, array $data): array {
        $missing = [];
        foreach ($fields as $field) {
            if (!isset($data[$field]) || $data[$field] === '' || $data[$field] === null) {
                $missing[] = $field;
            }
        }
        return $missing;
    }

    public static function minLength(string $value, int $min): bool {
        return strlen($value) >= $min;
    }

    public static function maxLength(string $value, int $max): bool {
        return strlen($value) <= $max;
    }

    public static function inArray(mixed $value, array $allowed): bool {
        return in_array($value, $allowed, true);
    }

    public static function mimeType(array $file, array $allowed): bool {
        if (!isset($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
            return false;
        }
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);
        return in_array($mimeType, $allowed, true);
    }
}
