<?php

namespace App\Http\Controllers;

use App\Services\DealService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Session;
use Inertia\Inertia;

use App\Concerns\ResolvesActiveLayout;

class DealController extends Controller
{
    use ResolvesActiveLayout;
    private function cartCount(): int
    {
        return count(Session::get('cart', []));
    }

    /**
     * All active deals listing page.
     */
    public function index()
    {
        $now = now();

        $deals = DB::table('deals')
            ->where('store_id', $this->storeId())
            ->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', $now);
            })
            ->orderByDesc('priority')
            ->orderByDesc('created_at')
            ->get()
            ->map(function ($deal) {
                $deal->image_url = $deal->image;

                $deal->product_count = DB::table('deal_products')
                    ->where('deal_id', $deal->id)
                    ->count();

                $deal->category_count = DB::table('deal_categories')
                    ->where('deal_id', $deal->id)
                    ->count();

                return $deal;
            });

        return Inertia::render("layouts/{$this->activeLayout()}/Deals/Index", [
            'deals' => $deals,
            'cartCount' => $this->cartCount(),
        ]);
    }

    /**
     * Single deal page with paginated products.
     */
    public function show(Request $request, int $id)
    {
        $now = now();

        $deal = DB::table('deals')
            ->where('store_id', $this->storeId())
            ->where('id', $id)
            ->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', $now);
            })
            ->first();

        if (! $deal) {
            abort(404, 'Deal not found or has expired.');
        }

        $deal->image_url = $deal->image;

        // Build the products query based on scope
        if ($deal->scope === 'product' || $deal->scope === 'bundle') {
            $productIds = DB::table('deal_products')
                ->where('deal_id', $id)
                ->pluck('product_id');

            $productsQuery = DB::table('product')
                ->where('store_id', $this->storeId())
                ->where('status', 1)
                ->whereIn('id', $productIds);
        } elseif ($deal->scope === 'category') {
            $categoryIds = DB::table('deal_categories')
                ->where('deal_id', $id)
                ->pluck('category_id');

            $productsQuery = DB::table('product')
                ->where('store_id', $this->storeId())
                ->where('status', 1)
                ->whereIn('cid', $categoryIds);
        } else {
            $productsQuery = DB::table('product')->where('store_id', $this->storeId())->where('status', 1)->whereRaw('1=0');
        }

        $products = $productsQuery
            ->orderBy('pname')
            ->paginate(20)
            ->through(function ($p) use ($deal) {
                $dealPrice = DealService::computeDealPrice($deal->type, floatval($deal->value), floatval($p->sprice));

                return [
                    'id' => $p->id,
                    'pname' => $p->pname,
                    'sname' => $p->sname ?? null,
                    'pprice' => $p->pprice,
                    // Show deal price as sprice so ProductCard renders it as the sale price
                    'sprice' => (string) $dealPrice,
                    'pimg' => $p->pimg,
                    'discount' => $p->discount,
                    'stock' => (string) $p->stock,
                    'pgms' => $p->pgms ?? null,
                    'unit' => $p->unit ?? null,
                ];
            });

        $wishlistIds = Auth::check()
            ? DB::table('wishlists')->where('user_id', Auth::id())->pluck('product_id')->toArray()
            : [];

        return Inertia::render("layouts/{$this->activeLayout()}/Deals/Show", [
            'deal' => $deal,
            'products' => $products,
            'cartCount' => $this->cartCount(),
            'wishlistIds' => $wishlistIds,
        ]);
    }
}
