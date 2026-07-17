foreach(DB::select("SHOW COLUMNS FROM credit_transactions LIKE \"service_type\"") as $c) { echo $c->Type; }
