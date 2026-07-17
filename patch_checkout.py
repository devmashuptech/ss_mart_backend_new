import re

with open(r'app/Http/Controllers/CheckoutController.php', 'r', encoding='utf-8') as f:
    content = f.read()

# Find and replace the first stock block (regular checkout - no dispatch comment)
# We target the unique surrounding pattern
inventory_log_block = """
                // Update product stock (deduct full dispatch qty including free units)
                $beforeProductStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');
                DB::table('product')
                    ->where('id', $item['product_id'])
                    ->decrement('stock', $item['quantity']);
                $newStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');

                // Log inventory movement
                $this->inventory->logMovement(
                    productId: (int) $item['product_id'],
                    variantId: null,
                    type: 'sale_out',
                    quantity: (float) $item['quantity'],
                    beforeStock: $beforeProductStock,
                    afterStock: $newStock,
                    referenceType: 'online_order',
                    referenceId: $orderId,
                );

                // Low stock push alert (non-blocking)
                if ($newStock <= 10) {
                    try {
                        $this->firebase->sendLowStockAlert($item['product']->pname, (int) $newStock);
                    } catch (\\Exception $e) { /* non-blocking */ }
                }

                // Also decrement variant stock if applicable
                if (! empty($item['variant_id'])) {
                    $beforeVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    DB::table('product_variants')
                        ->where('id', $item['variant_id'])
                        ->decrement('stock', $item['quantity']);
                    $afterVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    $this->inventory->logMovement(
                        productId: (int) $item['product_id'],
                        variantId: (int) $item['variant_id'],
                        type: 'sale_out',
                        quantity: (float) $item['quantity'],
                        beforeStock: $beforeVariantStock,
                        afterStock: $afterVariantStock,
                        referenceType: 'online_order',
                        referenceId: $orderId,
                    );
                }"""

old_block = """
                // Update product stock (deduct full dispatch qty including free units)
                DB::table('product')
                    ->where('id', $item['product_id'])
                    ->decrement('stock', $item['quantity']);

                // Low stock push alert (non-blocking)
                $newStock = DB::table('product')->where('id', $item['product_id'])->value('stock');
                if ($newStock <= 10) {
                    try {
                        $this->firebase->sendLowStockAlert($item['product']->pname, (int) $newStock);
                    } catch (\\Exception $e) { /* non-blocking */ }
                }

                // Also decrement variant stock if applicable
                if (! empty($item['variant_id'])) {
                    DB::table('product_variants')
                        ->where('id', $item['variant_id'])
                        ->decrement('stock', $item['quantity']);
                }"""

count = content.count(old_block)
print(f"Found {count} occurrences of old block")

if count > 0:
    content = content.replace(old_block, inventory_log_block)
    with open(r'app/Http/Controllers/CheckoutController.php', 'w', encoding='utf-8') as f:
        f.write(content)
    print("SUCCESS: Replaced all occurrences")
elif count == 0:
    # Debug: Check first 50 chars of a substring
    idx = content.find('// Update product stock (deduct full dispatch qty')
    print(f"Pattern found at index: {idx}")
    if idx > 0:
        print(repr(content[idx:idx+200]))
