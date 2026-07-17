<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\ProductImportService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Response;
use Inertia\Inertia;

class ProductImportController extends Controller
{
    public function __construct(private ProductImportService $importService) {}

    /**
     * Show the import/export page.
     */
    public function index()
    {
        return Inertia::render('Admin/Products/Import');
    }

    /**
     * Handle CSV upload and import.
     */
    public function import(Request $request)
    {
        $request->validate([
            'csv_file' => 'required|file|mimes:csv,txt|max:10240', // 10 MB
        ]);

        $result = $this->importService->import($request->file('csv_file'));

        return response()->json([
            'type'    => $result['failed'] === 0 ? 'success' : 'warning',
            'message' => "Import complete: {$result['imported']} imported, {$result['skipped']} skipped, {$result['failed']} failed.",
            'data'    => $result,
        ]);
    }

    /**
     * Export all products as CSV.
     */
    public function export()
    {
        $products = DB::table('product')
            ->leftJoin('brands', 'product.brand_id', '=', 'brands.id')
            ->where('product.store_id', $this->storeId())
            ->select(
                'product.id',
                'product.pname as name',
                'product.sname as short_name',
                'product.psdesc as description',
                'product.cid as category_id',
                'product.sid as subcategory_id',
                'product.pprice as price',
                'product.sprice as sale_price',
                'product.stock',
                'product.discount',
                'product.Barcode as barcode',
                'product.tax_percentage',
                'product.status',
                'product.pimg as image_url',
                'product.brand_id',
                'brands.name as brand_name',
                'product.is_weight_based',
                'product.weight_unit',
                'product.price_per_unit',
                'product.pgms as weight_grams',
            )
            ->get();

        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="products_export_' . now()->format('Y-m-d') . '.csv"',
        ];

        $columns = [
            'name', 'short_name', 'description', 'category_id', 'subcategory_id',
            'price', 'sale_price', 'stock', 'discount', 'barcode', 'tax_percentage',
            'status', 'image_url', 'brand_id', 'brand_name',
            'is_weight_based', 'weight_unit', 'price_per_unit', 'weight_grams',
        ];

        $callback = function () use ($products, $columns) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, $columns);
            foreach ($products as $product) {
                $row = array_map(fn($col) => $product->{$col} ?? '', $columns);
                fputcsv($handle, $row);
            }
            fclose($handle);
        };

        return Response::stream($callback, 200, $headers);
    }

    /**
     * Download a sample CSV template.
     */
    public function sampleTemplate()
    {
        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="products_sample_template.csv"',
        ];

        $columns = [
            'name', 'short_name', 'description', 'category_id', 'subcategory_id',
            'price', 'sale_price', 'stock', 'discount', 'barcode', 'tax_percentage',
            'status', 'image_url', 'brand_id',
            'is_weight_based', 'weight_unit', 'price_per_unit', 'weight_grams',
        ];

        $sample = [
            'Sample Product', 'Sample', 'A great product', '1', '2',
            '199.00', '149.00', '50', '25', 'BARCODE123', '18',
            '1', 'https://example.com/image.jpg', '',
            '0', '', '', '500g',
        ];

        $callback = function () use ($columns, $sample) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, $columns);
            fputcsv($handle, $sample);
            fclose($handle);
        };

        return Response::stream($callback, 200, $headers);
    }
}
