<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

// define('LARAVEL_START', microtime(true));

// Check if vendor directory exists, if not redirect to setup
if (!file_exists(__DIR__.'/../vendor/autoload.php')) {
    // Check if this is already setup.php to avoid redirect loop
    if (basename($_SERVER['SCRIPT_NAME']) !== 'setup.php') {
        header('Location: /setup.php');
        exit('Dependencies not installed. Redirecting to setup...');
    }
}

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = __DIR__.'/../storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__.'/../vendor/autoload.php';

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

$app->handleRequest(Request::capture());
