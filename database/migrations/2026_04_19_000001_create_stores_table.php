<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stores', function (Blueprint $table) {
            $table->id();

            // Identity
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('logo')->nullable();
            $table->string('tagline')->nullable();

            // Contact
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->text('address')->nullable();
            $table->string('city')->nullable();
            $table->string('state')->nullable();
            $table->string('pincode')->nullable();

            // Business settings
            $table->string('currency', 10)->default('INR');
            $table->string('timezone')->default('Asia/Kolkata');
            $table->string('language', 10)->default('en');

            // Payment gateway (secret stored encrypted via Laravel Crypt)
            $table->string('razorpay_key_id')->nullable();
            $table->text('razorpay_key_secret')->nullable();

            // GST / tax
            $table->string('gstin')->nullable();
            $table->string('state_code', 10)->nullable();
            $table->string('supply_type', 10)->nullable()->comment('B2C or B2B');

            // Social
            $table->string('instagram_url')->nullable();
            $table->string('facebook_url')->nullable();
            $table->string('youtube_url')->nullable();
            $table->string('whatsapp_number')->nullable();

            // Operational
            $table->decimal('min_order_amount', 10, 2)->nullable();
            $table->decimal('cod_limit', 10, 2)->nullable();
            $table->decimal('delivery_radius_km', 8, 2)->nullable();

            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // ── Seed the default store from existing settings ──────────────────
        $this->seedDefaultStore();
    }

    public function down(): void
    {
        Schema::dropIfExists('stores');
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    private function seedDefaultStore(): void
    {
        try {
            $get = fn (string $key, string $fallback = '') => (string) (
                DB::table('settings')->where('key', $key)->value('value') ?? $fallback
            );

            $name = $get('shop_name', 'My Store') ?: $get('store_name', 'My Store') ?: 'My Store';
            $slug = Str::slug($name) ?: 'default';

            // Ensure slug is unique (safe guard for re-runs)
            $slugBase = $slug;
            $iteration = 1;
            while (DB::table('stores')->where('slug', $slug)->exists()) {
                $slug = $slugBase.'-'.$iteration++;
            }

            DB::table('stores')->insert([
                'name' => $name,
                'slug' => $slug,
                'logo' => $get('shop_logo') ?: $get('logo') ?: null,
                'tagline' => $get('shop_tagline') ?: $get('tagline') ?: null,
                'phone' => $get('shop_phone') ?: $get('phone') ?: null,
                'email' => $get('shop_email') ?: $get('email') ?: null,
                'address' => $get('shop_address') ?: $get('address') ?: null,
                'city' => $get('shop_city') ?: $get('city') ?: null,
                'state' => $get('shop_state') ?: $get('state') ?: null,
                'pincode' => $get('shop_pincode') ?: $get('pincode') ?: null,
                'currency' => $get('currency', 'INR') ?: 'INR',
                'timezone' => $get('timezone', 'Asia/Kolkata') ?: 'Asia/Kolkata',
                'language' => $get('language', 'en') ?: 'en',
                'razorpay_key_id' => $get('razorpay_key_id') ?: null,
                // Secret encrypted at rest — will be null until migrated via StoreService
                'razorpay_key_secret' => null,
                'gstin' => $get('gstin') ?: null,
                'state_code' => $get('state_code') ?: null,
                'supply_type' => $get('supply_type') ?: null,
                'instagram_url' => $get('instagram') ?: $get('instagram_url') ?: null,
                'facebook_url' => $get('facebook') ?: $get('facebook_url') ?: null,
                'youtube_url' => $get('youtube') ?: $get('youtube_url') ?: null,
                'whatsapp_number' => $get('whatsapp_number') ?: $get('whatsapp') ?: null,
                'min_order_amount' => $get('min_order_amount') ?: null,
                'cod_limit' => $get('cod_limit') ?: null,
                'delivery_radius_km' => $get('delivery_radius_km') ?: null,
                'is_active' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (\Throwable $e) {
            // Non-fatal — store can be configured manually after migration
            \Illuminate\Support\Facades\Log::warning('stores seeder: could not read settings table', [
                'error' => $e->getMessage(),
            ]);
        }
    }
};
