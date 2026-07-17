<?php

use App\Http\Controllers\Myapi\CategoryController;
use App\Http\Controllers\Myapi\OrderController;
use App\Http\Controllers\Myapi\ProductController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Retail Daddy (RD) Sync API Routes
|--------------------------------------------------------------------------
|
| These routes allow the offline Retail Daddy desktop app to sync its
| data (products, categories, subcategories, orders) with EcomDaddy.
|
| All routes are PUBLIC — no authentication required.
|
| URL prefix : /myapi/{endpoint}
| Example    : GET /myapi/get-product?uid=2
|
| Key mapping (RD flat → ED normalised):
|   RD variant_id  →  ED product.id          (product group key)
|   RD id          →  ED product_variants.sku (per-variant row key)
|
*/

// ─── Product endpoints ────────────────────────────────────────────────────────

Route::get('/get-product', [ProductController::class, 'getProduct']);
Route::get('/ins-product', [ProductController::class, 'insProduct']);
Route::get('/get-all-products', [ProductController::class, 'getAllProducts']);
Route::get('/get-all-products1', [ProductController::class, 'getAllProducts1']);
Route::get('/get-products-by-category', [ProductController::class, 'getProductsByCategory']);

// ─── Category & Subcategory endpoints ────────────────────────────────────────

Route::get('/get-category', [CategoryController::class, 'getCategory']);
Route::get('/ins-category', [CategoryController::class, 'insCategory']);
Route::get('/check-category', [CategoryController::class, 'checkCategory']);
Route::get('/get-category-id', [CategoryController::class, 'getCategoryId']);
Route::get('/get-category-list', [CategoryController::class, 'getCategoryList']);
Route::get('/get-subcategory-list', [CategoryController::class, 'getSubcategoryList']);

// ─── Order, User & Delivery endpoints ────────────────────────────────────────

Route::get('/get-order', [OrderController::class, 'getOrder']);
Route::get('/get-ordernew', [OrderController::class, 'getOrderNew']);
Route::get('/get-order1', [OrderController::class, 'getOrder1']);
Route::get('/get-order-hdr', [OrderController::class, 'getOrderByStatus']);
Route::get('/OrderStatus', [OrderController::class, 'orderStatus']);
Route::get('/orderstatus', [OrderController::class, 'orderStatus']);
Route::get('/ins-subcategory', [OrderController::class, 'insSubcategory']);
Route::get('/get-user', [OrderController::class, 'getUser']);
Route::get('/get-dcharge', [OrderController::class, 'getDcharge']);
