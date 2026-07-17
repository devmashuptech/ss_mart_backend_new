<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin','customer','deliver_boy','staff') NOT NULL DEFAULT 'customer'");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Remove staff (existing staff rows must be updated first in a real rollback)
        DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('admin','customer','deliver_boy') NOT NULL DEFAULT 'customer'");
    }
};
