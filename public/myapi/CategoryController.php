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

class CategoryController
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
     * GET /api/get-category?id={id}
     * Get category by ID
     */
    public function getCategory()
    {
        try {
            $id = $_GET['id'] ?? '';
            $p_records_data = [];

            $sql = 'SELECT * FROM category WHERE id = :id';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':id' => $id]);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $p_records_data[] = [
                    'id' => $row['ID'] ?? $row['id'] ?? '',
                    'catname' => $row['catname'] ?? '',
                    'catimg' => $row['catimg'] ?? '',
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
     * GET /api/ins-category?id={id}&catname={catname}&catimg={catimg}&mode={mode}
     * Insert/Update/Delete category
     */
    public function insCategory()
    {
        $recordlist = [];

        try {
            $id = $_GET['id'] ?? '';
            $catname = $_GET['catname'] ?? '';
            $catimg = $_GET['catimg'] ?? '';
            $mode = $_GET['mode'] ?? '';

            // Using mysqli for this query to match original error handling
            $mysqli = new mysqli(
                $this->config['database']['host'],
                $this->config['database']['username'],
                $this->config['database']['password'],
                $this->config['database']['dbname']
            );

            if ($mysqli->connect_error) {
                throw new Exception('Connection failed: '.$mysqli->connect_error);
            }

            if ($mode == 'i') {
                // ON DUPLICATE KEY UPDATE so re-syncing the same category never errors
                $sql = 'INSERT INTO category(id, store_id, catname, catimg) VALUES (?, 1, ?, ?)
                        ON DUPLICATE KEY UPDATE catname=VALUES(catname), catimg=VALUES(catimg)';
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param('sss', $id, $catname, $catimg);
            } elseif ($mode == 'u') {
                $sql = 'UPDATE category SET catname = ?, catimg = ? WHERE id = ? AND store_id = 1';
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param('sss', $catname, $catimg, $id);
            } elseif ($mode == 'd') {
                $sql = 'DELETE FROM category WHERE id = ? AND store_id = 1';
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param('s', $id);
            } else {
                throw new Exception('Invalid mode. Use i, u, or d');
            }

            if ($stmt->execute()) {
                $recordlist[] = [
                    'success' => true,
                    'message' => 'api successfully executed',
                ];
            } else {
                throw new Exception('Execute failed: '.$stmt->error);
            }

            $stmt->close();
            $mysqli->close();

        } catch (Exception $e) {
            $recordlist[] = [
                'success' => false,
                'message' => $e->getMessage().'==== '.($this->config['database']['connectionstring'] ?? ''),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/check-category?id={id}
     * Check if category ID exists
     */
    public function isCategoryIDExists()
    {
        $recordlist = [];

        try {
            $id = $_GET['id'] ?? '';

            if (empty($id)) {
                throw new Exception('ID is required');
            }

            $sql = 'SELECT * FROM category WHERE id = :id AND store_id = 1';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':id' => $id]);

            if ($stmt->rowCount() > 0) {
                $recordlist[] = [
                    'success' => true,
                    'message' => 'ID = '.$id.' Already exist',
                ];
            } else {
                $recordlist[] = [
                    'success' => false,
                    'message' => 'no record found',
                ];
            }

        } catch (Exception $e) {
            $recordlist[] = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-category-id?Cname={Cname}&Sname={Sname}
     * Get category ID and subcategory ID by names
     */
    public function getCategoryID()
    {
        try {
            $cname = $_GET['CNAME'] ?? '';
            $sname = $_GET['SNAME'] ?? '';

            // echo "<script>alert('$cname');</script>";

            if (empty($cname) || empty($sname)) {
                throw new Exception('Cname and Sname are required');
            }

            // Get category ID
            $sql = 'SELECT id FROM category WHERE catname = :catname AND store_id = 1';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':catname' => $cname]);

            $cid = $stmt->fetchColumn();

            if (! $cid) {
                throw new Exception('CATEGORY AND SUBCATEGORY NOT FOUND');
            }

            // Get subcategory ID
            $sid = $this->getSubCategoryID($sname, $cid);

            if ($sid != -1 && $sid !== false) {
                $recordlist = [
                    'success' => true,
                    'CID' => $cid,
                    'SID' => $sid,
                ];
            } else {
                throw new Exception('SUBCATEGORY NOT FOUND');
            }

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-category-list
     * Get all categories with optional search
     * Parameters (optional):
     * - search: Search by category name
     */
    public function getCategoryList()
    {
        try {
            $records = [];
            $search = $_GET['search'] ?? '';

            // Base query
            $sql = 'SELECT id, catname, catimg FROM category WHERE store_id = 1';
            $params = [];

            // Add search filter if provided
            if (! empty($search)) {
                $sql .= ' AND catname LIKE :search';
                $params[':search'] = '%'.$search.'%';
            }

            $sql .= ' ORDER BY catname';

            $stmt = $this->connection->prepare($sql);
            $stmt->execute($params);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $records[] = [
                    'id' => $row['id'] ?? '',
                    'catname' => $row['catname'] ?? '',
                    'catimg' => $row['catimg'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $records,
                'total' => count($records),
            ];

            if (! empty($search)) {
                $recordlist['search_term'] = $search;
            }

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * GET /api/get-subcategory-list
     * Get all subcategories with optional filtering
     * Parameters (optional):
     * - cat_id: Filter by category ID
     * - search: Search by subcategory name
     */
    public function getSubcategoryList()
    {
        try {
            $records = [];

            // Get filter parameters
            $cat_id = $_GET['cat_id'] ?? '';
            $search = $_GET['search'] ?? '';

            // Base query with category name join
            $sql = 'SELECT 
                        s.id, 
                        s.cat_id, 
                        s.name, 
                        s.img,
                        c.catname as category_name
                    FROM subcategory s
                    LEFT JOIN category c ON s.cat_id = c.id
                    WHERE s.store_id = 1';

            $params = [];

            // Filter by category ID (store_id already applied above)
            if (! empty($cat_id)) {
                $sql .= ' AND s.cat_id = :cat_id';
                $params[':cat_id'] = $cat_id;
            }

            // Search by subcategory name
            if (! empty($search)) {
                $sql .= ' AND s.name LIKE :search';
                $params[':search'] = '%'.$search.'%';
            }

            $sql .= ' ORDER BY c.catname, s.name';

            $stmt = $this->connection->prepare($sql);
            $stmt->execute($params);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $records[] = [
                    'id' => $row['id'] ?? '',
                    'cat_id' => $row['cat_id'] ?? '',
                    'name' => $row['name'] ?? '',
                    'img' => $row['img'] ?? '',
                    'category_name' => $row['category_name'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $records,
                'total' => count($records),
            ];

            // Add filter info to response
            if (! empty($cat_id)) {
                $recordlist['filtered_by_category'] = $cat_id;
            }
            if (! empty($search)) {
                $recordlist['search_term'] = $search;
            }

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * Helper method to get subcategory ID
     */
    private function getSubCategoryID($name, $cid)
    {
        try {
            // Using mysqli for this query to match original
            $mysqli = new mysqli(
                $this->config['database']['host'],
                $this->config['database']['username'],
                $this->config['database']['password'],
                $this->config['database']['dbname']
            );

            $name = $mysqli->real_escape_string($name);
            $cid = (int) $cid;

            $sql = "SELECT id FROM subcategory WHERE name = '$name' AND cat_id = $cid AND store_id = 1";
            $result = $mysqli->query($sql);

            if ($result && $row = $result->fetch_assoc()) {
                $mysqli->close();

                return $row['id'];
            }

            $mysqli->close();

            return -1;

        } catch (Exception $e) {
            return -1;
        }
    }

    /**
     * Alternative endpoint for checking category (matches your route name)
     */
    public function checkCategory()
    {
        $this->isCategoryIDExists();
    }
}

// Router
$controller = new CategoryController;
$request_uri = $_SERVER['REQUEST_URI'];
$path = parse_url($request_uri, PHP_URL_PATH);
$path_parts = explode('/', trim($path, '/'));
$endpoint = end($path_parts);
$endpoint = strtok($endpoint, '?');

// Route to appropriate method
switch ($endpoint) {
    case 'get-category':
        $controller->getCategory();
        break;

    case 'ins-category':
        $controller->insCategory();
        break;

    case 'check-category':
        $controller->checkCategory();
        break;

    case 'get-category-id':
        $controller->getCategoryID();
        break;

    case 'get-category-list':
        $controller->getCategoryList();
        break;

    case 'get-subcategory-list':
        $controller->getSubCategoryList();
        break;

    default:
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'message' => 'Endpoint not found',
            'available_endpoints' => [
                '/get-category?id={id}',
                '/ins-category?id={id}&catname={catname}&catimg={catimg}&mode={mode}',
                '/check-category?id={id}',
                '/get-category-id?Cname={Cname}&Sname={Sname}',
                '/get-category-list',
                '/get-Subcategory-list',
            ],
        ]);
        break;
}
