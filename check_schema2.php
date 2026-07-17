<?php
define('LARAVEL_START', microtime(true));
require __DIR__.'/vendor/autoload.php';
$app = require_once __DIR__.'/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);
$app->make('Illuminate\Foundation\Bootstrap\LoadEnvironmentVariables')->bootstrap($app);
$app->make('Illuminate\Foundation\Bootstrap\LoadConfiguration')->bootstrap($app);
$app->make('Illuminate\Foundation\Bootstrap\RegisterProviders')->bootstrap($app);
$app->make('Illuminate\Foundation\Bootstrap\BootProviders')->bootstrap($app);

use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\DB;
Facade::setFacadeApplication($app);

$tables = ['online_order_items', 'order_returns', 'online_orders'];
foreach ($tables as $t) {
    echo "=== $t ===\n";
    foreach (DB::select("DESCRIBE `$t`") as $c) {
        echo "  " . $c->Field . " (" . $c->Type . ")\n";
    }
}
