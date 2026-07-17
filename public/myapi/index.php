<?php

// Central dispatcher — route each request to exactly one controller so
// no two routers ever execute simultaneously (which would double-output JSON).

$_uri = $_SERVER['REQUEST_URI'];
$_path = parse_url($_uri, PHP_URL_PATH);
$_parts = explode('/', trim($_path, '/'));
$_endpoint = strtok(end($_parts), '?');

$_categoryEndpoints = [
    'get-category',
    'ins-category',
    'check-category',
    'get-category-id',
    'get-category-list',
    'get-subcategory-list',
];

$_productEndpoints = [
    'get-product',
    'ins-product',
    'get-all-products',
    'get-all-products1',
    'get-products-by-category',
];

if (in_array($_endpoint, $_categoryEndpoints, true)) {
    require_once 'CategoryController.php';
} elseif (in_array($_endpoint, $_productEndpoints, true)) {
    require_once 'ProductController.php';
} else {
    // Order, user, delivery-charge, subcategory, and all other RD endpoints
    require_once 'OrderController.php';
}
