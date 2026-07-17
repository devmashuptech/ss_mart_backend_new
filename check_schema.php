<?php
$cols = DB::select("DESCRIBE product");
$colNames = array_map(fn($c) => $c->Field, $cols);
echo "Columns: " . implode(', ', $colNames) . "\n\n";

$p = DB::table('product')->find(163);
if ($p) {
    echo "Product 163:\n";
    echo "  pname: {$p->pname}\n";
    echo "  stock: {$p->stock}\n";
    echo "  is_weight_based: {$p->is_weight_based}\n";
    echo "  weight_unit: {$p->weight_unit}\n";
    echo "  price_per_unit: {$p->price_per_unit}\n";
    echo "  status: {$p->status}\n";
    echo "  sprice: {$p->sprice}\n";
} else {
    echo "Product 163 not found!\n";
}
