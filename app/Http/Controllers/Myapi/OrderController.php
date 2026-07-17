<?php

namespace App\Http\Controllers\Myapi;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    /**
     * GET /myapi/order-status?id={id}&status={status}
     *
     * Update an online_order's status field.
     */
    public function orderStatus(Request $request): JsonResponse
    {
        try {
            $id     = $request->query('id', '');
            $status = $request->query('status', '');

            if (empty($id) || empty($status)) {
                throw new \Exception('id and status are required');
            }

            DB::table('online_orders')->where('id', $id)->update(['status' => $status]);

            return response()->json([['success' => true, 'message' => 'api successfully executed']]);

        } catch (\Exception $e) {
            return response()->json([['success' => false, 'message' => $e->getMessage()]]);
        }
    }

    /**
     * GET /myapi/get-order?type={type}
     *
     * Returns orders from the legacy `orders` table filtered by status.
     */
    public function getOrder(Request $request): JsonResponse
    {
        try {
            $type = $request->query('type', '');

            $rows = DB::table('orders')
                ->where('status', $type)
                ->get();

            $records = $rows->map(fn ($row) => [
                'id'         => $row->ID ?? '',
                'oid'        => $row->oid ?? '',
                'uid'        => $row->uid ?? '',
                'pname'      => $row->pname ?? '',
                'pid'        => $row->pid ?? '',
                'ptype'      => $row->ptype ?? '',
                'pprice'     => $row->pprice ?? '',
                'timesloat'  => $row->timesloat ?? '',
                'order_date' => $row->order_date ?? '',
                'status'     => $row->status ?? '',
                'qty'        => $row->qty ?? '',
                'total'      => $row->total ?? '',
                'rate'       => $row->rate ?? '',
                'p_method'   => $row->p_method ?? '',
                'rid'        => $row->rid ?? '',
                'a_status'   => $row->a_status ?? '',
                'r_status'   => $row->r_status ?? '',
                'pickup'     => $row->pickup ?? '',
                'tax'        => $row->tax ?? '',
                'address_id' => $row->address_id ?? '',
                'tid'        => $row->tid ?? '',
                'ddate'      => $row->ddate ?? '',
            ])->values()->all();

            return response()->json(['success' => true, 'records' => $records]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    /**
     * GET /myapi/get-ordernew?type={type}
     *
     * Returns orders from the new `online_orders` table with full items array.
     * Each item includes rd_row_id, variant_color, variant_size resolved from
     * the normalised attribute tables so RD can map back to its flat rows.
     */
    public function getOrderNew(Request $request): JsonResponse
    {
        try {
            $type = $request->query('type', '');

            $sql = "SELECT
                oo.id,
                oo.order_no          AS oid,
                oo.user_id           AS uid,
                oo.address_id,
                oo.time_slot_id,
                oo.total_amount      AS total,
                oo.delivery_charge,
                oo.payment_method    AS p_method,
                oo.payment_status,
                oo.razorpay_payment_id,
                oo.razorpay_order_id,
                oo.delivery_notes,
                oo.status,
                oo.is_exported_to_pos,
                oo.created_at        AS order_date,

                oi.id                AS item_id,
                oi.online_order_id,
                COALESCE(rpm.rd_row_id, oi.product_id) AS pid,
                oi.variant_id        AS ed_variant_id,
                oi.quantity          AS qty,
                oi.price             AS pprice,

                p.pname              AS pname,
                ''                   AS ptype,

                pv.sku               AS rd_row_id,
                (SELECT pav2.value
                 FROM product_variant_attributes pva2
                 JOIN product_attribute_values   pav2 ON pva2.attribute_value_id = pav2.id
                 JOIN product_attributes         pa2  ON pav2.attribute_id = pa2.id
                 WHERE pva2.variant_id = oi.variant_id AND pa2.name = 'Color'
                 LIMIT 1) AS variant_color,
                (SELECT pav3.value
                 FROM product_variant_attributes pva3
                 JOIN product_attribute_values   pav3 ON pva3.attribute_value_id = pav3.id
                 JOIN product_attributes         pa3  ON pav3.attribute_id = pa3.id
                 WHERE pva3.variant_id = oi.variant_id AND pa3.name = 'Size'
                 LIMIT 1) AS variant_size

            FROM online_orders oo
            LEFT JOIN online_order_items oi ON oo.id = oi.online_order_id
            LEFT JOIN product p             ON oi.product_id = p.id
            LEFT JOIN product_variants pv   ON oi.variant_id = pv.id
            LEFT JOIN rd_product_map rpm    ON (
                (oi.variant_id IS NOT NULL AND rpm.ed_variant_id = oi.variant_id)
                OR
                (oi.variant_id IS NULL AND rpm.ed_product_id = oi.product_id AND rpm.ed_variant_id IS NULL)
            )
            WHERE oo.status = ?
            ORDER BY oo.id, oi.id";

            $rows = DB::select($sql, [$type]);

            $ordersDict = [];

            foreach ($rows as $row) {
                $orderId = $row->id;

                if (! isset($ordersDict[$orderId])) {
                    $ordersDict[$orderId] = [
                        'id'                   => $row->id,
                        'oid'                  => $row->oid,
                        'uid'                  => $row->uid,
                        'pname'                => '',
                        'pid'                  => '',
                        'ptype'                => '',
                        'pprice'               => '',
                        'timesloat'            => $row->time_slot_id ?? '',
                        'order_date'           => $row->order_date,
                        'status'               => $row->status,
                        'qty'                  => '',
                        'total'                => $row->total,
                        'rate'                 => '',
                        'p_method'             => $row->p_method,
                        'rid'                  => '',
                        'a_status'             => '',
                        'r_status'             => '',
                        'pickup'               => '',
                        'tax'                  => '',
                        'address_id'           => $row->address_id,
                        'tid'                  => $row->time_slot_id ?? '',
                        'ddate'                => '',
                        'delivery_charge'      => $row->delivery_charge,
                        'payment_status'       => $row->payment_status,
                        'razorpay_payment_id'  => $row->razorpay_payment_id,
                        'razorpay_order_id'    => $row->razorpay_order_id,
                        'delivery_notes'       => $row->delivery_notes,
                        'is_exported_to_pos'   => $row->is_exported_to_pos,
                        'items'                => [],
                    ];
                }

                if (! empty($row->item_id)) {
                    $order = &$ordersDict[$orderId];

                    // Set top-level product fields from first item only
                    if (count($order['items']) === 0) {
                        $order['pname']  = $row->pname ?? '';
                        $order['pid']    = $row->pid ?? '';
                        $order['ptype']  = $row->ptype ?? '';
                        $order['pprice'] = $row->pprice ?? '';
                        $order['qty']    = $row->qty ?? '';

                        if (! empty($row->pprice) && ! empty($row->qty) && intval($row->qty) > 0) {
                            $order['rate'] = number_format(
                                floatval($row->pprice) / intval($row->qty),
                                2, '.', ''
                            );
                        }
                    }

                    $order['items'][] = [
                        'item_id'        => $row->item_id,
                        'online_order_id' => $row->online_order_id,
                        'product_id'     => $row->pid,
                        'product_name'   => $row->pname ?? '',
                        'product_type'   => $row->ptype ?? '',
                        'quantity'       => $row->qty,
                        'price'          => $row->pprice,
                        'rd_row_id'      => $row->rd_row_id ?? '',
                        'variant_color'  => $row->variant_color ?? '',
                        'variant_size'   => $row->variant_size ?? '',
                    ];
                }
            }

            return response()->json([
                'success' => true,
                'records' => array_values($ordersDict),
            ]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    /**
     * GET /myapi/get-order1?type={type}
     *
     * Returns orders with products GROUP_CONCATed into comma-separated
     * strings — the compact format RD uses for its order list view.
     */
    public function getOrder1(Request $request): JsonResponse
    {
        try {
            $type = $request->query('type', '');

            $sql = "SELECT
                oo.id,
                oo.order_no          AS oid,
                oo.user_id           AS uid,
                oo.address_id,
                ''                   AS timesloat,
                oo.total_amount      AS total,
                oo.payment_method    AS p_method,
                oo.status,
                oo.created_at        AS order_date,
                oo.delivery_charge,
                GROUP_CONCAT(p.pname SEPARATOR ', ')                                    AS pname,
                GROUP_CONCAT(COALESCE(rpm.rd_row_id, oi.product_id) SEPARATOR ', ')     AS pid,
                GROUP_CONCAT(oi.price SEPARATOR ', ')                                   AS pprice,
                GROUP_CONCAT(oi.quantity SEPARATOR ', ')                                AS qty,
                SUM(oi.price)                                                           AS total_items_price,
                COUNT(DISTINCT oi.id)                                                   AS item_count
            FROM online_orders oo
            LEFT JOIN online_order_items oi ON oo.id = oi.online_order_id
            LEFT JOIN product p             ON oi.product_id = p.id
            LEFT JOIN product_variants pv   ON oi.variant_id = pv.id
            LEFT JOIN rd_product_map rpm    ON (
                (oi.variant_id IS NOT NULL AND rpm.ed_variant_id = oi.variant_id)
                OR
                (oi.variant_id IS NULL AND rpm.ed_product_id = oi.product_id AND rpm.ed_variant_id IS NULL)
            )
            WHERE oo.status = ?
            GROUP BY oo.id";

            $rows    = DB::select($sql, [$type]);
            $records = [];

            foreach ($rows as $row) {
                $rate = '';
                if (! empty($row->total_items_price) && ! empty($row->item_count) && intval($row->item_count) > 0) {
                    $rate = number_format(
                        floatval($row->total_items_price) / intval($row->item_count),
                        2, '.', ''
                    );
                }

                $records[] = [
                    'id'              => $row->id,
                    'oid'             => $row->oid,
                    'uid'             => $row->uid,
                    'pname'           => $row->pname ?? '',
                    'pid'             => $row->pid ?? '',
                    'pprice'          => $row->pprice ?? '',
                    'timesloat'       => $row->timesloat,
                    'order_date'      => $row->order_date,
                    'status'          => $row->status,
                    'qty'             => $row->qty ?? '',
                    'delivery_charge' => $row->delivery_charge,
                    'total'           => $row->total,
                    'rate'            => $rate,
                    'p_method'        => $row->p_method,
                    'rid'             => $this->getRiderId($row->id),
                    'a_status'        => '',
                    'r_status'        => '',
                    'pickup'          => '',
                    'tax'             => '',
                    'address_id'      => $row->address_id,
                    'tid'             => '',
                    'ddate'           => $this->getDeliveryDate($row->id),
                ];
            }

            return response()->json(['success' => true, 'records' => $records]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    /**
     * GET /myapi/get-user?uid={uid}
     *
     * Returns the user row joined to their address.
     */
    public function getUser(Request $request): JsonResponse
    {
        try {
            $uid = $request->query('uid', '');

            $rows = DB::select(
                'SELECT a.*, b.full_address, b.city, b.pincode, b.landmark, b.is_default, b.address_type
                 FROM users a
                 LEFT JOIN addresses b ON a.id = b.user_id
                 WHERE a.id = ?',
                [$uid]
            );

            $records = array_map(fn ($row) => [
                'id'       => $row->id ?? '',
                'name'     => $row->name ?? '',
                'hno'      => $row->address_type ?? '',
                'pincode'  => $row->pincode ?? '',
                'email'    => $row->email ?? '',
                'mobile'   => $row->phone ?? '',
                'landmark' => $row->landmark ?? '',
                'full_add' => $row->full_address ?? '',
                'city'     => $row->city ?? '',
            ], $rows);

            return response()->json(['success' => true, 'records' => $records]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    /**
     * GET /myapi/get-dcharge?uid={name}
     *
     * Returns the delivery charge for a named area.
     * (The original endpoint uses ?uid= to pass the area name.)
     */
    public function getDcharge(Request $request): JsonResponse
    {
        try {
            $name = $request->query('uid', '');

            $rows = DB::table('area_db')->where('name', $name)->get(['dcharge']);

            $records = $rows->map(fn ($row) => ['dcharge' => $row->dcharge ?? ''])->values()->all();

            return response()->json(['success' => true, 'records' => $records]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    /**
     * GET /myapi/ins-subcategory?id=&cat_id=&name=&img=&mode=
     *
     * Insert / Update / Delete a subcategory row.
     * mode=i uses ON DUPLICATE KEY UPDATE so re-syncing never errors.
     */
    public function insSubcategory(Request $request): JsonResponse
    {
        try {
            $id     = $request->query('id', '');
            $cat_id = $request->query('cat_id', '');
            $name   = $request->query('name', '');
            $img    = $request->query('img', '');
            $mode   = $request->query('mode', '');

            if (empty($mode)) {
                throw new \Exception('Mode parameter is required (i, u, or d)');
            }

            if ($mode === 'i') {
                DB::statement(
                    'INSERT INTO subcategory (id, cat_id, name, img)
                     VALUES (?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                        cat_id = VALUES(cat_id),
                        name   = VALUES(name),
                        img    = VALUES(img)',
                    [$id, $cat_id, $name, $img]
                );

            } elseif ($mode === 'u') {
                DB::table('subcategory')->where('id', $id)->update([
                    'cat_id' => $cat_id,
                    'name'   => $name,
                    'img'    => $img,
                ]);

            } elseif ($mode === 'd') {
                DB::table('subcategory')->where('id', $id)->delete();

            } else {
                throw new \Exception('Invalid mode. Use i, u, or d');
            }

            return response()->json([['success' => true, 'message' => 'api successfully executed']]);

        } catch (\Exception $e) {
            return response()->json([['success' => false, 'message' => $e->getMessage()]]);
        }
    }

    /**
     * GET /myapi/get-order-hdr?status={status}
     *
     * Returns order header rows (no items). Omit status to get all orders.
     */
    public function getOrderByStatus(Request $request): JsonResponse
    {
        try {
            $status = $request->query('status', '');

            $query = DB::table('online_orders')->select([
                'id', 'order_no', 'user_id', 'address_id', 'time_slot_id',
                'total_amount', 'delivery_charge', 'payment_method', 'payment_status',
                'razorpay_payment_id', 'razorpay_order_id', 'delivery_notes',
                'status', 'is_exported_to_pos', 'created_at',
            ]);

            if (! empty($status)) {
                $query->where('status', $status);
            }

            $records = $query->get()->map(fn ($row) => [
                'id'                  => $row->id ?? '',
                'order_no'            => $row->order_no ?? '',
                'user_id'             => $row->user_id ?? '',
                'address_id'          => $row->address_id ?? '',
                'time_slot_id'        => $row->time_slot_id ?? '',
                'total_amount'        => $row->total_amount ?? '',
                'delivery_charge'     => $row->delivery_charge ?? '',
                'payment_method'      => $row->payment_method ?? '',
                'payment_status'      => $row->payment_status ?? '',
                'razorpay_payment_id' => $row->razorpay_payment_id ?? '',
                'razorpay_order_id'   => $row->razorpay_order_id ?? '',
                'delivery_notes'      => $row->delivery_notes ?? '',
                'status'              => $row->status ?? '',
                'is_exported_to_pos'  => $row->is_exported_to_pos ?? '',
                'created_at'          => $row->created_at ?? '',
            ])->values()->all();

            return response()->json([
                'success'        => true,
                'records'        => $records,
                'total_records'  => count($records),
                'status_filter'  => $status ?: 'All',
            ]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    // ─────────────────────────────────────────────────────────────────
    // Private helpers
    // ─────────────────────────────────────────────────────────────────

    private function getRiderId(int|string $orderId): string
    {
        try {
            $row = DB::table('order_assignments')
                ->where('order_id', $orderId)
                ->value('rider_id');

            return $row !== null ? (string) $row : '';
        } catch (\Exception) {
            return '';
        }
    }

    private function getDeliveryDate(int|string $orderId): string
    {
        try {
            $row = DB::table('deliveries')
                ->where('order_id', $orderId)
                ->value('delivery_date');

            return $row !== null ? (string) $row : '';
        } catch (\Exception) {
            return '';
        }
    }
}
