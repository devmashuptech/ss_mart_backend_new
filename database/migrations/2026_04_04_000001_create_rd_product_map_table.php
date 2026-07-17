<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * RD ↔ ED product ID mapping table.
 *
 * Problem being solved:
 *   Retail Daddy (RD) is a flat-table POS app. Every row — including every
 *   variant row — gets its own sequential auto-increment id.
 *
 *   Example:
 *     Product "Shirt" with 7 variants:
 *       RD id=2  variant_id=2  color=Red   size=S   ← base/first row
 *       RD id=3  variant_id=2  color=Red   size=M
 *       ...
 *       RD id=9  variant_id=2  color=Blue  size=XL
 *     Next product "Pants":
 *       RD id=10 variant_id=10 ...
 *
 *   EcomDaddy (ED) normalises this into product.id=2 (one row) with
 *   7 rows in product_variants. ED's next product gets id=3, not id=10.
 *
 *   This table bridges the gap so both directions of sync always use
 *   the correct ID:
 *     Inward  (RD → ED): rd_row_id + rd_variant_id → ed_product_id + ed_variant_id
 *     Outward (ED → RD): ed_product_id + ed_variant_id → rd_row_id
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rd_product_map', function (Blueprint $table) {
            $table->id();

            // RD's flat-table row id (the 'id' GET param sent by RD).
            // Every variant row has a unique sequential value here.
            $table->unsignedBigInteger('rd_row_id')->unique();

            // RD's product-group id (the 'variant_id' GET param).
            // All variant rows of the same product share this value.
            $table->unsignedBigInteger('rd_variant_id')->index();

            // ED's product.id — equals rd_variant_id because we force
            // INSERT INTO product (id, ...) VALUES (rd_variant_id, ...).
            $table->unsignedBigInteger('ed_product_id')->index();

            // ED's product_variants.id — null when the RD row has no
            // color/size and therefore no ED variant row was created.
            $table->unsignedBigInteger('ed_variant_id')->nullable()->index();

            $table->timestamps();

            $table->foreign('ed_product_id')
                ->references('id')->on('product')
                ->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rd_product_map');
    }
};
