<?php

namespace Database\Seeders;

use App\Models\PushNotificationCampaign;
use Illuminate\Database\Seeder;

class PushNotificationCampaignSeeder extends Seeder
{
    public function run(): void
    {
        $statuses = ['completed', 'completed', 'completed', 'failed', 'completed'];
        $targets = ['all', 'android', 'ios', 'web', 'all'];

        $campaigns = [
            ['Summer Sale is Live! 🔥', 'Shop now and save up to 50% on top products. Limited time offer!', 'all'],
            ['New Arrivals Just Dropped', 'Fresh picks are in! Check out the latest additions to our store.', 'android'],
            ['Your Order Has Shipped', 'Great news — your recent order is on its way. Track it now.', 'all'],
            ['Weekend Flash Sale', 'Extra 20% off on your cart this weekend only. Don\'t miss out!', 'ios'],
            ['App Update Available', 'We\'ve released v2.1.0 with exciting new features. Update now!', 'android'],
            ['Exclusive Members Offer', 'As a valued customer, enjoy 15% off your next order — today only.', 'all'],
            ['Back in Stock Alert', 'Items in your wishlist are back in stock. Grab them before they\'re gone!', 'web'],
            ['Order Delivered ✅', 'Your order has been delivered. We hope you love it!', 'all'],
            ['Referral Bonus Credited', 'You\'ve earned ₹100 referral bonus. Use it on your next purchase.', 'ios'],
            ['Festive Deals Are Here', 'Celebrate with us! Up to 60% off on selected categories.', 'all'],
            ['Cart Reminder 🛒', 'You left items in your cart. Complete your purchase before they sell out.', 'android'],
            ['Price Drop Alert', 'A product you viewed has dropped in price. Check it out now!', 'all'],
            ['New Category Launched', 'We\'ve added Home Decor to our store. Explore 200+ new products.', 'web'],
            ['Free Delivery Today Only', 'Enjoy free delivery on all orders placed today. No minimum order!', 'all'],
            ['Review Your Recent Order', 'How was your experience? Share a review and earn 50 reward points.', 'ios'],
            ['Subscription Renewed', 'Your premium subscription has been renewed successfully. Enjoy the perks!', 'android'],
            ['Special Birthday Offer 🎂', 'Happy Birthday! Here\'s a 25% off coupon just for you: BDAY25.', 'all'],
            ['Low Stock Warning', 'Only a few units left of your saved items. Order now!', 'all'],
            ['Maintenance Scheduled', 'Scheduled maintenance on March 20 from 2–4 AM IST. Plan accordingly.', 'web'],
            ['Thank You for Shopping!', 'Your support means the world to us. Here\'s 10% off your next order.', 'all'],
        ];

        $rows = [];
        $now = now();

        foreach ($campaigns as $i => [$title, $body, $target]) {
            $status = $statuses[$i % count($statuses)];
            $total = $status === 'completed' ? rand(200, 5000) : rand(50, 300);
            $sent = $status === 'completed' ? $total : 0;
            $failed = $status === 'failed' ? $total : rand(0, (int) ($total * 0.02));
            $daysAgo = rand(1, 90);

            $rows[] = [
                'name' => 'Campaign #'.($i + 1).' — '.substr($title, 0, 40),
                'title' => $title,
                'body' => $body,
                'image_url' => null,
                'target' => $target,
                'status' => $status,
                'total_count' => $total,
                'sent_count' => $sent,
                'failed_count' => $failed,
                'created_at' => $now->copy()->subDays($daysAgo)->toDateTimeString(),
                'updated_at' => $now->copy()->subDays($daysAgo)->toDateTimeString(),
            ];
        }

        PushNotificationCampaign::insert($rows);
    }
}
