<?php

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';

if ($argc > 2 || ($argc === 2 && !str_starts_with($argv[1], '--create-admin='))) {
    fwrite(STDERR, "Usage: php backend/setup_db.php [--create-admin=EMAIL]\n");
    exit(1);
}

$adminEmail = null;
if ($argc === 2) {
    $adminEmail = substr($argv[1], strlen('--create-admin='));
    $password = rtrim(stream_get_contents(STDIN, 75), "\r\n");
    if (strlen($adminEmail) > 255 || !filter_var($adminEmail, FILTER_VALIDATE_EMAIL)
        || strlen($password) < 16 || strlen($password) > 72 || str_contains($password, "\0")) {
        fwrite(STDERR, "Supply a valid administrator email and a unique password of 16 to 72 bytes on stdin.\n");
        exit(1);
    }
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    unset($password);
}

try {
    $db = Database::getConnection();

    foreach (['schema.sql', 'seed.sql'] as $filename) {
        $sql = file_get_contents(dirname(__DIR__) . '/database/' . $filename);
        if ($sql === false) {
            throw new RuntimeException('Could not read database setup SQL.');
        }
        $sql = preg_replace('/^\h*--.*$/m', '', $sql);
        foreach (array_filter(array_map('trim', explode(';', $sql))) as $statement) {
            $db->exec($statement);
        }
    }

    if ($adminEmail !== null) {
        $db->beginTransaction();
        $roleId = $db->query("SELECT id FROM roles WHERE name = 'super_admin' FOR UPDATE")->fetchColumn();
        if ($roleId === false) {
            throw new RuntimeException('Super administrator role is missing.');
        }

        $existingAdmin = $db->prepare('SELECT id FROM users WHERE role_id = ? LIMIT 1 FOR UPDATE');
        $existingAdmin->execute([$roleId]);
        if ($existingAdmin->fetchColumn() !== false) {
            $db->rollBack();
            fwrite(STDERR, "A super administrator already exists. Setup did not change the account.\n");
            exit(1);
        }

        $admin = $db->prepare(
            "INSERT INTO users (name, email, password_hash, role_id, is_email_verified, is_admin_approved)
             VALUES ('Platform Administrator', ?, ?, ?, 1, 1)"
        );
        $admin->execute([$adminEmail, $passwordHash, $roleId]);
        $db->commit();
        fwrite(STDOUT, "Initial super administrator created.\n");
    }

    fwrite(STDOUT, "Database setup complete.\n");
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(STDERR, "Database setup failed. Check the connection, permissions, schema, and whether the email is already registered.\n");
    exit(1);
}
