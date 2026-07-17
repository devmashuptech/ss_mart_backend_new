<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class BillTemplateSeeder extends Seeder
{
    /**
     * Return default bill templates for a given store.
     * Used both by the seeder and when provisioning a new store.
     */
    public static function defaultTemplates(int $storeId): array
    {
        return [
            // ── 80mm Thermal Receipt ─────────────────────────────────────────
            [
                'store_id'   => $storeId,
                'name'       => 'Default 80mm Receipt',
                'default_for' => '80mm',
                'page'       => json_encode(['width' => 227, 'height' => 760]),
                'elements'   => json_encode([
                    [
                        'id' => 'e1', 'type' => 'text', 'content' => '<b>{{store_name}}</b>',
                        'x' => 0, 'y' => 10, 'width' => 227, 'height' => 24,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 16, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'center'],
                    ],
                    [
                        'id' => 'e2', 'type' => 'text', 'content' => '{{store_address}}',
                        'x' => 0, 'y' => 38, 'width' => 227, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#333333', 'textAlign' => 'center'],
                    ],
                    [
                        'id' => 'e3', 'type' => 'text', 'content' => 'Ph: {{store_phone}}',
                        'x' => 0, 'y' => 58, 'width' => 227, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#333333', 'textAlign' => 'center'],
                    ],
                    [
                        'id' => 'e4', 'type' => 'divider',
                        'x' => 5, 'y' => 80, 'width' => 217, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'dashed', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'e5', 'type' => 'text', 'content' => 'Order #: {{order_no}}',
                        'x' => 5, 'y' => 90, 'width' => 217, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 600, 'color' => '#000000', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'e6', 'type' => 'text', 'content' => 'Date: {{order_time}}',
                        'x' => 5, 'y' => 110, 'width' => 217, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#000000', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'e7', 'type' => 'text', 'content' => 'Customer: {{customer_name}}',
                        'x' => 5, 'y' => 130, 'width' => 217, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#000000', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'e8', 'type' => 'divider',
                        'x' => 5, 'y' => 152, 'width' => 217, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'e9', 'type' => 'dynamic-table',
                        'x' => 5, 'y' => 158, 'width' => 217, 'height' => 200,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'color' => '#000000'],
                        'dynamicTableConfig' => [
                            'variant' => 'standard',
                            'showHeader' => true,
                            'showSerialNumbers' => false,
                            'showTotalsRow' => false,
                            'columns' => [
                                ['id' => 'c1', 'header' => 'Item',   'field' => 'item_name',     'width' => 90,  'align' => 'left'],
                                ['id' => 'c2', 'header' => 'Qty',    'field' => 'item_quantity',  'width' => 30,  'align' => 'center'],
                                ['id' => 'c3', 'header' => 'Rate',   'field' => 'item_price',     'width' => 50,  'align' => 'right'],
                                ['id' => 'c4', 'header' => 'Amt',    'field' => 'item_total',     'width' => 47,  'align' => 'right'],
                            ],
                        ],
                    ],
                    [
                        'id' => 'e10', 'type' => 'divider',
                        'x' => 5, 'y' => 362, 'width' => 217, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'e11', 'type' => 'text', 'content' => '<b>Total: {{order_total}}</b>',
                        'x' => 5, 'y' => 368, 'width' => 217, 'height' => 22,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 14, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'e12', 'type' => 'text', 'content' => 'Payment: {{payment_method}}',
                        'x' => 5, 'y' => 394, 'width' => 217, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'e13', 'type' => 'divider',
                        'x' => 5, 'y' => 418, 'width' => 217, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'dashed', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'e14', 'type' => 'text', 'content' => 'Thank you for shopping with us!',
                        'x' => 0, 'y' => 428, 'width' => 227, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#555555', 'textAlign' => 'center'],
                    ],
                ]),
                'created_at' => now(),
                'updated_at' => now(),
            ],

            // ── 58mm Thermal Receipt ─────────────────────────────────────────
            [
                'store_id'   => $storeId,
                'name'       => 'Default 58mm Receipt',
                'default_for' => '58mm',
                'page'       => json_encode(['width' => 163, 'height' => 760]),
                'elements'   => json_encode([
                    [
                        'id' => 'f1', 'type' => 'text', 'content' => '<b>{{store_name}}</b>',
                        'x' => 0, 'y' => 8, 'width' => 163, 'height' => 22,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 13, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'center'],
                    ],
                    [
                        'id' => 'f2', 'type' => 'text', 'content' => 'Ph: {{store_phone}}',
                        'x' => 0, 'y' => 32, 'width' => 163, 'height' => 16,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 10, 'fontWeight' => 400, 'color' => '#333333', 'textAlign' => 'center'],
                    ],
                    [
                        'id' => 'f3', 'type' => 'divider',
                        'x' => 3, 'y' => 52, 'width' => 157, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'dashed', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'f4', 'type' => 'text', 'content' => '#{{order_no}} | {{order_time}}',
                        'x' => 3, 'y' => 58, 'width' => 157, 'height' => 16,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 10, 'fontWeight' => 400, 'color' => '#000000', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'f5', 'type' => 'divider',
                        'x' => 3, 'y' => 78, 'width' => 157, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'f6', 'type' => 'dynamic-table',
                        'x' => 3, 'y' => 84, 'width' => 157, 'height' => 200,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 10, 'color' => '#000000'],
                        'dynamicTableConfig' => [
                            'variant' => 'standard',
                            'showHeader' => true,
                            'showSerialNumbers' => false,
                            'showTotalsRow' => false,
                            'columns' => [
                                ['id' => 'c1', 'header' => 'Item',  'field' => 'item_name',     'width' => 70,  'align' => 'left'],
                                ['id' => 'c2', 'header' => 'Qty',   'field' => 'item_quantity',  'width' => 25,  'align' => 'center'],
                                ['id' => 'c3', 'header' => 'Amt',   'field' => 'item_total',     'width' => 62,  'align' => 'right'],
                            ],
                        ],
                    ],
                    [
                        'id' => 'f7', 'type' => 'divider',
                        'x' => 3, 'y' => 288, 'width' => 157, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'f8', 'type' => 'text', 'content' => '<b>Total: {{order_total}}</b>',
                        'x' => 3, 'y' => 294, 'width' => 157, 'height' => 20,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 13, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'f9', 'type' => 'text', 'content' => 'Thank you!',
                        'x' => 0, 'y' => 320, 'width' => 163, 'height' => 16,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 10, 'fontWeight' => 400, 'color' => '#555555', 'textAlign' => 'center'],
                    ],
                ]),
                'created_at' => now(),
                'updated_at' => now(),
            ],

            // ── A4 Invoice ───────────────────────────────────────────────────
            [
                'store_id'   => $storeId,
                'name'       => 'Default A4 Invoice',
                'default_for' => 'A4',
                'page'       => json_encode(['width' => 595, 'height' => 842]),
                'elements'   => json_encode([
                    [
                        'id' => 'a1', 'type' => 'text', 'content' => '<b>{{store_name}}</b>',
                        'x' => 30, 'y' => 30, 'width' => 250, 'height' => 30,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 22, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a2', 'type' => 'text', 'content' => '{{store_address}}',
                        'x' => 30, 'y' => 66, 'width' => 260, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#444444', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a3', 'type' => 'text', 'content' => 'Phone: {{store_phone}} | Email: {{store_email}}',
                        'x' => 30, 'y' => 86, 'width' => 300, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#444444', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a4', 'type' => 'text', 'content' => '<b>INVOICE</b>',
                        'x' => 380, 'y' => 30, 'width' => 185, 'height' => 36,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 28, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'a5', 'type' => 'text', 'content' => 'Invoice #: {{order_no}}',
                        'x' => 380, 'y' => 72, 'width' => 185, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 600, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'a6', 'type' => 'text', 'content' => 'Date: {{order_time}}',
                        'x' => 380, 'y' => 92, 'width' => 185, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#444444', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'a7', 'type' => 'divider',
                        'x' => 30, 'y' => 115, 'width' => 535, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 2, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'a8', 'type' => 'text', 'content' => '<b>Bill To</b>',
                        'x' => 30, 'y' => 128, 'width' => 200, 'height' => 20,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 12, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a9', 'type' => 'text', 'content' => '{{customer_name}}',
                        'x' => 30, 'y' => 150, 'width' => 260, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 600, 'color' => '#000000', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a10', 'type' => 'text', 'content' => '{{customer_address}}',
                        'x' => 30, 'y' => 170, 'width' => 260, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#444444', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a11', 'type' => 'text', 'content' => 'Ph: {{customer_phone}}',
                        'x' => 30, 'y' => 190, 'width' => 260, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#444444', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a12', 'type' => 'dynamic-table',
                        'x' => 30, 'y' => 230, 'width' => 535, 'height' => 300,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 12, 'color' => '#000000'],
                        'dynamicTableConfig' => [
                            'variant' => 'standard',
                            'showHeader' => true,
                            'showSerialNumbers' => true,
                            'showTotalsRow' => false,
                            'columns' => [
                                ['id' => 'c1', 'header' => 'Product',  'field' => 'item_name',     'width' => 220, 'align' => 'left'],
                                ['id' => 'c2', 'header' => 'Qty',      'field' => 'item_quantity',  'width' => 60,  'align' => 'center'],
                                ['id' => 'c3', 'header' => 'Unit Price','field' => 'item_price',    'width' => 100, 'align' => 'right'],
                                ['id' => 'c4', 'header' => 'Amount',   'field' => 'item_total',     'width' => 115, 'align' => 'right'],
                            ],
                        ],
                    ],
                    [
                        'id' => 'a13', 'type' => 'divider',
                        'x' => 30, 'y' => 538, 'width' => 535, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'a14', 'type' => 'text', 'content' => 'Sub Total: {{order_subtotal}}',
                        'x' => 350, 'y' => 546, 'width' => 215, 'height' => 20,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 12, 'fontWeight' => 400, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'a15', 'type' => 'text', 'content' => 'Delivery: {{delivery_charge}}',
                        'x' => 350, 'y' => 568, 'width' => 215, 'height' => 20,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 12, 'fontWeight' => 400, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'a16', 'type' => 'divider',
                        'x' => 350, 'y' => 592, 'width' => 215, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 1, 'color' => '#000000'],
                    ],
                    [
                        'id' => 'a17', 'type' => 'text', 'content' => '<b>Grand Total: {{order_total}}</b>',
                        'x' => 350, 'y' => 598, 'width' => 215, 'height' => 24,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 14, 'fontWeight' => 700, 'color' => '#000000', 'textAlign' => 'right'],
                    ],
                    [
                        'id' => 'a18', 'type' => 'text', 'content' => 'Payment Method: {{payment_method}}',
                        'x' => 30, 'y' => 546, 'width' => 280, 'height' => 20,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 12, 'fontWeight' => 400, 'color' => '#444444', 'textAlign' => 'left'],
                    ],
                    [
                        'id' => 'a19', 'type' => 'divider',
                        'x' => 30, 'y' => 780, 'width' => 535, 'height' => 2,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['borderStyle' => 'solid', 'borderWidth' => 1, 'color' => '#cccccc'],
                    ],
                    [
                        'id' => 'a20', 'type' => 'text', 'content' => 'Thank you for your business! — {{store_name}}',
                        'x' => 30, 'y' => 788, 'width' => 535, 'height' => 18,
                        'rotation' => 0, 'locked' => false, 'visible' => true, 'zIndex' => 1,
                        'style' => ['fontSize' => 11, 'fontWeight' => 400, 'color' => '#777777', 'textAlign' => 'center'],
                    ],
                ]),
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
        // Seed default templates for every existing store
        $storeIds = DB::table('stores')->orderBy('id')->pluck('id');

        foreach ($storeIds as $storeId) {
            // Only insert if this store has no templates yet (avoid duplicates on re-seed)
            if (DB::table('bill_templates')->where('store_id', $storeId)->doesntExist()) {
                DB::table('bill_templates')->insert(self::defaultTemplates($storeId));
            }
        }
    }
}
