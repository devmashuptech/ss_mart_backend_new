<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Session;
use Inertia\Inertia;

use App\Concerns\ResolvesActiveLayout;

class CategoryController extends Controller
{
    use ResolvesActiveLayout;
    public function show($id)
    {
        // Fetch category
        $category = DB::table('category')
            ->where('store_id', $this->storeId())
            ->where('id', $id)
            ->first();

        if (!$category) {
            abort(404, 'Category not found');
        }

        // Fetch subcategories for this category
        $subcategories = DB::table('subcategory')
            ->where('store_id', $this->storeId())
            ->where('cat_id', $id)
            ->get();

        // Fetch all products for this category
        $products = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->where('cid', $id)
            ->orderBy('id', 'desc')
            ->get();

        // Fetch active banners
        $banners = DB::table('banners')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->orderBy('id', 'desc')
            ->limit(5)
            ->get();

        $wishlistIds = Auth::check()
            ? DB::table('wishlists')->where('user_id', Auth::id())->pluck('product_id')->toArray()
            : [];

        return Inertia::render("layouts/{$this->activeLayout()}/Category/Show", [
            'category' => $category,
            'subcategories' => $subcategories,
            'products' => $products,
            'cartCount' => array_sum(Session::get('cart', [])),
            'banners' => $banners,
            'wishlistIds' => $wishlistIds,
        ]);
    }

    public function subcategory($categoryId, $subcategoryId)
    {
        // Fetch category
        $category = DB::table('category')
            ->where('store_id', $this->storeId())
            ->where('id', $categoryId)
            ->first();

        // Fetch subcategory
        $subcategory = DB::table('subcategory')
            ->where('store_id', $this->storeId())
            ->where('id', $subcategoryId)
            ->where('cat_id', $categoryId)
            ->first();

        if (!$category || !$subcategory) {
            abort(404, 'Category or Subcategory not found');
        }

        // Fetch all subcategories for filter
        $subcategories = DB::table('subcategory')
            ->where('store_id', $this->storeId())
            ->where('cat_id', $categoryId)
            ->get();

        // Fetch products for this subcategory
        $products = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->where('sid', $subcategoryId)
            ->orderBy('id', 'desc')
            ->get();

        // Fetch active banners
        $banners = DB::table('banners')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->orderBy('id', 'desc')
            ->limit(5)
            ->get();

        $wishlistIds = Auth::check()
            ? DB::table('wishlists')->where('user_id', Auth::id())->pluck('product_id')->toArray()
            : [];

        return Inertia::render("layouts/{$this->activeLayout()}/Category/Show", [
            'category' => $category,
            'subcategory' => $subcategory,
            'subcategories' => $subcategories,
            'products' => $products,
            'cartCount' => array_sum(Session::get('cart', [])),
            'banners' => $banners,
            'wishlistIds' => $wishlistIds,
        ]);
    }
}
