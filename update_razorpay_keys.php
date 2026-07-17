<?php

// Quick script to update both Razorpay key and secret
// Usage: php update_razorpay_keys.php YOUR_KEY YOUR_SECRET

require __DIR__.'/vendor/autoload.php';

$app = require_once __DIR__.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;

if ($argc < 3) {
    echo "Usage: php update_razorpay_keys.php YOUR_KEY YOUR_SECRET\n";
    echo "\nExample for TEST keys:\n";
    echo "  php update_razorpay_keys.php rzp_test_ABC123 your_test_secret_here\n";
    echo "\nExample for LIVE keys:\n";
    echo "  php update_razorpay_keys.php rzp_live_ABC123 your_live_secret_here\n";
    exit(1);
}

$key = $argv[1];
$secret = $argv[2];

echo "Updating Razorpay Keys...\n";

DB::table('settings')->where('key', 'razorpay_key')->update(['value' => $key]);
DB::table('settings')->where('key', 'razorpay_secret')->update(['value' => $secret]);

echo "✅ Razorpay keys updated successfully!\n\n";

// Verify
$updatedKey = DB::table('settings')->where('key', 'razorpay_key')->value('value');
$updatedSecret = DB::table('settings')->where('key', 'razorpay_secret')->value('value');

echo "Current Configuration:\n";
echo "  Razorpay Key: " . $updatedKey . "\n";
echo "  Razorpay Secret: " . substr($updatedSecret, 0, 10) . "...\n";

if (str_starts_with($updatedKey, 'rzp_test_')) {
    echo "\n✅ Using TEST mode - Safe for development\n";
} else if (str_starts_with($updatedKey, 'rzp_live_')) {
    echo "\n⚠️  Using LIVE mode - Real payments will be processed!\n";
}
