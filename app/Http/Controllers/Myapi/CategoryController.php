<?php

namespace App\Http\Controllers\Myapi;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CategoryController extends Controller
{
    /**
     * GET /myapi/get-category?cid={id}
     */
    public function getCategory(Request $request): JsonResponse
    {
        // RD sends ?id= (not ?cid=)
        $id = $request->query('id', '');

        if (empty($id)) {
            return response()->json(['success' => false, 'records' => [], 'message' => 'Category ID required']);
        }

        $category = DB::table('category')->where('id', $id)->first();

        if (! $category) {
            return response()->json(['success' => false, 'records' => [], 'message' => 'Invalid Category Id']);
        }

        return response()->json([
            'success' => true,
            'records' => [
                [
                    'id'      => intval($category->id),
                    'catname' => $category->catname ?? '',
                    'catimg'  => $category->catimg ?? '',
                ],
            ],
            'message' => 'Valid Request',
        ]);
    }

    /**
     * GET /myapi/ins-category?id=&catname=&catimg=&mode=
     *
     * mode=i  Upsert (ON DUPLICATE KEY UPDATE)
     * mode=u  Update by id
     * mode=d  Delete by id
     */
    public function insCategory(Request $request): JsonResponse
    {
        try {
            // RD sends ?id= for the category's own ID, ?catname=, ?catimg=, ?mode=
            $id      = $request->query('id', '');
            $catname = $request->query('catname', '');
            $catimg  = $request->query('catimg', '');
            $mode    = $request->query('mode', '');

            if (empty($mode)) {
                throw new \Exception('Mode parameter is required (i, u, or d)');
            }

            if ($mode === 'i') {
                // Explicit ID insert so RD's category ID is preserved in ED
                DB::statement(
                    'INSERT INTO category (id, catname, catimg)
                     VALUES (?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                        catname = VALUES(catname), catimg = VALUES(catimg)',
                    [$id, $catname, $catimg]
                );

            } elseif ($mode === 'u') {
                if (empty($id)) {
                    throw new \Exception('Category ID required for update');
                }
                DB::table('category')->where('id', $id)->update([
                    'catname' => $catname,
                    'catimg'  => $catimg,
                ]);

            } elseif ($mode === 'd') {
                if (empty($id)) {
                    throw new \Exception('Category ID required for delete');
                }
                DB::table('category')->where('id', $id)->delete();

            } else {
                throw new \Exception('Invalid mode. Use i, u, or d');
            }

            return response()->json([['success' => true, 'message' => 'api successfully executed']]);

        } catch (\Exception $e) {
            return response()->json([['success' => false, 'message' => $e->getMessage()]]);
        }
    }

    /**
     * GET /myapi/check-category?cid=
     *
     * Returns whether a category ID exists.
     */
    public function checkCategory(Request $request): JsonResponse
    {
        // RD sends ?id= (not ?cid=)
        $id = $request->query('id', '');

        if (empty($id)) {
            return response()->json(['success' => false, 'exists' => false, 'message' => 'Category ID required']);
        }

        $exists = DB::table('category')->where('id', $id)->exists();

        return response()->json([
            'success' => true,
            'exists'  => $exists,
            'message' => $exists ? 'Category exists' : 'Category not found',
        ]);
    }

    /**
     * GET /myapi/get-category-id?CNAME=&SNAME=
     *
     * Resolves category name + subcategory name to their numeric IDs.
     * Used by RD to map local names to ED IDs before syncing products/orders.
     */
    public function getCategoryId(Request $request): JsonResponse
    {
        $cname = $request->query('CNAME', '');
        $sname = $request->query('SNAME', '');

        if (empty($cname)) {
            return response()->json(['success' => false, 'message' => 'CNAME is required']);
        }

        $category = DB::table('category')
            ->where('catname', $cname)
            ->first(['id', 'catname']);

        if (! $category) {
            return response()->json([
                'success' => false,
                'message' => "Category '{$cname}' not found",
            ]);
        }

        $cid = $category->id;
        $sid = null;

        if (! empty($sname)) {
            // subcategory FK column is cat_id (not cid)
            $sub = DB::table('subcategory')
                ->where('cat_id', $cid)
                ->where('name', $sname)
                ->first(['id', 'name']);

            if ($sub) {
                $sid = $sub->id;
            }
        }

        return response()->json([
            'success'  => true,
            'CID'      => intval($cid),
            'SID'      => $sid !== null ? intval($sid) : null,
            'CATNAME'  => $category->catname,
            'message'  => 'Valid Request',
        ]);
    }

    /**
     * GET /myapi/get-category-list
     */
    public function getCategoryList(Request $request): JsonResponse
    {
        $categories = DB::table('category')
            ->orderBy('catname')
            ->get(['id', 'catname', 'catimg']);

        $records = $categories->map(fn ($c) => [
            'id'      => intval($c->id),
            'catname' => $c->catname ?? '',
            'catimg'  => $c->catimg ?? '',
        ])->values()->all();

        return response()->json(['success' => true, 'records' => $records]);
    }

    /**
     * GET /myapi/get-subcategory-list?cid={id}
     */
    public function getSubcategoryList(Request $request): JsonResponse
    {
        // RD sends ?cat_id= to filter by category; subcategory table uses cat_id as FK column
        $cat_id = $request->query('cat_id', '');

        $query = DB::table('subcategory')->orderBy('name');

        if (! empty($cat_id)) {
            $query->where('cat_id', $cat_id);
        }

        $subs = $query->get(['id', 'cat_id', 'name', 'img']);

        $records = $subs->map(fn ($s) => [
            'id'     => intval($s->id),
            'cat_id' => intval($s->cat_id ?? 0),
            'name'   => $s->name ?? '',
            'img'    => $s->img ?? '',
        ])->values()->all();

        return response()->json(['success' => true, 'records' => $records]);
    }
}
