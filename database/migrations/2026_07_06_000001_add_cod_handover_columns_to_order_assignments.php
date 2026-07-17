<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('order_assignments', 'cod_handover_status')) {
                $table->string('cod_handover_status', 32)->nullable()->after('cod_collected_amount');
            }
            if (! Schema::hasColumn('order_assignments', 'cod_rider_submitted_at')) {
                $table->timestamp('cod_rider_submitted_at')->nullable()->after('cod_handover_status');
            }
            if (! Schema::hasColumn('order_assignments', 'cod_received_at')) {
                $table->timestamp('cod_received_at')->nullable()->after('cod_rider_submitted_at');
            }
            if (! Schema::hasColumn('order_assignments', 'cod_received_amount')) {
                $table->decimal('cod_received_amount', 10, 2)->nullable()->after('cod_received_at');
            }
            if (! Schema::hasColumn('order_assignments', 'cod_received_by')) {
                $table->unsignedBigInteger('cod_received_by')->nullable()->after('cod_received_amount');
            }
        });

        DB::table('order_assignments')
            ->where('status', 'delivered')
            ->whereNull('cod_handover_status')
            ->where(function ($query) {
                $query->where('cod_collected_amount', '>', 0)
                    ->orWhereIn('order_id', function ($sub) {
                        $sub->select('id')
                            ->from('online_orders')
                            ->where('payment_method', 'COD');
                    });
            })
            ->update(['cod_handover_status' => 'pending']);

        $summaries = DB::table('rider_cod_daily_summaries')
            ->whereIn('status', ['rider_submitted', 'received', 'partial'])
            ->get(['store_id', 'rider_id', 'summary_date', 'status']);

        foreach ($summaries as $summary) {
            $query = DB::table('order_assignments')
                ->where('store_id', $summary->store_id)
                ->where('rider_id', $summary->rider_id)
                ->where('status', 'delivered')
                ->whereRaw('DATE(COALESCE(delivered_at, updated_at)) = ?', [$summary->summary_date])
                ->where(function ($builder) {
                    $builder->where('cod_collected_amount', '>', 0)
                        ->orWhereIn('order_id', function ($sub) {
                            $sub->select('id')
                                ->from('online_orders')
                                ->where('payment_method', 'COD');
                        });
                });

            if (in_array($summary->status, ['received', 'partial'], true)) {
                $query->update([
                    'cod_handover_status' => 'received',
                    'cod_rider_submitted_at' => now(),
                    'cod_received_at' => now(),
                ]);
            } else {
                $query->update([
                    'cod_handover_status' => 'rider_submitted',
                    'cod_rider_submitted_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            foreach ([
                'cod_received_by',
                'cod_received_amount',
                'cod_received_at',
                'cod_rider_submitted_at',
                'cod_handover_status',
            ] as $column) {
                if (Schema::hasColumn('order_assignments', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
