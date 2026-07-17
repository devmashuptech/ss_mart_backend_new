<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class TimeSlotSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Disable foreign key checks
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        // Clear existing time slots
        DB::table('time_slots')->truncate();

        // Re-enable foreign key checks
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        // Create 24 hourly time slots (0:00 to 23:59)
        for ($hour = 0; $hour < 24; $hour++) {
            DB::table('time_slots')->updateOrInsert(
                ['store_id' => 1, 'id' => $hour + 1],
                [
                    'store_id' => 1,
                    'min_time' => sprintf('%02d:00', $hour),
                    'max_time' => sprintf('%02d:59', $hour),
                    'status' => 1,
                ]
            );
        }

        $this->command->info('Time slots seeded successfully!');
    }
}
