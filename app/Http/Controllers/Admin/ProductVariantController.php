<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ProductAttribute;
use App\Models\ProductAttributeValue;
use App\Models\ProductVariant;
use App\Models\ProductVariantImage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class ProductVariantController extends Controller
{
    /**
     * List all variants for a product.
     */
    public function index(int $productId)
    {
        $product = DB::table('product')->where('store_id', $this->storeId())->where('id', $productId)->firstOrFail();

        $variants = ProductVariant::where('product_id', $productId)
            ->with(['attributeValues.attribute', 'images'])
            ->get();

        $attributes = ProductAttribute::with('values')->orderBy('name')->get();

        return Inertia::render('Admin/Products/Variants', [
            'product'    => $product,
            'variants'   => $variants,
            'attributes' => $attributes,
        ]);
    }

    /**
     * Store a new variant.
     */
    public function store(Request $request, int $productId)
    {
        DB::table('product')->where('store_id', $this->storeId())->where('id', $productId)->firstOrFail();

        $data = $request->validate([
            'sku'                   => 'nullable|string|max:100|unique:product_variants,sku',
            'price'                 => 'required|numeric|min:0',
            'sale_price'            => 'nullable|numeric|min:0',
            'stock'                 => 'required|integer|min:0',
            'status'                => 'required|in:0,1',
            'shipping_weight_grams' => 'nullable|integer|min:0',
            'attribute_value_ids'   => 'required|array|min:1',
            'attribute_value_ids.*' => 'integer|exists:product_attribute_values,id',
            'images'                => 'nullable|array',
            'images.*'              => 'image|max:4096',
        ]);

        $variant = ProductVariant::create([
            'product_id'            => $productId,
            'sku'                   => $data['sku'] ?? null,
            'price'                 => $data['price'],
            'sale_price'            => $data['sale_price'] ?? null,
            'stock'                 => $data['stock'],
            'status'                => $data['status'],
            'shipping_weight_grams' => $data['shipping_weight_grams'] ?? null,
        ]);

        $variant->attributeValues()->sync($data['attribute_value_ids']);

        // Upload and store images
        $uploadedFiles = $request->file('images') ?? [];
        foreach ($uploadedFiles as $i => $file) {
            $url = $this->uploadImage($file);
            ProductVariantImage::create(['variant_id' => $variant->id, 'url' => $url, 'sort_order' => $i]);
        }

        // Sync primary image
        $this->syncPrimaryImage($variant);

        return response()->json([
            'type'    => 'success',
            'message' => 'Variant created.',
            'data'    => $variant->fresh()->load(['attributeValues.attribute', 'images']),
        ]);
    }

    /**
     * Update an existing variant.
     */
    public function update(Request $request, int $productId, ProductVariant $variant)
    {
        DB::table('product')->where('store_id', $this->storeId())->where('id', $productId)->firstOrFail();

        $data = $request->validate([
            'sku'                   => 'nullable|string|max:100|unique:product_variants,sku,' . $variant->id,
            'price'                 => 'required|numeric|min:0',
            'sale_price'            => 'nullable|numeric|min:0',
            'stock'                 => 'required|integer|min:0',
            'status'                => 'required|in:0,1',
            'shipping_weight_grams' => 'nullable|integer|min:0',
            'attribute_value_ids'   => 'required|array|min:1',
            'attribute_value_ids.*' => 'integer|exists:product_attribute_values,id',
            'images'                => 'nullable|array',
            'images.*'              => 'image|max:4096',
            'delete_image_ids'      => 'nullable|array',
            'delete_image_ids.*'    => 'integer',
            'image_order'           => 'nullable|array',
            'image_order.*'         => 'integer',
        ]);

        $variant->update([
            'sku'                   => $data['sku'] ?? null,
            'price'                 => $data['price'],
            'sale_price'            => $data['sale_price'] ?? null,
            'stock'                 => $data['stock'],
            'status'                => $data['status'],
            'shipping_weight_grams' => $data['shipping_weight_grams'] ?? null,
        ]);

        $variant->attributeValues()->sync($data['attribute_value_ids']);

        // Delete requested images
        if (!empty($data['delete_image_ids'])) {
            $toDelete = ProductVariantImage::whereIn('id', $data['delete_image_ids'])
                ->where('variant_id', $variant->id)
                ->get();
            foreach ($toDelete as $img) {
                $this->deleteFromS3($img->url);
                $img->delete();
            }
        }

        // Apply reorder to existing images
        if (!empty($data['image_order'])) {
            foreach ($data['image_order'] as $i => $imgId) {
                ProductVariantImage::where('id', $imgId)
                    ->where('variant_id', $variant->id)
                    ->update(['sort_order' => $i]);
            }
        }

        // Upload new images (appended after existing)
        $existingCount = $variant->images()->count();
        $uploadedFiles = $request->file('images') ?? [];
        foreach ($uploadedFiles as $i => $file) {
            $url = $this->uploadImage($file);
            ProductVariantImage::create([
                'variant_id' => $variant->id,
                'url'        => $url,
                'sort_order' => $existingCount + $i,
            ]);
        }

        // Sync primary image field
        $this->syncPrimaryImage($variant);

        return response()->json([
            'type'    => 'success',
            'message' => 'Variant updated.',
            'data'    => $variant->fresh()->load(['attributeValues.attribute', 'images']),
        ]);
    }

    /**
     * Delete a variant and all its images.
     */
    public function destroy(int $productId, ProductVariant $variant)
    {
        DB::table('product')->where('store_id', $this->storeId())->where('id', $productId)->firstOrFail();

        foreach ($variant->images as $img) {
            $this->deleteFromS3($img->url);
        }
        $variant->images()->delete();
        $variant->attributeValues()->detach();
        $variant->delete();

        return response()->json([
            'type'    => 'success',
            'message' => 'Variant deleted.',
        ]);
    }

    // â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    private function uploadImage($file): string
    {
        $path = $file->store('variant-images', 's3');
        Storage::disk('s3')->setVisibility($path, 'public');
        return rtrim(env('CLOUDFRONT_URL'), '/') . '/' . ltrim($path, '/');
    }

    private function deleteFromS3(?string $imageUrl): void
    {
        if (!$imageUrl) return;
        $cloudfrontBase = rtrim(env('CLOUDFRONT_URL', ''), '/');
        if ($cloudfrontBase && str_starts_with($imageUrl, $cloudfrontBase)) {
            $s3Path = ltrim(substr($imageUrl, strlen($cloudfrontBase)), '/');
            Storage::disk('s3')->delete($s3Path);
        }
    }

    private function syncPrimaryImage(ProductVariant $variant): void
    {
        $first = $variant->images()->orderBy('sort_order')->first();
        $variant->update(['image' => $first?->url]);
    }

    // â”€â”€â”€ Product Attributes (Global) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    /**
     * Render the Attributes management page.
     */
    public function attributesIndex()
    {
        return Inertia::render('Admin/ProductAttributes/Index', [
            'attributes' => ProductAttribute::with('values')
                ->where('store_id', $this->storeId())
                ->orderBy('name')
                ->get(),
        ]);
    }

    /**
     * List all variants for a product as JSON (used by inline panel).
     */
    public function listVariants(int $productId)
    {
        DB::table('product')->where('store_id', $this->storeId())->where('id', $productId)->firstOrFail();

        $variants = ProductVariant::where('product_id', $productId)
            ->with(['attributeValues.attribute', 'images'])
            ->get();

        return response()->json($variants);
    }

    /**
     * List all product attributes (global) as JSON.
     */
    public function listAttributes()
    {
        return response()->json(
            ProductAttribute::with('values')
                ->where('store_id', $this->storeId())
                ->orderBy('name')
                ->get()
        );
    }

    /**
     * Create a product attribute.
     */
    public function storeAttribute(Request $request)
    {
        $data = $request->validate([
            'name'   => 'required|string|max:100|unique:product_attributes,name,NULL,id,store_id,' . $this->storeId(),
            'type'   => 'required|in:select,color,text',
            'values' => 'required|array|min:1',
            'values.*.value'      => 'required|string|max:100',
            'values.*.color_code' => 'nullable|string|max:10',
        ]);

        $attribute = ProductAttribute::create([
            'store_id' => $this->storeId(),
            'name'     => $data['name'],
            'type'     => $data['type'],
        ]);

        foreach ($data['values'] as $v) {
            $attribute->values()->create([
                'value'      => $v['value'],
                'color_code' => $v['color_code'] ?? null,
            ]);
        }

        return response()->json([
            'type'    => 'success',
            'message' => 'Attribute created.',
            'data'    => $attribute->load('values'),
        ]);
    }

    /**
     * Update a product attribute.
     */
    public function updateAttribute(Request $request, ProductAttribute $attribute)
    {
        abort_if($attribute->store_id !== $this->storeId(), 403);

        $data = $request->validate([
            'name'   => 'required|string|max:100|unique:product_attributes,name,' . $attribute->id . ',id,store_id,' . $this->storeId(),
            'type'   => 'required|in:select,color,text',
            'values' => 'required|array|min:1',
            'values.*.id'         => 'nullable|integer',
            'values.*.value'      => 'required|string|max:100',
            'values.*.color_code' => 'nullable|string|max:10',
        ]);

        $attribute->update([
            'name' => $data['name'],
            'type' => $data['type'],
        ]);

        $existingIds = collect($data['values'])->pluck('id')->filter()->toArray();
        $attribute->values()->whereNotIn('id', $existingIds)->delete();

        foreach ($data['values'] as $v) {
            if (!empty($v['id'])) {
                ProductAttributeValue::where('id', $v['id'])->update([
                    'value'      => $v['value'],
                    'color_code' => $v['color_code'] ?? null,
                ]);
            } else {
                $attribute->values()->create([
                    'value'      => $v['value'],
                    'color_code' => $v['color_code'] ?? null,
                ]);
            }
        }

        return response()->json([
            'type'    => 'success',
            'message' => 'Attribute updated.',
            'data'    => $attribute->fresh()->load('values'),
        ]);
    }

    /**
     * Delete a product attribute and all its values.
     */
    public function destroyAttribute(ProductAttribute $attribute)
    {
        abort_if($attribute->store_id !== $this->storeId(), 403);

        $attribute->values()->delete();
        $attribute->delete();

        return response()->json([
            'type'    => 'success',
            'message' => 'Attribute deleted.',
        ]);
    }
}
