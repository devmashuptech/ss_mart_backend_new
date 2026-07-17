<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;

class CategoryController extends Controller
{
    /**
     * Get all categories
     */
    public function index()
    {
        try {
            $categories = DB::table('category')
                ->orderBy('catname')
                ->get()
                ->map(function ($category) {
                    return [
                        'id' => $category->id,
                        'name' => $category->catname,
                        'image' => url($category->catimg),
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => $categories,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch categories',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get category with subcategories and products
     */
    public function show($id)
    {
        try {
            $category = DB::table('category')
                ->where('id', $id)
                ->first();

            if (! $category) {
                return response()->json([
                    'success' => false,
                    'message' => 'Category not found',
                ], 404);
            }

            // Get all products for this category
            $allProducts = DB::table('product')
                ->where('cid', $id)
                ->get()
                ->map(function ($product) {
                    return [
                        'id' => $product->id,
                        'name' => $product->pname,
                        'short_name' => $product->sname,
                        'description' => $product->psdesc,
                        'weight' => $product->pgms,
                        'unit' => $product->unit,
                        'gst' => (float) $product->tax_percentage,
                        'original_price' => (float) $product->pprice,
                        'selling_price' => (float) $product->sprice,
                        'status' => $product->status,
                        'stock' => (int) $product->stock,
                        'image' => url($product->pimg),
                        'discount' => (int) $product->discount,
                        'popular' => (bool) $product->featured,
                        'barcode' => $product->Barcode,
                    ];
                });

            // Get subcategories with their products
            $subcategories = DB::table('subcategory')
                ->where('cat_id', $id)
                ->get()
                ->map(function ($subcategory) {
                    // Get products for this subcategory
                    $products = DB::table('product')
                        ->where('sid', $subcategory->id)
                        ->get()
                        ->map(function ($product) {
                            return [
                                'id' => $product->id,
                                'name' => $product->pname,
                                'short_name' => $product->sname,
                                'description' => $product->psdesc,
                                'weight' => $product->pgms,
                                'gst' => (float) $product->tax_percentage,
                                'original_price' => (float) $product->pprice,
                                'selling_price' => (float) $product->sprice,
                                'unit' => $product->unit,
                                'status' => $product->status,
                                'stock' => (int) $product->stock,
                                'image' => url($product->pimg),
                                'discount' => (int) $product->discount,
                                'popular' => (bool) $product->featured,
                                'barcode' => $product->Barcode,
                            ];
                        });

                    return [
                        'id' => $subcategory->id,
                        'name' => $subcategory->name,
                        'image' => url($subcategory->img),
                        'category_id' => $subcategory->cat_id,
                        'products' => $products,
                    ];
                });

            // Add "All" subcategory at the beginning with all products
            $subcategories = $subcategories->prepend([
                'id' => 0,
                'name' => 'All',
                'image' => url($category->catimg),
                'category_id' => $category->id,
                'products' => $allProducts,
            ]);

            return response()->json([
                'success' => true,
                'data' => [
                    'id' => $category->id,
                    'name' => $category->catname,
                    'image' => url($category->catimg),
                    'subcategories' => $subcategories,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch category details',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
