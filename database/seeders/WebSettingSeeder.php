<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class WebSettingSeeder extends Seeder
{
    /**
     * Return the default web settings for a given store.
     * Used both by the seeder and when provisioning a new store.
     */
    public static function defaultSettings(int $storeId): array
    {
        return [
            [
                'store_id' => $storeId,
                'key' => 'about_us',
                'title' => 'About Us',
                'slug' => 'about-us',
                'content' => '<h2>Welcome to Our E-Commerce Platform</h2>
                    <p>We are a leading online shopping destination dedicated to bringing you the finest products at competitive prices. Our mission is to revolutionize the way you shop online by combining cutting-edge technology with exceptional customer service.</p>
                    
                    <h3>Our Story</h3>
                    <p>Founded with a vision to make quality products accessible to everyone, we have grown from a small startup to a trusted name in e-commerce. Our journey has been driven by our commitment to customer satisfaction and continuous innovation.</p>
                    
                    <h3>Why Choose Us</h3>
                    <ul>
                        <li><strong>Wide Selection:</strong> Discover thousands of products across multiple categories</li>
                        <li><strong>Quality Assurance:</strong> All products are carefully vetted for quality</li>
                        <li><strong>Competitive Pricing:</strong> We offer the best prices without compromising on quality</li>
                        <li><strong>Fast Delivery:</strong> Quick and reliable shipping to your doorstep</li>
                        <li><strong>Secure Shopping:</strong> Your data and transactions are fully protected</li>
                    </ul>
                    
                    <h3>Our Values</h3>
                    <p>Customer satisfaction, integrity, innovation, and sustainability are the core values that guide everything we do.</p>',
                'is_active' => true,
                'sort_order' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'store_id' => $storeId,
                'key' => 'contact_us',
                'title' => 'Contact Us',
                'slug' => 'contact-us',
                'content' => '<h2>Get In Touch</h2>
                    <p>We\'re here to help! If you have any questions, concerns, or feedback, please don\'t hesitate to reach out to us.</p>
                    
                    <h3>Customer Support</h3>
                    <p>Our dedicated support team is available to assist you with:</p>
                    <ul>
                        <li>Order inquiries and tracking</li>
                        <li>Product information and recommendations</li>
                        <li>Returns and refunds</li>
                        <li>Technical support</li>
                        <li>General questions</li>
                    </ul>
                    
                    <h3>Contact Information</h3>
                    <p><strong>Email:</strong> support@example.com</p>
                    <p><strong>Phone:</strong> +1 (555) 123-4567</p>
                    <p><strong>Business Hours:</strong> Monday - Friday, 9:00 AM - 6:00 PM (EST)</p>
                    
                    <h3>Response Time</h3>
                    <p>We strive to respond to all inquiries within 24 hours during business days. For urgent matters, please call our customer support hotline.</p>',
                'is_active' => true,
                'sort_order' => 2,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'store_id' => $storeId,
                'key' => 'privacy_policy',
                'title' => 'Privacy Policy',
                'slug' => 'privacy-policy',
                'content' => '<h2>Privacy Policy</h2>
                    <p><em>Last updated: '.now()->format('F d, Y').'</em></p>
                    
                    <h3>Introduction</h3>
                    <p>We respect your privacy and are committed to protecting your personal data. This privacy policy will inform you about how we look after your personal data when you visit our website and tell you about your privacy rights.</p>
                    
                    <h3>Information We Collect</h3>
                    <p>We may collect, use, store and transfer different kinds of personal data about you including:</p>
                    <ul>
                        <li><strong>Identity Data:</strong> Name, username, date of birth</li>
                        <li><strong>Contact Data:</strong> Email address, telephone numbers, billing and delivery addresses</li>
                        <li><strong>Transaction Data:</strong> Details about payments and products you have purchased</li>
                        <li><strong>Technical Data:</strong> IP address, browser type, device information</li>
                        <li><strong>Usage Data:</strong> Information about how you use our website and services</li>
                    </ul>
                    
                    <h3>How We Use Your Information</h3>
                    <p>We use your personal data for the following purposes:</p>
                    <ul>
                        <li>Processing and delivering your orders</li>
                        <li>Managing your account and providing customer support</li>
                        <li>Improving our website and services</li>
                        <li>Sending marketing communications (with your consent)</li>
                        <li>Complying with legal obligations</li>
                    </ul>
                    
                    <h3>Data Security</h3>
                    <p>We have implemented appropriate security measures to prevent your personal data from being accidentally lost, used, or accessed in an unauthorized way.</p>
                    
                    <h3>Your Rights</h3>
                    <p>You have the right to access, correct, delete, or restrict the use of your personal data. Contact us to exercise these rights.</p>',
                'is_active' => true,
                'sort_order' => 3,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'store_id' => $storeId,
                'key' => 'terms_conditions',
                'title' => 'Terms & Conditions',
                'slug' => 'terms-and-conditions',
                'content' => '<h2>Terms and Conditions</h2>
                    <p><em>Last updated: '.now()->format('F d, Y').'</em></p>
                    
                    <h3>Agreement to Terms</h3>
                    <p>By accessing and using our website, you accept and agree to be bound by the terms and provisions of this agreement. If you do not agree to these terms, please do not use our services.</p>
                    
                    <h3>Use of Our Service</h3>
                    <p>You agree to use our service only for lawful purposes and in accordance with these Terms. You agree not to:</p>
                    <ul>
                        <li>Use the service in any way that violates applicable laws or regulations</li>
                        <li>Engage in any conduct that restricts or inhibits anyone\'s use of the service</li>
                        <li>Attempt to gain unauthorized access to any portion of the service</li>
                        <li>Use any automated system to access the service</li>
                    </ul>
                    
                    <h3>Account Registration</h3>
                    <p>To access certain features, you may be required to create an account. You are responsible for maintaining the confidentiality of your account information and password.</p>
                    
                    <h3>Product Information</h3>
                    <p>We strive to provide accurate product descriptions and pricing. However, we do not warrant that product descriptions or other content is accurate, complete, reliable, or error-free.</p>
                    
                    <h3>Orders and Payments</h3>
                    <p>All orders are subject to acceptance and availability. We reserve the right to refuse or cancel any order. Payment must be received before order processing.</p>
                    
                    <h3>Intellectual Property</h3>
                    <p>All content on this website, including text, graphics, logos, and images, is our property and protected by copyright laws.</p>
                    
                    <h3>Limitation of Liability</h3>
                    <p>We shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of our service.</p>',
                'is_active' => true,
                'sort_order' => 4,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'store_id' => $storeId,
                'key' => 'refund_policy',
                'title' => 'Refund Policy',
                'slug' => 'refund-policy',
                'content' => '<h2>Refund Policy</h2>
                    <p>We want you to be completely satisfied with your purchase. If you\'re not happy with your order, we\'re here to help.</p>
                    
                    <h3>Eligibility for Refunds</h3>
                    <p>To be eligible for a refund, your item must meet the following conditions:</p>
                    <ul>
                        <li>The item must be unused and in the same condition that you received it</li>
                        <li>The item must be in the original packaging</li>
                        <li>Refund request must be made within 30 days of purchase</li>
                        <li>Proof of purchase (receipt or order confirmation) must be provided</li>
                    </ul>
                    
                    <h3>Non-Refundable Items</h3>
                    <p>The following items cannot be refunded:</p>
                    <ul>
                        <li>Perishable goods (food, flowers, etc.)</li>
                        <li>Personal care items</li>
                        <li>Digital products and downloads</li>
                        <li>Custom or personalized items</li>
                        <li>Sale or clearance items</li>
                    </ul>
                    
                    <h3>Refund Process</h3>
                    <ol>
                        <li>Contact our customer service team to initiate a refund request</li>
                        <li>Provide your order number and reason for refund</li>
                        <li>Ship the item back to us (you may be responsible for return shipping costs)</li>
                        <li>Once we receive and inspect the item, we\'ll process your refund</li>
                        <li>Refunds will be issued to the original payment method within 5-10 business days</li>
                    </ol>
                    
                    <h3>Damaged or Defective Items</h3>
                    <p>If you receive a damaged or defective item, please contact us immediately with photos. We will arrange for a replacement or full refund at no additional cost to you.</p>
                    
                    <h3>Partial Refunds</h3>
                    <p>In certain situations, only partial refunds may be granted (e.g., items with obvious signs of use or items missing parts).</p>',
                'is_active' => true,
                'sort_order' => 5,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'store_id' => $storeId,
                'key' => 'cancellation_policy',
                'title' => 'Cancellation Policy',
                'slug' => 'cancellation-policy',
                'content' => '<h2>Cancellation Policy</h2>
                    <p>We understand that plans change. This policy outlines how you can cancel your order with us.</p>
                    
                    <h3>Order Cancellation</h3>
                    <p>You may cancel your order under the following conditions:</p>
                    
                    <h4>Before Shipment</h4>
                    <p>Orders can be cancelled free of charge if they have not yet been shipped. To cancel:</p>
                    <ul>
                        <li>Log into your account and go to "My Orders"</li>
                        <li>Select the order you wish to cancel</li>
                        <li>Click the "Cancel Order" button</li>
                        <li>Alternatively, contact our customer service team</li>
                    </ul>
                    
                    <h4>After Shipment</h4>
                    <p>Once an order has been shipped, it cannot be cancelled. However, you may refuse delivery or return the item according to our Refund Policy.</p>
                    
                    <h3>Cancellation Timeframe</h3>
                    <p>To ensure successful cancellation, please submit your request as soon as possible. Orders are typically processed within 2-4 hours of placement.</p>
                    
                    <h3>Refund for Cancelled Orders</h3>
                    <p>If your order is successfully cancelled:</p>
                    <ul>
                        <li>You will receive a confirmation email</li>
                        <li>Refund will be processed within 3-5 business days</li>
                        <li>The amount will be credited to your original payment method</li>
                    </ul>
                    
                    <h3>Non-Cancellable Items</h3>
                    <p>Some items cannot be cancelled once ordered:</p>
                    <ul>
                        <li>Custom or personalized products</li>
                        <li>Digital downloads (once accessed)</li>
                        <li>Perishable goods</li>
                        <li>Items marked as "Final Sale"</li>
                    </ul>
                    
                    <h3>Subscription Cancellations</h3>
                    <p>For subscription services, you may cancel at any time from your account settings. Cancellation will take effect at the end of the current billing period.</p>
                    
                    <h3>Contact Us</h3>
                    <p>If you have any questions about cancelling your order, please contact our customer service team for assistance.</p>',
                'is_active' => true,
                'sort_order' => 6,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'store_id' => $storeId,
                'key' => 'policies',
                'title' => 'Our Policies',
                'slug' => 'policies',
                'content' => '<h2>Our Policies</h2>
                    <p>At our e-commerce platform, we are committed to transparency and fairness. Below is an overview of our key policies that govern your shopping experience with us.</p>
                    
                    <h3>Quick Links</h3>
                    <ul>
                        <li><a href="/privacy-policy">Privacy Policy</a> - How we protect and use your personal information</li>
                        <li><a href="/terms-and-conditions">Terms & Conditions</a> - Rules and guidelines for using our services</li>
                        <li><a href="/refund-policy">Refund Policy</a> - Information about returns and refunds</li>
                        <li><a href="/cancellation-policy">Cancellation Policy</a> - How to cancel your orders</li>
                    </ul>
                    
                    <h3>Our Commitment</h3>
                    <p>We are dedicated to providing you with:</p>
                    <ul>
                        <li>Clear and honest communication</li>
                        <li>Fair and transparent policies</li>
                        <li>Excellent customer service</li>
                        <li>Secure and reliable transactions</li>
                        <li>Quality products and services</li>
                    </ul>
                    
                    <h3>Updates to Policies</h3>
                    <p>We may update our policies from time to time to reflect changes in our practices or for legal reasons. Any changes will be posted on this page with an updated revision date.</p>
                    
                    <p>If you have any questions about our policies, please don\'t hesitate to <a href="/contact-us">contact us</a>.</p>',
                'is_active' => true,
                'sort_order' => 7,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ];
    }

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Disable foreign key checks
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        // Clear existing settings first
        DB::table('web_settings')->truncate();

        // Re-enable foreign key checks
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        // Insert default settings for every existing store
        $storeIds = DB::table('stores')->orderBy('id')->pluck('id');

        foreach ($storeIds as $storeId) {
            DB::table('web_settings')->insert(self::defaultSettings($storeId));
        }
    }
}
