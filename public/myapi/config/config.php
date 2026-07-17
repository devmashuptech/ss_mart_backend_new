<?php

// 1. Load Composer's autoloader so we have access to Laravel's packages and the env() helper function
require_once dirname(__DIR__, 3).'/vendor/autoload.php';

// 2. Safely load the .env file using Laravel's built-in Dotenv package
$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__, 3));
$dotenv->safeLoad();

// 3. Now we can use the standard $_ENV superglobal securely!
$host = $_ENV['DB_HOST'] ?? '127.0.0.1';
$dbname = $_ENV['DB_DATABASE'] ?? 'ecom_ai_raintech';
$username = $_ENV['DB_USERNAME'] ?? 'root';
$password = $_ENV['DB_PASSWORD'] ?? '';

return [
    'database' => [
        'host' => $host,
        'dbname' => $dbname,
        'username' => $username,
        'password' => $password,
    ],
    'settings' => [
        'connectionstring' => "Server={$host};Database={$dbname};Uid={$username};Pwd={$password};",
    ],
];
