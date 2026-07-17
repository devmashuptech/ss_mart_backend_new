<?php

// Quick script to update Razorpay secret
// Usage: php set_razorpay_secret.php YOUR_SECRET_KEY_HERE

require __DIR__.'/vendor/autoload.php';

$app = require_once __DIR__.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;

if ($argc < 2) {
    echo "Usage: php set_razorpay_secret.php YOUR_SECRET_KEY_HERE\n";
    echo "\nExample:\n";
    echo "  php set_razorpay_secret.php rzp_test_ABC123XYZ456\n";
    exit(1);
}

$secret = $argv[1];

echo "Setting Razorpay Secret...\n";

DB::table('settings')
    ->where('key', 'razorpay_secret')
    ->update(['value' => $secret]);

echo "✅ Razorpay Secret updated successfully!\n\n";

// Verify
$key = DB::table('settings')->where('key', 'razorpay_key')->value('value');
$updatedSecret = DB::table('settings')->where('key', 'razorpay_secret')->value('value');

echo "Current Configuration:\n";
echo "  Razorpay Key: " . ($key ?: '[EMPTY]') . "\n";
echo "  Razorpay Secret: " . ($updatedSecret ? '[SET - ' . substr($updatedSecret, 0, 10) . '...]' : '[EMPTY]') . "\n";
