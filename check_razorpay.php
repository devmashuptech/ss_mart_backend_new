<?php

require __DIR__.'/vendor/autoload.php';

$app = require_once __DIR__.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;

echo "Checking Razorpay Configuration...\n";
echo "=====================================\n\n";

$razorpayKey = DB::table('settings')->where('key', 'razorpay_key')->first();
$razorpaySecret = DB::table('settings')->where('key', 'razorpay_secret')->first();

if ($razorpayKey) {
    echo "Razorpay Key: " . ($razorpayKey->value ?: '[EMPTY]') . "\n";
} else {
    echo "Razorpay Key: [NOT FOUND IN DATABASE]\n";
}

if ($razorpaySecret) {
    echo "Razorpay Secret: " . ($razorpaySecret->value ? '[SET]' : '[EMPTY]') . "\n";
} else {
    echo "Razorpay Secret: [NOT FOUND IN DATABASE]\n";
}

echo "\n";

if ((!$razorpayKey || !$razorpayKey->value) || (!$razorpaySecret || !$razorpaySecret->value)) {
    echo "⚠️  RAZORPAY NOT CONFIGURED!\n\n";
    echo "To configure Razorpay:\n";
    echo "1. Go to Admin Panel → Settings → Payment Settings\n";
    echo "2. Enter your Razorpay Key and Secret\n";
    echo "3. OR run this SQL:\n\n";
    echo "   UPDATE settings SET value = 'YOUR_RAZORPAY_KEY' WHERE key = 'razorpay_key';\n";
    echo "   UPDATE settings SET value = 'YOUR_RAZORPAY_SECRET' WHERE key = 'razorpay_secret';\n\n";
    echo "For testing, use Razorpay test keys (rzp_test_...):\n";
    echo "https://dashboard.razorpay.com/app/keys\n";
} else {
    echo "✅ Razorpay is configured!\n";
}
