<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class WhatsappTemplateMappingSeeder extends Seeder
{
    /**
     * Seed default WhatsApp trigger → template mappings.
     * Uses upsert on trigger_key so re-running is safe (won't duplicate rows).
     */
    public function run(): void
    {
        $now = now();

        $mappings = [
            [
                'trigger_key' => 'order_placed',
                'template_name' => 'formal_order_confirmation_with_contact',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'eta'],
                    ['position' => 3, 'variable_key' => 'store_phone'],
                ]),
            ],
            [
                'trigger_key' => 'admin_order_notification',
                'template_name' => 'order_placed_notification_admin',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_total'],
                    ['position' => 3, 'variable_key' => 'payment_mode'],
                    ['position' => 4, 'variable_key' => 'delivery_address'],
                    ['position' => 5, 'variable_key' => 'delivery_date'],
                    ['position' => 6, 'variable_key' => 'customer_phone'],
                ]),
            ],
            [
                'trigger_key' => 'order_confirmed',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'out_for_delivery',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'delivered',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'order_cancelled',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'order_completed',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'return_scheduled',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'return_picked_up',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'order_assigned',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'picked_up',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'arriving_early',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'delivery_delayed',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
            [
                'trigger_key' => 'return_rejected',
                'template_name' => 'order_status_notification',
                'language' => 'en',
                'variable_mappings' => json_encode([
                    ['position' => 1, 'variable_key' => 'order_number'],
                    ['position' => 2, 'variable_key' => 'order_status'],
                ]),
            ],
        ];

        foreach ($mappings as $mapping) {
            DB::table('whatsapp_template_mappings')->updateOrInsert(
                ['user_id' => null, 'trigger_key' => $mapping['trigger_key']],
                array_merge($mapping, [
                    'user_id' => null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ])
            );
        }

        $this->command->info('WhatsApp template mappings seeded ('.count($mappings).' triggers).');
    }
}
