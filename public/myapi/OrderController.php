<?php

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'config/Database.php';

class OrderController
{
    private $db;

    private $config;

    private $connection;

    public function __construct()
    {
        $this->config = include 'config/config.php';
        $this->db = Database::getInstance();
        $this->connection = $this->db->getConnection();
    }

    /**
     * GET /api/OrderStatus?id={id}&status={status}
     * Update order status
     */
    public function orderStatus()
    {
        $recordlist = [];

        try {
            $id = $_GET['id'] ?? '';
            $status = $_GET['status'] ?? '';

            if (empty($id) || empty($status)) {
                throw new Exception('id and status are required');
            }

            $sql = 'UPDATE online_orders SET status = :status WHERE id = :id AND store_id = 1';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':status' => $status, ':id' => $id]);

            $recordlist[] = [
                'success' => true,
                'message' => 'api successfully executed',
            ];

        } catch (Exception $e) {
            $recordlist[] = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-order?type={type}
     * Get orders from old orders table
     */
    public function getOrder()
    {
        try {
            $type = $_GET['type'] ?? '';
            $p_records_data = [];

            // Using mysqli for this query to match original
            $mysqli = new mysqli(
                $this->config['database']['host'],
                $this->config['database']['username'],
                $this->config['database']['password'],
                $this->config['database']['dbname']
            );

            $type = $mysqli->real_escape_string($type);
            $sql = "SELECT * FROM orders WHERE status = '$type'";
            $result = $mysqli->query($sql);

            while ($row = $result->fetch_assoc()) {
                $p_records_data[] = [
                    'id' => $row['ID'] ?? '',
                    'oid' => $row['oid'] ?? '',
                    'uid' => $row['uid'] ?? '',
                    'pname' => $row['pname'] ?? '',
                    'pid' => $row['pid'] ?? '',
                    'ptype' => $row['ptype'] ?? '',
                    'pprice' => $row['pprice'] ?? '',
                    'timesloat' => $row['timesloat'] ?? '',
                    'order_date' => $row['order_date'] ?? '',
                    'status' => $row['status'] ?? '',
                    'qty' => $row['qty'] ?? '',
                    'total' => $row['total'] ?? '',
                    'rate' => $row['rate'] ?? '',
                    'p_method' => $row['p_method'] ?? '',
                    'rid' => $row['rid'] ?? '',
                    'a_status' => $row['a_status'] ?? '',
                    'r_status' => $row['r_status'] ?? '',
                    'pickup' => $row['pickup'] ?? '',
                    'tax' => $row['tax'] ?? '',
                    'address_id' => $row['address_id'] ?? '',
                    'tid' => $row['tid'] ?? '',
                    'ddate' => $row['ddate'] ?? '',
                ];
            }

            $mysqli->close();

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-ordernew?type={type}
     * Get orders from new online_orders table with items
     */
    public function getOrdernew()
    {
        try {
            $type = $_GET['type'] ?? '';
            $p_records_data = [];

            $sql = "SELECT
                oo.id,
                oo.order_no AS oid,
                oo.user_id AS uid,
                oo.address_id,
                oo.time_slot_id,
                oo.total_amount AS total,
                oo.delivery_charge,
                oo.payment_method AS p_method,
                oo.payment_status,
                oo.razorpay_payment_id,
                oo.razorpay_order_id,
                oo.delivery_notes,
                oo.status,
                oo.is_exported_to_pos,
                oo.created_at AS order_date,
                
                oi.id AS item_id,
                oi.online_order_id,
                COALESCE(rpm.rd_row_id, oi.product_id) AS pid,
                oi.variant_id AS ed_variant_id,
                oi.quantity AS qty,
                oi.price AS pprice,
                
                p.pname AS pname,
                '' AS ptype,
                
                pv.sku AS rd_row_id,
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
            LEFT JOIN product p ON oi.product_id = p.id
            LEFT JOIN product_variants pv ON oi.variant_id = pv.id
            LEFT JOIN rd_product_map rpm ON (
                (oi.variant_id IS NOT NULL AND rpm.ed_variant_id = oi.variant_id)
                OR
                (oi.variant_id IS NULL AND rpm.ed_product_id = oi.product_id AND rpm.ed_variant_id IS NULL)
            )
            WHERE oo.store_id = 1 AND oo.status = :type
            ORDER BY oo.id, oi.id";

            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':type' => $type]);

            $ordersDict = [];

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $orderId = $row['id'];

                if (! isset($ordersDict[$orderId])) {
                    $timeSlotId = $row['time_slot_id'] ?? '';

                    $ordersDict[$orderId] = [
                        'id' => $row['id'],
                        'oid' => $row['oid'],
                        'uid' => $row['uid'],
                        'pname' => '',
                        'pid' => '',
                        'ptype' => '',
                        'pprice' => '',
                        'timesloat' => $timeSlotId,
                        'order_date' => $row['order_date'],
                        'status' => $row['status'],
                        'qty' => '',
                        'total' => $row['total'],
                        'rate' => '',
                        'p_method' => $row['p_method'],
                        'rid' => '',
                        'a_status' => '',
                        'r_status' => '',
                        'pickup' => '',
                        'tax' => '',
                        'address_id' => $row['address_id'],
                        'tid' => $timeSlotId,
                        'ddate' => '',
                        'delivery_charge' => $row['delivery_charge'],
                        'payment_status' => $row['payment_status'],
                        'razorpay_payment_id' => $row['razorpay_payment_id'],
                        'razorpay_order_id' => $row['razorpay_order_id'],
                        'delivery_notes' => $row['delivery_notes'],
                        'is_exported_to_pos' => $row['is_exported_to_pos'],
                        'items' => [],
                    ];
                }

                if (! empty($row['item_id'])) {
                    $order = &$ordersDict[$orderId];

                    if (count($order['items']) == 0) {
                        $order['pname'] = $row['pname'] ?? '';
                        $order['pid'] = intval($row['pid'] ?? 0);
                        $order['ptype'] = $row['ptype'] ?? '';
                        $order['pprice'] = $row['pprice'] ?? '';
                        $order['qty'] = $row['qty'] ?? '';

                        if (! empty($row['pprice']) && ! empty($row['qty']) && $row['qty'] > 0) {
                            $rate = floatval($row['pprice']) / intval($row['qty']);
                            $order['rate'] = number_format($rate, 2, '.', '');
                        }
                    }

                    $order['items'][] = [
                        'item_id' => $row['item_id'],
                        'online_order_id' => $row['online_order_id'],
                        'product_id' => intval($row['pid']),
                        'product_name' => $row['pname'] ?? '',
                        'product_type' => $row['ptype'] ?? '',
                        'quantity' => $row['qty'],
                        'price' => $row['pprice'],
                        'rd_row_id' => $row['rd_row_id'] ?? '',
                        'variant_color' => $row['variant_color'] ?? '',
                        'variant_size' => $row['variant_size'] ?? '',
                    ];
                }
            }

            $p_records_data = array_values($ordersDict);

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-order1?type={type}
     * Get orders with grouped products
     */
    public function getOrder1()
    {
        try {
            $type = $_GET['type'] ?? '';
            $p_records_data = [];

            $sql = "SELECT 
                oo.id,
                oo.order_no AS oid,
                oo.user_id AS uid,
                oo.address_id,
                '' AS timesloat,
                oo.total_amount AS total,
                oo.payment_method AS p_method,
                oo.status,
                oo.created_at AS order_date,
                oo.delivery_charge,
                GROUP_CONCAT(p.pname SEPARATOR ', ') AS pname,
                GROUP_CONCAT(COALESCE(rpm.rd_row_id, oi.product_id) SEPARATOR ', ') AS pid,
                GROUP_CONCAT(oi.price SEPARATOR ', ') AS pprice,
                GROUP_CONCAT(oi.quantity SEPARATOR ', ') AS qty,
                SUM(oi.price) AS total_items_price,
                COUNT(DISTINCT oi.id) AS item_count
                
            FROM online_orders oo
            LEFT JOIN online_order_items oi ON oo.id = oi.online_order_id
            LEFT JOIN product p ON oi.product_id = p.id
            LEFT JOIN product_variants pv ON oi.variant_id = pv.id
            LEFT JOIN rd_product_map rpm ON (
                (oi.variant_id IS NOT NULL AND rpm.ed_variant_id = oi.variant_id)
                OR
                (oi.variant_id IS NULL AND rpm.ed_product_id = oi.product_id AND rpm.ed_variant_id IS NULL)
            )
            WHERE oo.store_id = 1 AND oo.status = :type
            GROUP BY oo.id";

            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':type' => $type]);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $rate = '';
                if (! empty($row['total_items_price']) && ! empty($row['item_count']) && $row['item_count'] > 0) {
                    $rate = number_format(floatval($row['total_items_price']) / intval($row['item_count']), 2, '.', '');
                }

                $p_records_data[] = [
                    'id' => $row['id'],
                    'oid' => $row['oid'],
                    'uid' => $row['uid'],
                    'pname' => $row['pname'] ?? '',
                    'pid' => $row['pid'] ?? '',
                    'pprice' => $row['pprice'] ?? '',
                    'timesloat' => $row['timesloat'],
                    'order_date' => $row['order_date'],
                    'status' => $row['status'],
                    'qty' => $row['qty'] ?? '',
                    'delivery_charge' => $row['delivery_charge'],
                    'total' => $row['total'],
                    'rate' => $rate,
                    'p_method' => $row['p_method'],
                    'rid' => $this->getRiderId($row['id']),
                    'a_status' => '',
                    'r_status' => '',
                    'pickup' => '',
                    'tax' => '',
                    'address_id' => $row['address_id'],
                    'tid' => '',
                    'ddate' => $this->getDeliveryDate($row['id']),
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-user?uid={uid}
     * Get user details with address
     */
    public function getUser()
    {
        try {
            $uid = $_GET['uid'] ?? '';
            $p_records_data = [];

            $sql = 'SELECT a.*, b.full_address, b.city, b.pincode, b.landmark, b.is_default, b.address_type 
                    FROM users a 
                    LEFT JOIN addresses b ON a.id = b.user_id 
                    WHERE a.id = :uid';

            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':uid' => $uid]);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $p_records_data[] = [
                    'id' => $row['id'] ?? '',
                    'name' => $row['name'] ?? '',
                    'hno' => $row['address_type'] ?? '',
                    'pincode' => $row['pincode'] ?? '',
                    'email' => $row['email'] ?? '',
                    'mobile' => $row['phone'] ?? '',
                    'landmark' => $row['landmark'] ?? '',
                    'full_add' => $row['full_address'] ?? '',
                    'city' => $row['city'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-dcharge?uid={uid}
     * Get delivery charge for area
     */
    public function getDcharge()
    {
        try {
            $uid = $_GET['uid'] ?? '';
            $p_records_data = [];

            $sql = 'SELECT * FROM area_db WHERE name = :name';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':name' => $uid]);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $p_records_data[] = [
                    'dcharge' => $row['dcharge'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/ins-subcategory
     * Insert/Update/Delete subcategory
     */
    public function insSubCategory()
    {
        $recordlist = [];

        try {
            $id = $_GET['id'] ?? '';
            $cat_id = $_GET['cat_id'] ?? '';
            $name = $_GET['name'] ?? '';
            $img = $_GET['img'] ?? '';
            $mode = $_GET['mode'] ?? '';

            if ($mode == 'i') {
                // ON DUPLICATE KEY UPDATE so re-syncing the same subcategory never errors
                $sql = 'INSERT INTO subcategory(id, store_id, cat_id, name, img) VALUES (:id, 1, :cat_id, :name, :img)
                        ON DUPLICATE KEY UPDATE cat_id=VALUES(cat_id), name=VALUES(name), img=VALUES(img)';
                $stmt = $this->connection->prepare($sql);
                $stmt->execute([':id' => $id, ':cat_id' => $cat_id, ':name' => $name, ':img' => $img]);
            } elseif ($mode == 'u') {
                $sql = 'UPDATE subcategory SET cat_id = :cat_id, name = :name, img = :img WHERE id = :id AND store_id = 1';
                $stmt = $this->connection->prepare($sql);
                $stmt->execute([':cat_id' => $cat_id, ':name' => $name, ':img' => $img, ':id' => $id]);
            } elseif ($mode == 'd') {
                $sql = 'DELETE FROM subcategory WHERE id = :id AND store_id = 1';
                $stmt = $this->connection->prepare($sql);
                $stmt->execute([':id' => $id]);
            }

            $recordlist[] = [
                'success' => true,
                'message' => 'api successfully executed',
            ];

        } catch (Exception $e) {
            $recordlist[] = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-order-hdr?status={status}
     * Get orders header information
     */
    public function getOrderByStatus()
    {
        try {
            $status = $_GET['status'] ?? '';
            $records = [];

            $sql = 'SELECT 
                        id,
                        order_no,
                        user_id,
                        address_id,
                        time_slot_id,
                        total_amount,
                        delivery_charge,
                        payment_method,
                        payment_status,
                        razorpay_payment_id,
                        razorpay_order_id,
                        delivery_notes,
                        status,
                        is_exported_to_pos,
                        created_at
                    FROM online_orders';

            if (! empty($status)) {
                $sql .= ' WHERE store_id = 1 AND status = :status';
                $stmt = $this->connection->prepare($sql);
                $stmt->execute([':status' => $status]);
            } else {
                $sql .= ' WHERE store_id = 1';
                $stmt = $this->connection->prepare($sql);
                $stmt->execute();
            }

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $records[] = [
                    'id' => $row['id'] ?? '',
                    'order_no' => $row['order_no'] ?? '',
                    'user_id' => $row['user_id'] ?? '',
                    'address_id' => $row['address_id'] ?? '',
                    'time_slot_id' => $row['time_slot_id'] ?? '',
                    'total_amount' => $row['total_amount'] ?? '',
                    'delivery_charge' => $row['delivery_charge'] ?? '',
                    'payment_method' => $row['payment_method'] ?? '',
                    'payment_status' => $row['payment_status'] ?? '',
                    'razorpay_payment_id' => $row['razorpay_payment_id'] ?? '',
                    'razorpay_order_id' => $row['razorpay_order_id'] ?? '',
                    'delivery_notes' => $row['delivery_notes'] ?? '',
                    'status' => $row['status'] ?? '',
                    'is_exported_to_pos' => $row['is_exported_to_pos'] ?? '',
                    'created_at' => $row['created_at'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $records,
                'total_records' => count($records),
                'status_filter' => $status ?: 'All',
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * Helper method to get rider ID
     */
    private function getRiderId($orderId)
    {
        // Implement logic to get rider ID from assignments table
        // This is a placeholder - implement based on your schema
        try {
            $sql = 'SELECT rider_id FROM order_assignments WHERE order_id = :order_id LIMIT 1';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':order_id' => $orderId]);
            $result = $stmt->fetch(PDO::FETCH_ASSOC);

            return $result ? $result['rider_id'] : '';
        } catch (Exception $e) {
            return '';
        }
    }

    /**
     * Helper method to get delivery date
     */
    private function getDeliveryDate($orderId)
    {
        // Implement logic to get delivery date from deliveries table
        // This is a placeholder - implement based on your schema
        try {
            $sql = 'SELECT delivery_date FROM deliveries WHERE order_id = :order_id LIMIT 1';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':order_id' => $orderId]);
            $result = $stmt->fetch(PDO::FETCH_ASSOC);

            return $result ? $result['delivery_date'] : '';
        } catch (Exception $e) {
            return '';
        }
    }
}

// Router
$controller = new OrderController;
$request_uri = $_SERVER['REQUEST_URI'];
$request_method = $_SERVER['REQUEST_METHOD'];

// Parse the endpoint from URL
$path = parse_url($request_uri, PHP_URL_PATH);
$path_parts = explode('/', trim($path, '/'));
$endpoint = end($path_parts);

// Remove query string from endpoint if present
$endpoint = strtok($endpoint, '?');

// Route to appropriate method based on the endpoint
switch ($endpoint) {
    case 'OrderStatus':
    case 'orderstatus':
        $controller->orderStatus();
        break;

    case 'get-order':
        $controller->getOrder();
        break;

    case 'get-ordernew':
        $controller->getOrdernew();
        break;

    case 'get-order1':
        $controller->getOrder1();
        break;

    case 'get-user':
        $controller->getUser();
        break;

    case 'get-dcharge':
        $controller->getDcharge();
        break;

    case 'ins-subcategory':
        $controller->insSubCategory();
        break;

    case 'get-order-hdr':
        $controller->getOrderByStatus();
        break;

    default:
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'message' => 'Endpoint not found',
            'available_endpoints' => [
                '/OrderStatus?id={id}&status={status}',
                '/get-order?type={type}',
                '/get-ordernew?type={type}',
                '/get-order1?type={type}',
                '/get-user?uid={uid}',
                '/get-dcharge?uid={uid}',
                '/ins-subcategory?id={id}&cat_id={cat_id}&Name={Name}&img={img}&mode={mode}',
                '/get-order-hdr?status={status}',
            ],
        ]);
        break;
}
