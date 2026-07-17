<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('order_assignments', 'rider_rating')) {
                $table->unsignedTinyInteger('rider_rating')->nullable()->after('rider_tip_paid_at');
            }
            if (! Schema::hasColumn('order_assignments', 'rider_rating_comment')) {
                $table->text('rider_rating_comment')->nullable()->after('rider_rating');
            }
            if (! Schema::hasColumn('order_assignments', 'rider_rated_at')) {
                $table->timestamp('rider_rated_at')->nullable()->after('rider_rating_comment');
            }
        });

        Schema::table('delivery_profiles', function (Blueprint $table) {
            if (! Schema::hasColumn('delivery_profiles', 'average_rating')) {
                $table->decimal('average_rating', 3, 2)->nullable()->after('reject_blocked_until');
            }
            if (! Schema::hasColumn('delivery_profiles', 'ratings_count')) {
                $table->unsignedInteger('ratings_count')->default(0)->after('average_rating');
            }
        });
    }

    public function down(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('order_assignments', 'rider_rated_at')) {
                $table->dropColumn('rider_rated_at');
            }
            if (Schema::hasColumn('order_assignments', 'rider_rating_comment')) {
                $table->dropColumn('rider_rating_comment');
            }
            if (Schema::hasColumn('order_assignments', 'rider_rating')) {
                $table->dropColumn('rider_rating');
            }
        });

        Schema::table('delivery_profiles', function (Blueprint $table) {
            if (Schema::hasColumn('delivery_profiles', 'ratings_count')) {
                $table->dropColumn('ratings_count');
            }
            if (Schema::hasColumn('delivery_profiles', 'average_rating')) {
                $table->dropColumn('average_rating');
            }
        });
    }
};
