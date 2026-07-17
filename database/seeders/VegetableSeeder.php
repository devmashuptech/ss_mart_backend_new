<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class VegetableSeeder extends Seeder
{
    public function run(): void
    {
        // Add a "Vegetables & Fruits" category — auto-increment id
        // Skip if already exists (by name)
        if (! DB::table('category')->where('catname', 'Vegetables & Fruits')->exists()) {
            DB::table('category')->insert([
                'catname' => 'Vegetables & Fruits',
                'catimg' => 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=400',
            ]);
        }
        $catId = DB::table('category')->where('catname', 'Vegetables & Fruits')->value('id');

        // Add subcategories — auto-increment ids
        if (! DB::table('subcategory')->where('name', 'Fresh Vegetables')->where('cat_id', $catId)->exists()) {
            DB::table('subcategory')->insert(['cat_id' => $catId, 'name' => 'Fresh Vegetables', 'img' => 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400']);
        }
        if (! DB::table('subcategory')->where('name', 'Fresh Fruits')->where('cat_id', $catId)->exists()) {
            DB::table('subcategory')->insert(['cat_id' => $catId, 'name' => 'Fresh Fruits', 'img' => 'https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?w=400']);
        }
        $vegSubId = DB::table('subcategory')->where('name', 'Fresh Vegetables')->where('cat_id', $catId)->value('id');
        $fruitSubId = DB::table('subcategory')->where('name', 'Fresh Fruits')->where('cat_id', $catId)->value('id');

        // Weight-based vegetables
        $vegetables = [
            [
                'pname' => 'Fresh Tomatoes',
                'sname' => 'Juicy red tomatoes, perfect for salads & cooking',
                'cid' => $catId,
                'sid' => $vegSubId,
                'psdesc' => 'Farm-fresh tomatoes picked at peak ripeness. Rich in lycopene and vitamins. Ideal for curries, salads, and sauces.',
                'pgms' => '',
                'pprice' => '60.00',
                'sprice' => '60.00',
                'status' => 1,
                'stock' => '500',
                'pimg' => 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 1,
                'Barcode' => 'VEG001',
                'is_weight_based' => 1,
                'weight_unit' => 'kg',
                'price_per_unit' => '60.0000',
            ],
            [
                'pname' => 'Baby Potatoes',
                'sname' => 'Small creamy potatoes, great for roasting',
                'cid' => $catId,
                'sid' => $vegSubId,
                'psdesc' => 'Tender baby potatoes with thin skin. Perfect for roasting, boiling, or curries. Harvested young for maximum flavour.',
                'pgms' => '',
                'pprice' => '40.00',
                'sprice' => '40.00',
                'status' => 1,
                'stock' => '300',
                'pimg' => 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 1,
                'Barcode' => 'VEG002',
                'is_weight_based' => 1,
                'weight_unit' => 'kg',
                'price_per_unit' => '40.0000',
            ],
            [
                'pname' => 'Spinach',
                'sname' => 'Fresh green spinach leaves',
                'cid' => $catId,
                'sid' => $vegSubId,
                'psdesc' => 'Freshly harvested spinach, rich in iron, calcium and vitamins. Great for curries, smoothies and salads.',
                'pgms' => '',
                'pprice' => '80.00',
                'sprice' => '80.00',
                'status' => 1,
                'stock' => '200',
                'pimg' => 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 1,
                'Barcode' => 'VEG003',
                'is_weight_based' => 1,
                'weight_unit' => 'kg',
                'price_per_unit' => '80.0000',
            ],
            [
                'pname' => 'White Onions',
                'sname' => 'Large white onions, kitchen staple',
                'cid' => $catId,
                'sid' => $vegSubId,
                'psdesc' => 'Premium quality white onions. A kitchen essential used in virtually every cuisine. Priced per kilogram.',
                'pgms' => '',
                'pprice' => '35.00',
                'sprice' => '35.00',
                'status' => 1,
                'stock' => '800',
                'pimg' => 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 0,
                'Barcode' => 'VEG004',
                'is_weight_based' => 1,
                'weight_unit' => 'kg',
                'price_per_unit' => '35.0000',
            ],
            [
                'pname' => 'Carrots',
                'sname' => 'Crunchy orange carrots',
                'cid' => $catId,
                'sid' => $vegSubId,
                'psdesc' => 'Sweet and crunchy carrots, a versatile vegetable. High in beta-carotene and fibre. Perfect for snacking, cooking or juicing.',
                'pgms' => '',
                'pprice' => '55.00',
                'sprice' => '55.00',
                'status' => 1,
                'stock' => '400',
                'pimg' => 'https://images.unsplash.com/photo-1447175008436-054170c2e979?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 0,
                'Barcode' => 'VEG005',
                'is_weight_based' => 1,
                'weight_unit' => 'kg',
                'price_per_unit' => '55.0000',
            ],
            [
                'pname' => 'Fresh Coriander',
                'sname' => 'Fragrant coriander / dhania',
                'cid' => $catId,
                'sid' => $vegSubId,
                'psdesc' => 'Freshly cut coriander with a strong aroma. Used as garnish and in chutneys. Priced per 100g.',
                'pgms' => '',
                'pprice' => '20.00',
                'sprice' => '20.00',
                'status' => 1,
                'stock' => '150',
                'pimg' => 'https://images.unsplash.com/photo-1437622368342-7a3d73a34c8f?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 0,
                'Barcode' => 'VEG006',
                'is_weight_based' => 1,
                'weight_unit' => 'g',
                'price_per_unit' => '0.2000',   // ₹0.20 per gram = ₹20 per 100g
            ],
            [
                'pname' => 'Alphonso Mangoes',
                'sname' => 'Premium Alphonso / Hapus mangoes',
                'cid' => $catId,
                'sid' => $fruitSubId,
                'psdesc' => 'The king of mangoes! Sweet, saffron-coloured Alphonso mangoes from Ratnagiri. Seasonal fruit available April–June.',
                'pgms' => '',
                'pprice' => '320.00',
                'sprice' => '320.00',
                'status' => 1,
                'stock' => '100',
                'pimg' => 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 1,
                'Barcode' => 'FRT001',
                'is_weight_based' => 1,
                'weight_unit' => 'kg',
                'price_per_unit' => '320.0000',
            ],
            [
                'pname' => 'Watermelon',
                'sname' => 'Sweet, juicy whole watermelons',
                'cid' => $catId,
                'sid' => $fruitSubId,
                'psdesc' => 'Chilled, sweet watermelons sold by weight. A refreshing summer fruit with over 90% water content.',
                'pgms' => '',
                'pprice' => '25.00',
                'sprice' => '25.00',
                'status' => 1,
                'stock' => '60',
                'pimg' => 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800',
                'prel' => null,
                'date' => now(),
                'discount' => 0,
                'popular' => 1,
                'Barcode' => 'FRT002',
                'is_weight_based' => 1,
                'weight_unit' => 'kg',
                'price_per_unit' => '25.0000',
            ],
        ];

        foreach ($vegetables as $product) {
            DB::table('product')->insert($product);
        }
    }
}
