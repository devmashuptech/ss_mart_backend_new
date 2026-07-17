<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Each store gets its own row per layout:
 *   - is_active   → which layout this store is currently using
 *   - settings    → per-store theme / display overrides
 *   - custom_css  → per-store custom CSS
 *
 * The global `layouts` rows remain as super-admin templates.
 * `layouts.is_active`, `layouts.settings`, `layouts.custom_css` are kept
 * for backwards-compat but are no longer the source of truth at runtime.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_layout_settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->unsignedBigInteger('layout_id');
            $table->text('custom_css')->nullable();
            $table->json('settings')->nullable();
            $table->boolean('is_active')->default(false);
            $table->timestamps();

            $table->unique(['store_id', 'layout_id']);
            $table->foreign('store_id')->references('id')->on('stores')->restrictOnDelete();
            $table->foreign('layout_id')->references('id')->on('layouts')->cascadeOnDelete();
        });

        // ── Seed store 1 from existing layout data ─────────────────────────
        $layouts = DB::table('layouts')->get();

        foreach ($layouts as $layout) {
            DB::table('store_layout_settings')->insert([
                'store_id'   => 1,
                'layout_id'  => $layout->id,
                'custom_css' => $layout->custom_css ?? null,
                'settings'   => $layout->settings ?? null,   // already JSON in DB
                'is_active'  => $layout->is_active ? 1 : 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('store_layout_settings');
    }
};
