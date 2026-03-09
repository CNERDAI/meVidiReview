<?php
// Database connection singleton using PDO

class Database {
    private static ?PDO $instance = null;
    
    public static function getConnection(): PDO {
        if (self::$instance === null) {
            $host = $_ENV['MYSQL_HOST'] ?? 'localhost';
            $dbname = $_ENV['MYSQL_DB'] ?? '';
            $user = $_ENV['MYSQL_USER'] ?? '';
            $pass = $_ENV['MYSQL_PASSWORD'] ?? '';
            
            $dsn = "mysql:host={$host};dbname={$dbname};charset=utf8mb4";
            self::$instance = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        }
        return self::$instance;
    }
}
