<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProductImportService
{
    private int $storeId;

    public function __construct()
    {
        $this->storeId = \App\Services\StoreService::currentId();
    }
    /**
     * Column headers expected in the CSV (in order).
     */
    private const REQUIRED_HEADERS = [
        'name', 'short_name', 'description', 'category_id', 'subcategory_id',
        'price', 'sale_price', 'stock', 'discount', 'barcode', 'tax_percentage',
        'status', 'image_url', 'brand_id',
        'is_weight_based', 'weight_unit', 'price_per_unit', 'weight_grams',
    ];

    /**
     * Import products from a CSV file.
     *
     * @return array{imported:int, skipped:int, failed:int, errors:array}
     */
    public function import(UploadedFile $file): array
    {
        $imported = 0;
        $skipped  = 0;
        $failed   = 0;
        $errors   = [];

        $handle = fopen($file->getPathname(), 'r');

        // Read & validate headers
        $headers = fgetcsv($handle);
        if (!$headers) {
            fclose($handle);
            return ['imported' => 0, 'skipped' => 0, 'failed' => 0, 'errors' => ['File is empty or unreadable.']];
        }

        // Normalize headers (trim, lowercase)
        $headers = array_map(fn($h) => strtolower(trim($h)), $headers);

        $rowNumber = 1;
        while (($row = fgetcsv($handle)) !== false) {
            $rowNumber++;

            if (count($row) < count($headers)) {
                $errors[] = "Row {$rowNumber}: column count mismatch — skipped.";
                $failed++;
                continue;
            }

            $data = array_combine($headers, array_map('trim', $row));

            try {
                $result = $this->processRow($data, $rowNumber);
                match ($result) {
                    'imported' => $imported++,
                    'skipped'  => $skipped++,
                    default    => $imported++,
                };
            } catch (\Throwable $e) {
                $errors[] = "Row {$rowNumber}: " . $e->getMessage();
                $failed++;
                Log::warning('CSV import row failed', ['row' => $rowNumber, 'error' => $e->getMessage()]);
            }
        }

        fclose($handle);

        return compact('imported', 'skipped', 'failed', 'errors');
    }

    /**
     * Process a single CSV row.
     */
    private function processRow(array $data, int $rowNumber): string
    {
        // Validate required fields
        if (empty($data['name'])) {
            throw new \InvalidArgumentException("Product name is required.");
        }

        if (!is_numeric($data['price'] ?? '')) {
            throw new \InvalidArgumentException("Price must be numeric.");
        }

        // Validate category
        if (!empty($data['category_id'])) {
            $cat = DB::table('category')->where('store_id', $this->storeId)->where('id', $data['category_id'])->exists();
            if (!$cat) {
                throw new \InvalidArgumentException("Category ID {$data['category_id']} not found.");
            }
        }

        // Validate brand
        $brandId = null;
        if (!empty($data['brand_id'])) {
            $brand = DB::table('brands')->where('store_id', $this->storeId)->where('id', $data['brand_id'])->exists();
            if (!$brand) {
                throw new \InvalidArgumentException("Brand ID {$data['brand_id']} not found.");
            }
            $brandId = (int) $data['brand_id'];
        }

        // Check for duplicate by barcode
        $barcode = $data['barcode'] ?? '';
        if ($barcode !== '') {
            $existing = DB::table('product')->where('store_id', $this->storeId)->where('Barcode', $barcode)->first();
            if ($existing) {
                // Update existing product
                DB::table('product')->where('store_id', $this->storeId)->where('Barcode', $barcode)->update([
                    'pname'          => $data['name'],
                    'sname'          => $data['short_name']      ?? '',
                    'psdesc'         => $data['description']     ?? '',
                    'cid'            => (int) ($data['category_id']    ?? 0),
                    'sid'            => (int) ($data['subcategory_id'] ?? 0),
                    'pprice'         => (float) $data['price'],
                    'sprice'         => (float) ($data['sale_price'] ?: $data['price']),
                    'stock'          => $data['stock']           ?? '0',
                    'discount'       => (int) ($data['discount']       ?? 0),
                    'tax_percentage' => (float) ($data['tax_percentage'] ?? 0),
                    'status'         => (int) ($data['status']          ?? 1),
                    'pimg'           => $data['image_url']       ?? '',
                    'brand_id'       => $brandId,
                    'is_weight_based'=> (int) ($data['is_weight_based'] ?? 0),
                    'weight_unit'    => $data['weight_unit']     ?: null,
                    'price_per_unit' => !empty($data['price_per_unit']) ? (float) $data['price_per_unit'] : null,
                    'pgms'           => $data['weight_grams']    ?? '',
                ]);
                return 'imported'; // treated as update/imported
            }
        }

        // Insert new product
        DB::table('product')->insert([
            'pname'          => $data['name'],
            'sname'          => $data['short_name']      ?? '',
            'psdesc'         => $data['description']     ?? '',
            'cid'            => (int) ($data['category_id']    ?? 0),
            'sid'            => (int) ($data['subcategory_id'] ?? 0),
            'pprice'         => (float) $data['price'],
            'sprice'         => (float) ($data['sale_price'] ?: $data['price']),
            'stock'          => $data['stock']           ?? '0',
            'discount'       => (int) ($data['discount']       ?? 0),
            'tax_percentage' => (float) ($data['tax_percentage'] ?? 0),
            'status'         => (int) ($data['status']          ?? 1),
            'pimg'           => $data['image_url']       ?? '',
            'prel'           => null,
            'date'           => now(),
            'featured'       => 0,
            'Barcode'        => $barcode,
            'brand_id'       => $brandId,
            'is_weight_based'=> (int) ($data['is_weight_based'] ?? 0),
            'weight_unit'    => $data['weight_unit']     ?: null,
            'price_per_unit' => !empty($data['price_per_unit']) ? (float) $data['price_per_unit'] : null,
            'pgms'           => $data['weight_grams']    ?? '',
            'store_id'       => $this->storeId,
        ]);

        return 'imported';
    }
}
