<?php

namespace Tests\Unit;

use App\Models\DeliveryProfile;
use App\Models\RiderAttendanceSession;
use App\Models\User;
use App\Services\RiderAttendanceService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class RiderAttendanceOvernightSplitTest extends TestCase
{
    private RiderAttendanceService $attendance;

    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropIfExists('rider_attendance_breaks');
        Schema::dropIfExists('rider_attendance_sessions');
        Schema::dropIfExists('rider_leave_requests');
        Schema::dropIfExists('delivery_profiles');
        Schema::dropIfExists('users');

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name')->nullable();
            $table->string('email')->nullable();
            $table->string('phone')->nullable();
            $table->timestamps();
        });

        Schema::create('delivery_profiles', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('store_id')->default(1);
            $table->boolean('is_online')->default(false);
            $table->timestamps();
        });

        Schema::create('rider_attendance_sessions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('rider_id');
            $table->unsignedBigInteger('store_id')->default(1);
            $table->date('attendance_date');
            $table->dateTime('check_in_at');
            $table->dateTime('check_out_at')->nullable();
            $table->string('status', 20)->default('working');
            $table->unsignedInteger('work_seconds')->default(0);
            $table->unsignedInteger('break_seconds')->default(0);
            $table->decimal('check_in_latitude', 10, 7)->nullable();
            $table->decimal('check_in_longitude', 10, 7)->nullable();
            $table->decimal('check_out_latitude', 10, 7)->nullable();
            $table->decimal('check_out_longitude', 10, 7)->nullable();
            $table->timestamps();
        });

        Schema::create('rider_attendance_breaks', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('session_id');
            $table->dateTime('started_at');
            $table->dateTime('ended_at')->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->timestamps();
        });

        Schema::create('rider_leave_requests', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('rider_id');
            $table->unsignedBigInteger('store_id')->default(1);
            $table->string('leave_type', 20)->default('full_day');
            $table->date('start_date');
            $table->date('end_date');
            $table->string('status', 20)->default('pending');
            $table->timestamps();
        });

        $this->attendance = app(RiderAttendanceService::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        Schema::dropIfExists('rider_attendance_breaks');
        Schema::dropIfExists('rider_attendance_sessions');
        Schema::dropIfExists('rider_leave_requests');
        Schema::dropIfExists('delivery_profiles');
        Schema::dropIfExists('users');

        parent::tearDown();
    }

    public function test_still_online_overnight_starts_today_from_midnight(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-18 10:00:00'));

        $rider = User::query()->create([
            'name' => 'Overnight Rider',
            'email' => 'overnight@example.com',
        ]);

        DeliveryProfile::query()->create([
            'user_id' => $rider->id,
            'store_id' => 1,
            'is_online' => true,
        ]);

        RiderAttendanceSession::query()->create([
            'rider_id' => $rider->id,
            'store_id' => 1,
            'attendance_date' => '2026-07-17',
            'check_in_at' => '2026-07-17 20:00:00',
            'status' => RiderAttendanceSession::STATUS_WORKING,
        ]);

        $closed = $this->attendance->ensureOpenSessionsSplitThrough();

        $this->assertSame(1, $closed);

        $yesterday = RiderAttendanceSession::query()
            ->where('rider_id', $rider->id)
            ->whereDate('attendance_date', '2026-07-17')
            ->first();

        $this->assertNotNull($yesterday);
        $this->assertSame(RiderAttendanceSession::STATUS_CLOSED, $yesterday->status);
        $this->assertSame('2026-07-17 23:59:59', $yesterday->check_out_at?->format('Y-m-d H:i:s'));

        $today = RiderAttendanceSession::query()
            ->where('rider_id', $rider->id)
            ->whereDate('attendance_date', '2026-07-18')
            ->whereNull('check_out_at')
            ->first();

        $this->assertNotNull($today);
        $this->assertSame(RiderAttendanceSession::STATUS_WORKING, $today->status);
        $this->assertSame('2026-07-18 00:00:00', $today->check_in_at?->format('Y-m-d H:i:s'));
    }

    public function test_offline_profile_does_not_continue_after_midnight(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-18 10:00:00'));

        $rider = User::query()->create([
            'name' => 'Offline Rider',
            'email' => 'offline@example.com',
        ]);

        DeliveryProfile::query()->create([
            'user_id' => $rider->id,
            'store_id' => 1,
            'is_online' => false,
        ]);

        RiderAttendanceSession::query()->create([
            'rider_id' => $rider->id,
            'store_id' => 1,
            'attendance_date' => '2026-07-17',
            'check_in_at' => '2026-07-17 20:00:00',
            'status' => RiderAttendanceSession::STATUS_WORKING,
        ]);

        $this->attendance->ensureOpenSessionsSplitThrough();

        $todayCount = RiderAttendanceSession::query()
            ->where('rider_id', $rider->id)
            ->whereDate('attendance_date', '2026-07-18')
            ->count();

        $this->assertSame(0, $todayCount);
    }
}
